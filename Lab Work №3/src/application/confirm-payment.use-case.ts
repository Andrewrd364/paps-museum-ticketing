import type { AvailabilityService } from "../domain/availability";
import { InvalidOrderError } from "../domain/errors";
import type { NotificationPublisher, OrderRepository, TicketRepository } from "../domain/ports";
import type { TicketIssuer } from "../domain/ticket";

export interface ConfirmPaymentCommand {
  readonly paymentId: string;
  readonly status: "PAID" | "DECLINED";
}

export interface PaymentConfirmation {
  readonly orderId: string;
  readonly status: "PAID" | "PAYMENT_FAILED";
  readonly ticketIds: readonly string[];
}

export class ConfirmPaymentUseCase {
  private readonly inProgress = new Map<string, Promise<PaymentConfirmation>>();

  constructor(
    private readonly orders: OrderRepository,
    private readonly tickets: TicketRepository,
    private readonly ticketIssuer: TicketIssuer,
    private readonly availability: AvailabilityService,
    private readonly notifications: NotificationPublisher,
  ) {}

  execute(command: ConfirmPaymentCommand): Promise<PaymentConfirmation> {
    const current = this.inProgress.get(command.paymentId);
    if (current) {
      return current;
    }

    // Дубликаты webhook в одном процессе используют результат первой обработки.
    const confirmation = this.confirm(command).finally(() => {
      this.inProgress.delete(command.paymentId);
    });
    this.inProgress.set(command.paymentId, confirmation);
    return confirmation;
  }

  private async confirm(command: ConfirmPaymentCommand): Promise<PaymentConfirmation> {
    const order = await this.orders.findByPaymentId(command.paymentId);
    if (!order) {
      throw new InvalidOrderError("Order not found for payment");
    }
    if (order.status === "PAID") {
      const existing = await this.tickets.findByOrderId(order.id);
      return {
        orderId: order.id,
        status: "PAID",
        ticketIds: existing.map((ticket) => ticket.id),
      };
    }
    if (order.status === "PAYMENT_FAILED") {
      return { orderId: order.id, status: "PAYMENT_FAILED", ticketIds: [] };
    }
    if (command.status === "DECLINED") {
      await this.availability.release(order.sessionId, order.totalQuantity);
      await this.orders.save(order.markFailed());
      return { orderId: order.id, status: "PAYMENT_FAILED", ticketIds: [] };
    }

    const paid = order.markPaid(command.paymentId);
    const tickets = paid.items.flatMap((item) => this.ticketIssuer.issue(paid, item));
    await this.tickets.saveMany(tickets);
    await this.orders.save(paid);
    await this.notifications.publish({
      type: "TICKET_ISSUED",
      orderId: paid.id,
      ticketIds: tickets.map((ticket) => ticket.id),
      email: paid.visitorEmail,
    });
    return {
      orderId: paid.id,
      status: "PAID",
      ticketIds: tickets.map((ticket) => ticket.id),
    };
  }
}
