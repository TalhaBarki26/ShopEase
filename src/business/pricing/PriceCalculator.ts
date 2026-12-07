import { PricedLine, ShopError } from '../../domain/models';
import { DiscountRule } from './DiscountRules';

export interface PriceBreakdown {
  subtotal: number;
  discount: number;
  discountName: string;
  total: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

// @solid:OCP2:start
/**
 * CLOSED for modification: this class never mentions a concrete coupon.
 * OPEN for extension: pass in any number of DiscountRule objects.
 */
export class PriceCalculator {
  private readonly rules = new Map<string, DiscountRule>();

  constructor(rules: DiscountRule[]) {
    rules.forEach((r) => this.rules.set(r.code.toUpperCase(), r));
  }

  availableCoupons(): { code: string; description: string }[] {
    return [...this.rules.values()].map((r) => ({ code: r.code, description: r.description }));
  }

  calculate(lines: PricedLine[], couponCode?: string): PriceBreakdown {
    const subtotal = round2(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0));
    if (!couponCode) return { subtotal, discount: 0, discountName: 'None', total: subtotal };

    const rule = this.rules.get(couponCode.trim().toUpperCase());
    if (!rule) throw new ShopError(`Coupon "${couponCode}" is not valid`);

    const discount = round2(Math.min(rule.calculate(subtotal, lines), subtotal));
    return { subtotal, discount, discountName: `${rule.code} – ${rule.description}`, total: round2(subtotal - discount) };
  }
}
// @solid:OCP2:end
