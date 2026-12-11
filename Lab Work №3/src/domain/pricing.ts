import { DiscountPolicy } from "./discount";
import { InvalidOrderError } from "./errors";
import { Money } from "./money";

export interface PricingLine {
  readonly quantity: number;
  readonly unitPrice: Money;
}

export interface PriceBreakdown {
  readonly subtotal: Money;
  readonly discount: Money;
  readonly total: Money;
}

export class PricingService {
  calculate(lines: readonly PricingLine[], discount: DiscountPolicy): PriceBreakdown {
    if (lines.length === 0) {
      throw new InvalidOrderError("Order must contain at least one line");
    }
    const subtotal = lines.reduce((sum, line) => {
      if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
        throw new InvalidOrderError("Quantity must be a positive integer");
      }
      return sum.add(line.unitPrice.multiply(line.quantity));
    }, Money.of(0, lines[0].unitPrice.currency));
    const discountAmount = discount.discountFor(subtotal);
    if (discountAmount.amount > subtotal.amount) {
      throw new InvalidOrderError("Discount cannot exceed subtotal");
    }
    return {
      subtotal,
      discount: discountAmount,
      total: subtotal.subtract(discountAmount),
    };
  }
}
