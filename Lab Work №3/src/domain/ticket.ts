import type { Clock, IdGenerator, QrSigner } from "./ports";
import type { Order, OrderItem } from "./order";

export class Ticket {
  constructor(
    readonly id: string,
    readonly orderId: string,
    readonly sessionId: string,
    readonly ticketTypeId: string,
    readonly qrPayload: string,
    readonly signature: string,
    readonly issuedAt: Date,
  ) {}
}

export interface TicketIssuer {
  issue(order: Order, item: OrderItem): Ticket[];
}

export class QrTicketIssuer implements TicketIssuer {
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly signer: QrSigner,
  ) {}

  issue(order: Order, item: OrderItem): Ticket[] {
    return Array.from({ length: item.quantity }, () => {
      const id = this.ids.next();
      const payload = JSON.stringify({
        ticketId: id,
        orderId: order.id,
        sessionId: order.sessionId,
        ticketTypeId: item.ticketTypeId,
      });
      return new Ticket(
        id,
        order.id,
        order.sessionId,
        item.ticketTypeId,
        payload,
        this.signer.sign(payload),
        this.clock.now(),
      );
    });
  }
}
