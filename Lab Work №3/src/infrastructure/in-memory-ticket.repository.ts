import type { TicketRepository } from "../domain/ports";
import type { Ticket } from "../domain/ticket";

export class InMemoryTicketRepository implements TicketRepository {
  private readonly tickets: Ticket[] = [];

  async saveMany(tickets: readonly Ticket[]): Promise<void> {
    this.tickets.push(...tickets);
  }

  async findByOrderId(orderId: string): Promise<Ticket[]> {
    return this.tickets.filter((ticket) => ticket.orderId === orderId);
  }

  all(): Ticket[] {
    return [...this.tickets];
  }
}
