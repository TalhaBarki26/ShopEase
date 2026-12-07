import { CartLine, Order, PricedLine, ShopError } from '../../domain/models';
import { IOrderRepository, IProductReader, IStockUpdater } from '../../data/interfaces';
import { PriceCalculator } from '../pricing/PriceCalculator';
import { PaymentRegistry } from '../payment/PaymentMethods';
import { INotifier } from '../notification/Notifiers';

export interface CheckoutRequest {
  customerName: string;
  email: string;
  phone: string;
  items: CartLine[];
  couponCode?: string;
  paymentMethod: string;
}

// =================================================================
// D — DEPENDENCY INVERSION PRINCIPLE
// "High-level modules should not depend on low-level modules.
//  Both should depend on abstractions."
//
// OrderService (high-level business policy) never writes `new
// SqliteOrderRepository()` or `new EmailNotifier()`. It receives
// ABSTRACTIONS (interfaces) through its constructor. The concrete
// classes are chosen in ONE place – src/container.ts (composition
// root). Tests and the live demo give it in-memory repositories and
// a fake notifier, and the service works unchanged.
// =================================================================
// @solid:DIP:start
export class OrderService {
  constructor(
    private readonly products: IProductReader,   // abstraction
    private readonly stock: IStockUpdater,       // abstraction
    private readonly orders: IOrderRepository,   // abstraction
    private readonly pricing: PriceCalculator,
    private readonly payments: PaymentRegistry,
    private readonly notifier: INotifier,        // abstraction
  ) {}

  placeOrder(req: CheckoutRequest): Order {
    this.validate(req);
    const lines = this.priceLines(req.items);
    const price = this.pricing.calculate(lines, req.couponCode || undefined);

    const method = this.payments.get(req.paymentMethod);
    if (!method) throw new ShopError(`Unknown payment method "${req.paymentMethod}"`);
    const payment = method.pay(price.total);          // works for ANY PaymentMethod (LSP)
    if (!payment.success) throw new ShopError(`Payment failed: ${payment.message}`, 402);

    lines.forEach((l) => this.stock.decreaseStock(l.productId, l.quantity));

    const order = this.orders.save({
      customerName: req.customerName.trim(),
      email: req.email.trim(),
      phone: req.phone.trim(),
      lines,
      ...price,
      paymentMethod: method.label,
      paymentReference: payment.reference,
      status: payment.status,
      createdAt: new Date().toISOString(),
    });
    this.notifier.notify(order);
    return order;
  }

  listOrders(): Order[] {
    return this.orders.findAll();
  }
  // @solid:DIP:end

  private validate(req: CheckoutRequest): void {
    if (!req.customerName?.trim()) throw new ShopError('Customer name is required');
    if (!/^\S+@\S+\.\S+$/.test(req.email ?? '')) throw new ShopError('A valid email is required');
    if (!/^[0-9+\-\s]{7,15}$/.test(req.phone ?? '')) throw new ShopError('A valid phone number is required');
    if (!Array.isArray(req.items) || req.items.length === 0) throw new ShopError('Cart is empty');
  }

  private priceLines(items: CartLine[]): PricedLine[] {
    return items.map((item) => {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty < 1) throw new ShopError('Quantity must be at least 1');
      const p = this.products.findById(Number(item.productId));
      if (!p) throw new ShopError(`Product ${item.productId} not found`, 404);
      if (p.stock < qty) throw new ShopError(`Only ${p.stock} "${p.name}" left in stock`);
      return { productId: p.id, name: p.name, unitPrice: p.price, quantity: qty };
    });
  }
}
