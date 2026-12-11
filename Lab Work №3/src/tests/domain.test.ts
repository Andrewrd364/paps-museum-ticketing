import test from "node:test";
import assert from "node:assert/strict";
import { Money } from "../domain/money";
import { FixedAmountDiscount, NoDiscount, PercentDiscount } from "../domain/discount";
import { PricingService } from "../domain/pricing";

test("Money adds and multiplies amounts in the same currency", () => {
  const price = Money.of(1000);
  const total = price.multiply(2).add(Money.of(500));

  assert.equal(total.amount, 2500);
  assert.equal(total.currency, "RUB");
});

test("Money rejects negative amounts and currency mismatch", () => {
  assert.throws(() => Money.of(-1));
  assert.throws(() => Money.of(100, "RUB").add(Money.of(100, "USD")));
});

test("PricingService applies a percentage discount", () => {
  const result = new PricingService().calculate(
    [{ unitPrice: Money.of(1000), quantity: 2 }],
    new PercentDiscount("STUDENT", 20),
  );

  assert.equal(result.subtotal.amount, 2000);
  assert.equal(result.discount.amount, 400);
  assert.equal(result.total.amount, 1600);
});

test("PricingService applies a fixed discount without going below zero", () => {
  const pricing = new PricingService();
  const regular = pricing.calculate(
    [{ unitPrice: Money.of(1000), quantity: 2 }],
    new FixedAmountDiscount("PROMO300", Money.of(300)),
  );
  const capped = pricing.calculate(
    [{ unitPrice: Money.of(100), quantity: 1 }],
    new FixedAmountDiscount("BIG", Money.of(300)),
  );

  assert.equal(regular.total.amount, 1700);
  assert.equal(capped.total.amount, 0);
});

test("Discount policies are substitutable and never make the total negative", () => {
  const pricing = new PricingService();
  const lines = [{ unitPrice: Money.of(1000), quantity: 2 }];
  const policies = [
    new NoDiscount(),
    new PercentDiscount("STUDENT", 20),
    new FixedAmountDiscount("PROMO300", Money.of(300)),
  ];

  const totals = policies.map((policy) => pricing.calculate(lines, policy).total.amount);

  assert.deepEqual(totals, [2000, 1600, 1700]);
  assert.ok(totals.every((total) => total >= 0));
});
