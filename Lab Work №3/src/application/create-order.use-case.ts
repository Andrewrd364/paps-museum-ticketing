import type { AvailabilityService } from "../domain/availability";
import type { DiscountPolicy } from "../domain/discount";
import { InvalidOrderError } from "../domain/errors";
import type { Money } from "../domain/money";
import { Order, OrderItem } from "../domain/order";
import type { PricingService } from "../domain/pricing";
import type { Clock, IdGenerator, OrderRepository, PaymentProcessor } from "../domain/ports";

export interface CreateOrderCommand {
  readonly visitorId: string;
  readonly visitorEmail: string;
  readonly sessionId: string;
  readonly items: ReadonlyArray<{
    readonly ticketTypeId: string;
    readonly quantity: number;
    readonly unitPrice: Money;
  }>;
  readonly discount: DiscountPolicy;
  readonly returnUrl: string;
}

export interface CreatedOrder {
  readonly orderId: string;
  readonly paymentId: string;
  readonly paymentUrl: string;
  readonly total: Money;
}

export class CreateOrderUseCase {
  constructor(
    private readonly availability: AvailabilityService,
    private readonly pricing: PricingService,
    private readonly orders: OrderRepository,
    private readonly payments: PaymentProcessor,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(command: CreateOrderCommand): Promise<CreatedOrder> {
    if (!command.visitorId.trim() || !command.visitorEmail.trim()) {
      throw new InvalidOrderError("Visitor id and email are required");
    }
    const items = command.items.map(
      (item) => new OrderItem(item.ticketTypeId, item.quantity, item.unitPrice),
    );
    const pricing = this.pricing.calculate(items, command.discount);
    const createdAt = this.clock.now();
    const order = new Order(
      this.ids.next(),
      command.visitorId,
      command.visitorEmail,
      command.sessionId,
      items,
      pricing,
      "PENDING_PAYMENT",
      createdAt,
      new Date(createdAt.getTime() + 15 * 60 * 1000),
    );

    await this.availability.reserve(order.sessionId, order.totalQuantity);

    try {
      const intent = await this.payments.initiate(order, command.returnUrl);
      await this.orders.save(order.withPaymentId(intent.paymentId));
      return {
        orderId: order.id,
        paymentId: intent.paymentId,
        paymentUrl: intent.paymentUrl,
        total: pricing.total,
      };
    } catch (error) {
      await this.availability.release(order.sessionId, order.totalQuantity);
      throw error;
    }
  }
}
