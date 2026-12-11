import { createApp } from "./composition";

async function main(): Promise<void> {
  const app = createApp();

  const first = await app.controller.create({
    visitorId: "visitor-1",
    email: "visitor@example.com",
    sessionId: "session-1",
    items: [{ ticketTypeId: "adult", quantity: 2, unitPrice: 1000 }],
    discountCode: "STUDENT",
    returnUrl: "https://museum.example/return",
  });
  console.log("create order:", first);
  if (first.status !== 201) {
    return;
  }

  const firstBody = first.body as { paymentId: string; orderId: string };
  const paid = await app.controller.paymentWebhook({
    paymentId: firstBody.paymentId,
    status: "PAID",
  });
  console.log("payment webhook:", paid);
  console.log(
    "tickets:",
    app.tickets.all().map((ticket) => ({
      id: ticket.id,
      orderId: ticket.orderId,
      signature: ticket.signature.slice(0, 16),
    })),
  );
  console.log("notifications:", app.notifications.events);

  const second = await app.controller.create({
    visitorId: "visitor-2",
    email: "visitor2@example.com",
    sessionId: "session-1",
    items: [{ ticketTypeId: "adult", quantity: 1, unitPrice: 1000 }],
    discountCode: "NONE",
    returnUrl: "https://museum.example/return",
  });
  console.log("second order:", second);
  if (second.status === 201) {
    const secondBody = second.body as { paymentId: string };
    const declined = await app.controller.paymentWebhook({
      paymentId: secondBody.paymentId,
      status: "DECLINED",
    });
    console.log("declined webhook:", declined);
    console.log("reserved after decline:", app.quotas.getReserved("session-1"));
  }

  const soldOut = await app.controller.create({
    visitorId: "visitor-3",
    email: "visitor3@example.com",
    sessionId: "session-2",
    items: [{ ticketTypeId: "adult", quantity: 1, unitPrice: 1000 }],
    discountCode: "NONE",
    returnUrl: "https://museum.example/return",
  });
  console.log("sold out:", soldOut);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
