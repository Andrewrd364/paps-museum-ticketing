import type { Order } from "../domain/order";
import type { OrderRepository } from "../domain/ports";

export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, order);
  }

  async findByPaymentId(paymentId: string): Promise<Order | null> {
    for (const order of this.orders.values()) {
      if (order.paymentId === paymentId) {
        return order;
      }
    }
    return null;
  }

  all(): Order[] {
    return [...this.orders.values()];
  }
}
