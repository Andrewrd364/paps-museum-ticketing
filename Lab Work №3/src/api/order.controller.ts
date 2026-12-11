import type { ConfirmPaymentUseCase } from "../application/confirm-payment.use-case";
import type { CreateOrderUseCase } from "../application/create-order.use-case";
import { DiscountCatalog } from "../domain/discount";
import { InvalidOrderError, SoldOutError } from "../domain/errors";
import { Money } from "../domain/money";

export interface CreateOrderRequest {
  readonly visitorId: string;
  readonly email: string;
  readonly sessionId: string;
  readonly items: ReadonlyArray<{
    readonly ticketTypeId: string;
    readonly quantity: number;
    readonly unitPrice: number;
    readonly currency?: string;
  }>;
  readonly discountCode?: string;
  readonly returnUrl: string;
}

export interface PaymentWebhookRequest {
  readonly paymentId: string;
  readonly status: "PAID" | "DECLINED";
}

export interface HttpResponse {
  readonly status: number;
  readonly body: unknown;
}

export class OrderController {
  constructor(
    private readonly createOrder: CreateOrderUseCase,
    private readonly confirmPayment: ConfirmPaymentUseCase,
  ) {}

  async create(request: CreateOrderRequest): Promise<HttpResponse> {
    try {
      const items = request.items.map((item) => ({
        ticketTypeId: item.ticketTypeId,
        quantity: item.quantity,
        unitPrice: Money.of(item.unitPrice, item.currency ?? "RUB"),
      }));
      const discount = DiscountCatalog.byCode(request.discountCode ?? "NONE");
      const result = await this.createOrder.execute({
        visitorId: request.visitorId,
        visitorEmail: request.email,
        sessionId: request.sessionId,
        items,
        discount,
        returnUrl: request.returnUrl,
      });
      return { status: 201, body: result };
    } catch (error) {
      return this.toErrorResponse(error);
    }
  }

  async paymentWebhook(request: PaymentWebhookRequest): Promise<HttpResponse> {
    try {
      const result = await this.confirmPayment.execute(request);
      return { status: 200, body: result };
    } catch (error) {
      return this.toErrorResponse(error);
    }
  }

  private toErrorResponse(error: unknown): HttpResponse {
    if (error instanceof SoldOutError) {
      return { status: 409, body: { error: "SOLD_OUT", message: error.message } };
    }
    if (error instanceof InvalidOrderError) {
      return { status: 400, body: { error: "INVALID_ORDER", message: error.message } };
    }
    return { status: 500, body: { error: "INTERNAL_ERROR" } };
  }
}
