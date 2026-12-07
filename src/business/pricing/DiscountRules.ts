import { PricedLine } from '../../domain/models';

// =================================================================
// O — OPEN/CLOSED PRINCIPLE
// "Software entities should be open for extension, closed for modification."
//
// Every coupon is its own class that implements DiscountRule.
// PriceCalculator works with ANY DiscountRule, so a new promotion
// (e.g. FestivalDiscount below) is added by writing a NEW class and
// registering it – PriceCalculator's code is never edited.
// =================================================================
// @solid:OCP:start
export interface DiscountRule {
  readonly code: string;          // coupon code typed by the customer
  readonly description: string;
  /** returns the discount amount in Rs. for this cart */
  calculate(subtotal: number, lines: PricedLine[]): number;
}

export class PercentageDiscount implements DiscountRule {
  constructor(public readonly code: string, private readonly percent: number) {}
  get description() { return `${this.percent}% off the whole order`; }
  calculate(subtotal: number): number {
    return (subtotal * this.percent) / 100;
  }
}

export class FlatDiscountOverAmount implements DiscountRule {
  constructor(public readonly code: string, private readonly minimum: number, private readonly amount: number) {}
  get description() { return `Rs. ${this.amount} off orders above Rs. ${this.minimum}`; }
  calculate(subtotal: number): number {
    return subtotal >= this.minimum ? this.amount : 0;
  }
}

export class BulkItemDiscount implements DiscountRule {
  constructor(public readonly code: string, private readonly minQty: number, private readonly percent: number) {}
  get description() { return `${this.percent}% off any item bought ${this.minQty}+ times`; }
  calculate(_subtotal: number, lines: PricedLine[]): number {
    return lines
      .filter((l) => l.quantity >= this.minQty)
      .reduce((sum, l) => sum + (l.unitPrice * l.quantity * this.percent) / 100, 0);
  }
}

// NEW promotion added later – no existing class was modified.
export class FestivalDiscount implements DiscountRule {
  readonly code = 'EID25';
  readonly description = '25% off, maximum Rs. 3000 (Eid festival offer)';
  calculate(subtotal: number): number {
    return Math.min(subtotal * 0.25, 3000);
  }
}
// @solid:OCP:end
