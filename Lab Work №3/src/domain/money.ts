import { InvalidOrderError } from "./errors";

export class Money {
  private constructor(readonly amount: number, readonly currency: string) {}

  static of(amount: number, currency = "RUB"): Money {
    if (!Number.isFinite(amount) || amount < 0) {
      throw new InvalidOrderError("Amount must be a non-negative finite number");
    }
    return new Money(Math.round(amount * 100) / 100, currency);
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.of(this.amount + other.amount, this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.of(this.amount - other.amount, this.currency);
  }

  multiply(factor: number): Money {
    if (!Number.isFinite(factor) || factor < 0) {
      throw new InvalidOrderError("Factor must be a non-negative finite number");
    }
    return Money.of(this.amount * factor, this.currency);
  }

  percentage(percent: number): Money {
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw new InvalidOrderError("Percent must be between 0 and 100");
    }
    return Money.of((this.amount * percent) / 100, this.currency);
  }

  assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new InvalidOrderError(`Currency mismatch: ${this.currency} and ${other.currency}`);
    }
  }

  equals(other: Money): boolean {
    return this.amount === other.amount && this.currency === other.currency;
  }

  toJSON(): { amount: number; currency: string } {
    return { amount: this.amount, currency: this.currency };
  }

  toString(): string {
    return `${this.amount.toFixed(2)} ${this.currency}`;
  }
}
