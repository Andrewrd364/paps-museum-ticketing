import { Money } from "./money";
import { PriceBreakdown } from "./pricing";

export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "PAYMENT_FAILED";

export class OrderItem {
  constructor(
    readonly ticketTypeId: string,
    readonly quantity: number,
    readonly unitPrice: Money,
  ) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly visitorId: string,
    readonly visitorEmail: string,
    readonly sessionId: string,
    readonly items: readonly OrderItem[],
    readonly pricing: PriceBreakdown,
    readonly status: OrderStatus,
    readonly createdAt: Date,
    readonly expiresAt: Date,
    readonly paymentId?: string,
  ) {}

  get totalQuantity(): number {
    return this.items.reduce((sum, item) => sum + item.quantity, 0);
  }

  withPaymentId(paymentId: string): Order {
    return new Order(
      this.id,
      this.visitorId,
      this.visitorEmail,
      this.sessionId,
      this.items,
      this.pricing,
      this.status,
      this.createdAt,
      this.expiresAt,
      paymentId,
    );
  }

  markPaid(paymentId: string): Order {
    return new Order(
      this.id,
      this.visitorId,
      this.visitorEmail,
      this.sessionId,
      this.items,
      this.pricing,
      "PAID",
      this.createdAt,
      this.expiresAt,
      paymentId,
    );
  }

  markFailed(): Order {
    return new Order(
      this.id,
      this.visitorId,
      this.visitorEmail,
      this.sessionId,
      this.items,
      this.pricing,
      "PAYMENT_FAILED",
      this.createdAt,
      this.expiresAt,
      this.paymentId,
    );
  }
}
