import { describe, expect, it } from 'vitest';
import { ProductValidator } from '../src/business/catalog/ProductValidator';
import { CatalogService, ProductAdminService } from '../src/business/catalog/ProductServices';
import { BulkItemDiscount, FestivalDiscount, PercentageDiscount } from '../src/business/pricing/DiscountRules';
import { PriceCalculator } from '../src/business/pricing/PriceCalculator';
import { CardPayment, CashOnDelivery, PaymentMethod, PaymentRegistry, WalletPayment } from '../src/business/payment/PaymentMethods';
import { InMemoryOrderRepository, InMemoryProductRepository } from '../src/data/InMemoryRepositories';
import { OrderService } from '../src/business/orders/OrderService';
import { INotifier } from '../src/business/notification/Notifiers';
import { IProductReader } from '../src/data/interfaces';
import { SolidDemoService } from '../src/business/solid/SolidDemoService';
import { NewProduct, Order } from '../src/domain/models';

const seed: NewProduct[] = [
  { name: 'Headphones', description: '', category: 'Electronics', price: 1000, stock: 5, imageUrl: '' },
  { name: 'Shirt', description: '', category: 'Clothing', price: 500, stock: 10, imageUrl: '' },
];
const lines = [
  { productId: 1, name: 'Headphones', unitPrice: 1000, quantity: 1 },
  { productId: 2, name: 'Shirt', unitPrice: 500, quantity: 4 },
];

describe('S – Single Responsibility', () => {
  it('ProductValidator can be used on its own', () => {
    const v = new ProductValidator();
    expect(v.validate({ name: 'X', price: -1, stock: 1.5 })).toHaveLength(3);
    expect(v.validate({ name: 'Mug', price: 10, stock: 1 })).toEqual([]);
  });

  it('ProductAdminService delegates validation and storage', () => {
    const repo = new InMemoryProductRepository();
    const admin = new ProductAdminService(repo, repo, new ProductValidator());
    const p = admin.create({ name: 'Lamp', description: '', category: 'Home', price: 2000, stock: 3, imageUrl: '' });
    expect(admin.update(p.id, { price: 1800 }).price).toBe(1800);
    expect(() => admin.update(p.id, { price: 0 })).toThrow(/Price/);
    admin.remove(p.id);
    expect(repo.findAll()).toHaveLength(0);
  });
});

describe('O – Open/Closed', () => {
  it('new discount rules work without changing PriceCalculator', () => {
    const calc = new PriceCalculator([new PercentageDiscount('SAVE10', 10), new BulkItemDiscount('BULK3', 3, 15)]);
    expect(calc.calculate(lines).total).toBe(3000);
    expect(calc.calculate(lines, 'save10').total).toBe(2700);
    expect(calc.calculate(lines, 'BULK3').discount).toBe(300);
    expect(() => calc.calculate(lines, 'EID25')).toThrow(/not valid/);

    const extended = new PriceCalculator([new PercentageDiscount('SAVE10', 10), new FestivalDiscount()]);
    expect(extended.calculate(lines, 'EID25').discount).toBe(750);
  });
});

describe('L – Liskov Substitution', () => {
  const methods: PaymentMethod[] = [new CardPayment(), new CashOnDelivery(), new WalletPayment(1000)];

  it.each(methods.map((m) => [m.label, m] as const))('%s honours the PaymentMethod contract', (_label, m) => {
    const ok = m.pay(500);
    expect(ok.success).toBe(true);
    expect(ok.reference).not.toBe('-');
    const invalid = m.pay(0);
    expect(invalid.success).toBe(false);
  });

  it('a declined wallet payment returns success=false instead of throwing', () => {
    const w = new WalletPayment(100);
    expect(() => w.pay(1000)).not.toThrow();
    expect(w.pay(1000).success).toBe(false);
  });
});

describe('I – Interface Segregation', () => {
  it('a read-only source only needs IProductReader to be used by CatalogService', () => {
    const readOnly: IProductReader = {
      findAll: () => [{ id: 9, name: 'Feed item', description: '', category: 'X', price: 1, stock: 1, imageUrl: '' }],
      findById: () => undefined,
    };
    expect(new CatalogService(readOnly).list()).toHaveLength(1);
  });
});

describe('D – Dependency Inversion', () => {
  it('OrderService works with in-memory implementations of its abstractions', () => {
    const products = new InMemoryProductRepository(seed);
    const orders = new InMemoryOrderRepository();
    const sent: Order[] = [];
    const notifier: INotifier = { notify: (o) => sent.push(o) };
    const service = new OrderService(products, products, orders, new PriceCalculator([new PercentageDiscount('SAVE10', 10)]),
      new PaymentRegistry([new CardPayment()]), notifier);

    const order = service.placeOrder({
      customerName: 'Ali', email: 'ali@example.com', phone: '03001234567',
      items: [{ productId: 1, quantity: 2 }], couponCode: 'SAVE10', paymentMethod: 'card',
    });
    expect(order.total).toBe(1800);
    expect(products.findById(1)!.stock).toBe(3);
    expect(orders.findAll()).toHaveLength(1);
    expect(sent).toHaveLength(1);
  });

  it('rejects orders larger than the stock', () => {
    const products = new InMemoryProductRepository(seed);
    const service = new OrderService(products, products, new InMemoryOrderRepository(), new PriceCalculator([]),
      new PaymentRegistry([new CardPayment()]), { notify: () => {} });
    expect(() => service.placeOrder({
      customerName: 'Ali', email: 'ali@example.com', phone: '03001234567',
      items: [{ productId: 1, quantity: 99 }], paymentMethod: 'card',
    })).toThrow(/left in stock/);
  });
});

describe('SOLID demo page', () => {
  it('returns all five principles with code and output', () => {
    const demos = new SolidDemoService().runAll();
    expect(demos.map((d) => d.letter).join('')).toBe('SOLID');
    demos.forEach((d) => {
      expect(d.code.length).toBeGreaterThan(50);
      expect(d.code).not.toMatch(/\(snippet .* not found|source file .* not available/);
      expect(d.output.length).toBeGreaterThan(3);
    });
  });
});
