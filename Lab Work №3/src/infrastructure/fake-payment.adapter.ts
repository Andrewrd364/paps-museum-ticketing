import type { Order } from "../domain/order";
import type { PaymentIntent, PaymentProcessor } from "../domain/ports";

export class FakePaymentAdapter implements PaymentProcessor {
  private sequence = 0;

  async initiate(order: Order, returnUrl: string): Promise<PaymentIntent> {
    const paymentId = `pay_${order.id}_${++this.sequence}`;
    return {
      paymentId,
      paymentUrl: `${returnUrl}?paymentId=${paymentId}`,
    };
  }
}
