import { InvalidOrderError, SoldOutError } from "./errors";
import type { QuotaRepository } from "./ports";

export class AvailabilityService {
  constructor(private readonly quotas: QuotaRepository) {}

  async reserve(sessionId: string, quantity: number): Promise<void> {
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new InvalidOrderError("Quantity must be a positive integer");
    }
    const reserved = await this.quotas.reserve(sessionId, quantity);
    if (!reserved) {
      throw new SoldOutError("Not enough seats for this session");
    }
  }

  async release(sessionId: string, quantity: number): Promise<void> {
    await this.quotas.release(sessionId, quantity);
  }
}
