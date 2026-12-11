import type { QuotaRepository } from "../domain/ports";

export class InMemoryQuotaRepository implements QuotaRepository {
  private readonly reserved = new Map<string, number>();

  constructor(private readonly capacities: ReadonlyMap<string, number>) {}

  async reserve(sessionId: string, quantity: number): Promise<boolean> {
    const capacity = this.capacities.get(sessionId) ?? 0;
    const current = this.reserved.get(sessionId) ?? 0;
    if (current + quantity > capacity) {
      return false;
    }
    this.reserved.set(sessionId, current + quantity);
    return true;
  }

  async release(sessionId: string, quantity: number): Promise<void> {
    const current = this.reserved.get(sessionId) ?? 0;
    this.reserved.set(sessionId, Math.max(0, current - quantity));
  }

  getReserved(sessionId: string): number {
    return this.reserved.get(sessionId) ?? 0;
  }
}
