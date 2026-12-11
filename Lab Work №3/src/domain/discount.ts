import { InvalidOrderError } from "./errors";
import { Money } from "./money";

export interface DiscountPolicy {
  readonly code: string;
  discountFor(subtotal: Money): Money;
}

export class NoDiscount implements DiscountPolicy {
  readonly code = "NONE";

  discountFor(subtotal: Money): Money {
    return Money.of(0, subtotal.currency);
  }
}

export class PercentDiscount implements DiscountPolicy {
  constructor(
    readonly code: string,
    private readonly percent: number,
  ) {
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw new InvalidOrderError("Percent must be between 0 and 100");
    }
  }

  discountFor(subtotal: Money): Money {
    return subtotal.percentage(this.percent);
  }
}

export class FixedAmountDiscount implements DiscountPolicy {
  constructor(
    readonly code: string,
    private readonly amount: Money,
  ) {}

  discountFor(subtotal: Money): Money {
    this.amount.assertSameCurrency(subtotal);
    return this.amount.amount > subtotal.amount ? subtotal : this.amount;
  }
}

export class DiscountCatalog {
  static byCode(code: string): DiscountPolicy {
    switch (code.toUpperCase()) {
      case "NONE":
        return new NoDiscount();
      case "STUDENT":
        return new PercentDiscount("STUDENT", 20);
      case "PROMO300":
        return new FixedAmountDiscount("PROMO300", Money.of(300));
      default:
        throw new InvalidOrderError(`Unknown discount code: ${code}`);
    }
  }
}
