import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../composition";
import { CreateOrderUseCase } from "../application/create-order.use-case";
import { AvailabilityService } from "../domain/availability";
import { DiscountCatalog } from "../domain/discount";
import { Money } from "../domain/money";
import { PricingService } from "../domain/pricing";

function createOrderRequest(overrides: Record<string, unknown> = {}) {
  return {
    visitorId: "visitor-1",
    email: "visitor@example.com",
    sessionId: "session-1",
    items: [{ ticketTypeId: "adult", quantity: 2, unitPrice: 1000 }],
    discountCode: "STUDENT",
    returnUrl: "https://museum.example/return",
    ...overrides,
  };
}

test("successful purchase creates an order, issues tickets and publishes a notification", async () => {
  const app = createApp();
  const created = await app.controller.create(createOrderRequest());

  assert.equal(created.status, 201);
  const createdBody = created.body as {
    paymentId: string;
    orderId: string;
    total: { amount: number; currency: string };
  };
  assert.equal(createdBody.total.amount, 1600);

  const confirmed = await app.controller.paymentWebhook({
    paymentId: createdBody.paymentId,
    status: "PAID",
  });

  assert.equal(confirmed.status, 200);
  assert.equal(app.tickets.all().length, 2);
  assert.equal(app.notifications.events.length, 1);
  assert.equal(app.quotas.getReserved("session-1"), 2);
  assert.equal(app.orders.all().length, 1);
});

test("sold out session returns 409 and does not create an order", async () => {
  const app = createApp();
  const response = await app.controller.create(
    createOrderRequest({
      sessionId: "session-2",
      items: [{ ticketTypeId: "adult", quantity: 1, unitPrice: 1000 }],
      discountCode: "NONE",
    }),
  );

  assert.equal(response.status, 409);
  assert.equal(app.orders.all().length, 0);
  assert.equal(app.tickets.all().length, 0);
});

test("declined payment releases the quota and is idempotent", async () => {
  const app = createApp();
  const created = await app.controller.create(
    createOrderRequest({
      items: [{ ticketTypeId: "adult", quantity: 1, unitPrice: 1000 }],
      discountCode: "NONE",
    }),
  );
  const createdBody = created.body as { paymentId: string };
  assert.equal(created.status, 201);

  const declined = await app.controller.paymentWebhook({
    paymentId: createdBody.paymentId,
    status: "DECLINED",
  });
  const declinedAgain = await app.controller.paymentWebhook({
    paymentId: createdBody.paymentId,
    status: "DECLINED",
  });

  assert.equal(declined.status, 200);
  assert.equal((declined.body as { status: string }).status, "PAYMENT_FAILED");
  assert.equal(declinedAgain.status, 200);
  assert.equal(app.tickets.all().length, 0);
  assert.equal(app.notifications.events.length, 0);
  assert.equal(app.quotas.getReserved("session-1"), 0);
});

test("duplicate paid webhook does not issue duplicate tickets", async () => {
  const app = createApp();
  const created = await app.controller.create(createOrderRequest());
  const createdBody = created.body as { paymentId: string };

  await app.controller.paymentWebhook({ paymentId: createdBody.paymentId, status: "PAID" });
  const second = await app.controller.paymentWebhook({
    paymentId: createdBody.paymentId,
    status: "PAID",
  });

  assert.equal(second.status, 200);
  assert.equal(app.tickets.all().length, 2);
  assert.equal(app.notifications.events.length, 1);
});

test("unknown discount code is rejected as a bad request", async () => {
  const app = createApp();
  const response = await app.controller.create(
    createOrderRequest({ discountCode: "UNKNOWN" }),
  );

  assert.equal(response.status, 400);
  assert.equal(app.orders.all().length, 0);
});

test("non-positive quantity is rejected as a bad request", async () => {
  const app = createApp();
  const response = await app.controller.create(
    createOrderRequest({
      items: [{ ticketTypeId: "adult", quantity: 0, unitPrice: 1000 }],
    }),
  );

  assert.equal(response.status, 400);
  assert.equal(app.orders.all().length, 0);
});

test("concurrent payment confirmations share one issuance and notification", async () => {
  const app = createApp();
  const created = await app.controller.create(createOrderRequest());
  assert.equal(created.status, 201);
  const { paymentId } = created.body as { paymentId: string };
  const event = { paymentId, status: "PAID" } as const;

  const [first, second] = await Promise.all([
    app.controller.paymentWebhook(event),
    app.controller.paymentWebhook(event),
  ]);

  assert.equal(first.status, 200);
  assert.deepEqual(second, first);
  assert.equal(app.tickets.all().length, 2);
  assert.equal(app.notifications.events.length, 1);
});

test("payment initiation failure leaves neither an order nor a reservation", async () => {
  const app = createApp();
  const error = new Error("Payment provider unavailable");
  const createOrder = new CreateOrderUseCase(
    new AvailabilityService(app.quotas),
    new PricingService(),
    app.orders,
    { initiate: async () => { throw error; } },
    { next: () => "order-test" },
    { now: () => new Date("2026-12-01T10:00:00Z") },
  );

  await assert.rejects(createOrder.execute({
    visitorId: "visitor-1",
    visitorEmail: "visitor@example.com",
    sessionId: "session-1",
    items: [{ ticketTypeId: "adult", quantity: 2, unitPrice: Money.of(1000) }],
    discount: DiscountCatalog.byCode("NONE"),
    returnUrl: "https://museum.example/return",
  }), error);

  assert.equal(app.orders.all().length, 0);
  assert.equal(app.quotas.getReserved("session-1"), 0);
});
