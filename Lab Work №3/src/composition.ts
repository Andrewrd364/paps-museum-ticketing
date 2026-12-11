import { OrderController } from "./api/order.controller";
import { ConfirmPaymentUseCase } from "./application/confirm-payment.use-case";
import { CreateOrderUseCase } from "./application/create-order.use-case";
import { AvailabilityService } from "./domain/availability";
import { PricingService } from "./domain/pricing";
import { QrTicketIssuer } from "./domain/ticket";
import { FakePaymentAdapter } from "./infrastructure/fake-payment.adapter";
import { HmacQrSigner } from "./infrastructure/hmac-qr-signer";
import { InMemoryNotificationPublisher } from "./infrastructure/in-memory-notification.publisher";
import { InMemoryOrderRepository } from "./infrastructure/in-memory-order.repository";
import { InMemoryQuotaRepository } from "./infrastructure/in-memory-quota.repository";
import { InMemoryTicketRepository } from "./infrastructure/in-memory-ticket.repository";
import { SystemClock } from "./infrastructure/system-clock";
import { UuidGenerator } from "./infrastructure/uuid-generator";

export interface App {
  readonly controller: OrderController;
  readonly orders: InMemoryOrderRepository;
  readonly tickets: InMemoryTicketRepository;
  readonly notifications: InMemoryNotificationPublisher;
  readonly quotas: InMemoryQuotaRepository;
}

export function createApp(): App {
  const clock = new SystemClock();
  const ids = new UuidGenerator();
  const quotas = new InMemoryQuotaRepository(
    new Map([
      ["session-1", 3],
      ["session-2", 0],
    ]),
  );
  const orders = new InMemoryOrderRepository();
  const tickets = new InMemoryTicketRepository();
  const notifications = new InMemoryNotificationPublisher();
  const availability = new AvailabilityService(quotas);
  const pricing = new PricingService();
  const payments = new FakePaymentAdapter();
  const ticketIssuer = new QrTicketIssuer(ids, clock, new HmacQrSigner("dev-secret"));
  const createOrder = new CreateOrderUseCase(availability, pricing, orders, payments, ids, clock);
  const confirmPayment = new ConfirmPaymentUseCase(
    orders,
    tickets,
    ticketIssuer,
    availability,
    notifications,
  );
  const controller = new OrderController(createOrder, confirmPayment);
  return { controller, orders, tickets, notifications, quotas };
}
