// =================================================================
// L — LISKOV SUBSTITUTION PRINCIPLE
// "Objects of a superclass should be replaceable with objects of its
//  subclasses without breaking the program."
//
// Every payment method extends PaymentMethod and keeps the SAME
// contract:
//   * pay(amount) never throws for a normal amount,
//   * it always returns a PaymentResult,
//   * success=false is used for "declined" (no special exceptions),
//   * no subclass asks for extra preconditions.
// Because of that, OrderService (and the checkout loop in the demo)
// works with ANY subclass without using instanceof or if/else on the
// payment type.
// =================================================================
// @solid:LSP:start
export interface PaymentResult {
  success: boolean;
  reference: string;
  status: 'PAID' | 'PENDING_PAYMENT';
  message: string;
}

export abstract class PaymentMethod {
  abstract readonly id: string;
  abstract readonly label: string;

  /** Template: validates the amount the same way for every subclass. */
  pay(amount: number): PaymentResult {
    if (!(amount > 0)) return { success: false, reference: '-', status: 'PENDING_PAYMENT', message: 'Invalid amount' };
    return this.process(amount);
  }

  protected abstract process(amount: number): PaymentResult;

  protected ref(prefix: string): string {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1000)}`;
  }
}

export class CardPayment extends PaymentMethod {
  readonly id = 'card';
  readonly label = 'Credit / Debit Card';
  protected process(amount: number): PaymentResult {
    return { success: true, reference: this.ref('CARD'), status: 'PAID', message: `Rs. ${amount} charged to card` };
  }
}

export class CashOnDelivery extends PaymentMethod {
  readonly id = 'cod';
  readonly label = 'Cash on Delivery';
  protected process(amount: number): PaymentResult {
    return { success: true, reference: this.ref('COD'), status: 'PENDING_PAYMENT', message: `Collect Rs. ${amount} at the door` };
  }
}

export class WalletPayment extends PaymentMethod {
  readonly id = 'wallet';
  readonly label = 'ShopEase Wallet';
  constructor(private balance = 50000) {
    super();
  }
  protected process(amount: number): PaymentResult {
    // A declined payment is reported through the normal result –
    // NOT by throwing a new kind of error the caller does not expect.
    if (amount > this.balance) {
      return { success: false, reference: '-', status: 'PENDING_PAYMENT', message: `Wallet balance Rs. ${this.balance} is too low` };
    }
    this.balance -= amount;
    return { success: true, reference: this.ref('WAL'), status: 'PAID', message: `Rs. ${amount} paid from wallet (left: Rs. ${this.balance})` };
  }
}
// @solid:LSP:end

export class PaymentRegistry {
  private readonly methods = new Map<string, PaymentMethod>();
  constructor(methods: PaymentMethod[]) {
    methods.forEach((m) => this.methods.set(m.id, m));
  }
  get(id: string): PaymentMethod | undefined {
    return this.methods.get(id);
  }
  list(): { id: string; label: string }[] {
    return [...this.methods.values()].map((m) => ({ id: m.id, label: m.label }));
  }
  all(): PaymentMethod[] {
    return [...this.methods.values()];
  }
}
