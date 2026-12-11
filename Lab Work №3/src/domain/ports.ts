import type { Order } from "./order";
import type { Ticket } from "./ticket";

export interface Clock {
  now(): Date;
}

export interface IdGenerator {
  next(): string;
}

export interface QrSigner {
  sign(payload: string): string;
}

export interface QuotaRepository {
  reserve(sessionId: string, quantity: number): Promise<boolean>;
  release(sessionId: string, quantity: number): Promise<void>;
}

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findByPaymentId(paymentId: string): Promise<Order | null>;
}

export interface TicketRepository {
  saveMany(tickets: readonly Ticket[]): Promise<void>;
  findByOrderId(orderId: string): Promise<Ticket[]>;
}

export interface NotificationEvent {
  readonly type: "TICKET_ISSUED";
  readonly orderId: string;
  readonly ticketIds: readonly string[];
  readonly email: string;
}

export interface NotificationPublisher {
  publish(event: NotificationEvent): Promise<void>;
}

export interface PaymentIntent {
  readonly paymentId: string;
  readonly paymentUrl: string;
}

export interface PaymentProcessor {
  initiate(order: Order, returnUrl: string): Promise<PaymentIntent>;
}
