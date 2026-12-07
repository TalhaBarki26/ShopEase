import fs from 'node:fs';
import path from 'node:path';
import { NewProduct, Order, ShopError } from '../../domain/models';
import { InMemoryOrderRepository, InMemoryProductRepository } from '../../data/InMemoryRepositories';
import { IProductReader } from '../../data/interfaces';
import { ProductValidator } from '../catalog/ProductValidator';
import { CatalogService, ProductAdminService } from '../catalog/ProductServices';
import {
  BulkItemDiscount, FestivalDiscount, FlatDiscountOverAmount, PercentageDiscount,
} from '../pricing/DiscountRules';
import { PriceCalculator } from '../pricing/PriceCalculator';
import { CardPayment, CashOnDelivery, PaymentMethod, PaymentRegistry, WalletPayment } from '../payment/PaymentMethods';
import { INotifier } from '../notification/Notifiers';
import { OrderService } from '../orders/OrderService';

/**
 * Runs a small live experiment for each SOLID principle and returns
 * the source code that implements it together with the real output.
 * Shown on /solid.html so the principles can be demonstrated (and
 * screenshotted) while the website is running.
 */

export interface SolidDemo {
  key: string;
  letter: string;
  title: string;
  definition: string;
  howApplied: string;
  files: string[];
  code: string;
  output: string[];
}

const SRC = path.resolve(__dirname, '..', '..', '..', 'src');

function snippet(file: string, tag: string): string {
  try {
    const text = fs.readFileSync(path.join(SRC, file), 'utf8');
    const start = text.indexOf(`// @solid:${tag}:start`);
    const end = text.indexOf(`// @solid:${tag}:end`);
    if (start < 0 || end < 0) return `// (snippet ${tag} not found in ${file})`;
    return text.slice(text.indexOf('\n', start) + 1, end).replace(/\s+$/, '');
  } catch {
    return `// source file ${file} is not available on this server`;
  }
}

const sample: NewProduct[] = [
  { name: 'Wireless Headphones', description: '', category: 'Electronics', price: 7499, stock: 5, imageUrl: '🎧' },
  { name: 'Cotton T-Shirt', description: '', category: 'Clothing', price: 1499, stock: 10, imageUrl: '👕' },
];

export class SolidDemoService {
  runAll(): SolidDemo[] {
    return [this.srp(), this.ocp(), this.lsp(), this.isp(), this.dip()];
  }

  // ---------------------------------------------------------------- S
  private srp(): SolidDemo {
    const out: string[] = [];
    const validator = new ProductValidator();
    const repo = new InMemoryProductRepository();
    const admin = new ProductAdminService(repo, repo, validator);

    out.push('1) ProductValidator alone (no database, no HTTP needed):');
    const bad = { name: 'X', price: -5, stock: 2.5 };
    out.push(`   validate(${JSON.stringify(bad)})`);
    validator.validate(bad).forEach((e) => out.push(`   ✗ ${e}`));
    out.push(`   validate({name:"Mug", price:799, stock:10}) -> ${JSON.stringify(validator.validate({ name: 'Mug', price: 799, stock: 10 }))} (valid)`);

    out.push('', '2) ProductAdminService uses the validator + repository, each doing one job:');
    const created = admin.create({ name: 'Coffee Mug', description: 'Ceramic', category: 'Home', price: 799, stock: 10, imageUrl: '☕' });
    out.push(`   create()  -> saved product #${created.id} "${created.name}" Rs. ${created.price}`);
    const updated = admin.update(created.id, { price: 699 });
    out.push(`   update()  -> price changed to Rs. ${updated.price}`);
    try {
      admin.update(created.id, { price: 0 });
    } catch (e) {
      out.push(`   update(price: 0) rejected by validator -> "${(e as Error).message}"`);
    }
    admin.remove(created.id);
    out.push(`   remove()  -> products left in repository: ${repo.findAll().length}`);
    out.push('', '✔ Validation rules, business rules, persistence and HTTP live in separate classes.');

    return {
      key: 'srp', letter: 'S', title: 'Single Responsibility Principle',
      definition: 'A class should have only one reason to change.',
      howApplied:
        'Product management is split into ProductValidator (validation only), ProductAdminService (business rules only), ' +
        'SqliteProductRepository (SQL only) and productRoutes (HTTP only).',
      files: ['src/business/catalog/ProductValidator.ts', 'src/business/catalog/ProductServices.ts'],
      code: snippet('business/catalog/ProductValidator.ts', 'SRP') + '\n\n' + snippet('business/catalog/ProductServices.ts', 'SRP2'),
      output: out,
    };
  }

  // ---------------------------------------------------------------- O
  private ocp(): SolidDemo {
    const out: string[] = [];
    const cart = [
      { productId: 1, name: 'Wireless Headphones', unitPrice: 7499, quantity: 1 },
      { productId: 2, name: 'Cotton T-Shirt', unitPrice: 1499, quantity: 3 },
    ];
    const original = new PriceCalculator([
      new PercentageDiscount('SAVE10', 10),
      new FlatDiscountOverAmount('FLAT500', 5000, 500),
      new BulkItemDiscount('BULK3', 3, 15),
    ]);
    out.push('Cart: 1 × Wireless Headphones (Rs. 7499) + 3 × Cotton T-Shirt (Rs. 1499)');
    out.push('', 'Version 1 – PriceCalculator with 3 discount classes:');
    for (const code of [undefined, 'SAVE10', 'FLAT500', 'BULK3']) {
      const r = original.calculate(cart, code);
      out.push(`   coupon ${String(code ?? 'none').padEnd(8)} subtotal ${r.subtotal}  discount ${r.discount.toFixed(2).padStart(8)}  total ${r.total}`);
    }
    try {
      original.calculate(cart, 'EID25');
    } catch (e) {
      out.push(`   coupon EID25    -> ${(e as ShopError).message}`);
    }

    out.push('', 'Version 2 – EXTENDED with the new FestivalDiscount class.');
    out.push('   PriceCalculator.ts was NOT modified; we only passed one more rule object:');
    const extended = new PriceCalculator([
      new PercentageDiscount('SAVE10', 10),
      new FlatDiscountOverAmount('FLAT500', 5000, 500),
      new BulkItemDiscount('BULK3', 3, 15),
      new FestivalDiscount(),
    ]);
    const r = extended.calculate(cart, 'EID25');
    out.push(`   coupon EID25    subtotal ${r.subtotal}  discount ${r.discount.toFixed(2).padStart(8)}  total ${r.total}`);
    out.push('', '✔ Open for extension (new DiscountRule classes), closed for modification (PriceCalculator unchanged).');

    return {
      key: 'ocp', letter: 'O', title: 'Open/Closed Principle',
      definition: 'Software entities should be open for extension but closed for modification.',
      howApplied:
        'Each coupon is a class implementing DiscountRule. PriceCalculator only talks to the DiscountRule interface, ' +
        'so new promotions (FestivalDiscount / EID25) are added without editing it.',
      files: ['src/business/pricing/DiscountRules.ts', 'src/business/pricing/PriceCalculator.ts'],
      code: snippet('business/pricing/DiscountRules.ts', 'OCP') + '\n\n' + snippet('business/pricing/PriceCalculator.ts', 'OCP2'),
      output: out,
    };
  }

  // ---------------------------------------------------------------- L
  private lsp(): SolidDemo {
    const out: string[] = [];
    // The checkout function only knows the BASE type PaymentMethod.
    const checkout = (method: PaymentMethod, amount: number) => {
      const r = method.pay(amount);
      return `${method.label.padEnd(20)} pay(${amount}) -> success=${String(r.success).padEnd(5)} status=${r.status.padEnd(15)} ${r.message}`;
    };
    const methods: PaymentMethod[] = [new CardPayment(), new CashOnDelivery(), new WalletPayment(10000)];

    out.push('function checkout(method: PaymentMethod, amount) – no instanceof, no if/else on type', '');
    out.push('Substituting each subclass for PaymentMethod, amount = Rs. 8997:');
    methods.forEach((m) => out.push('   ' + checkout(m, 8997)));
    out.push('', 'Same objects, amount = Rs. 4000 (wallet now has only Rs. 1003):');
    methods.forEach((m) => out.push('   ' + checkout(m, 4000)));
    out.push('', 'Invalid amount (0) is handled the same way by every subclass:');
    methods.forEach((m) => out.push('   ' + checkout(m, 0)));
    out.push('', '✔ Every subclass honours the base-class contract, so they are fully substitutable.');
    out.push('  A declined wallet payment returns success=false instead of throwing a surprise error.');

    return {
      key: 'lsp', letter: 'L', title: 'Liskov Substitution Principle',
      definition: 'Objects of a superclass must be replaceable with objects of its subclasses without breaking the program.',
      howApplied:
        'CardPayment, CashOnDelivery and WalletPayment extend the abstract PaymentMethod and keep its contract ' +
        '(always return a PaymentResult, never add extra preconditions). OrderService uses them only through PaymentMethod.',
      files: ['src/business/payment/PaymentMethods.ts'],
      code: snippet('business/payment/PaymentMethods.ts', 'LSP'),
      output: out,
    };
  }

  // ---------------------------------------------------------------- I
  private isp(): SolidDemo {
    const out: string[] = [];

    // A read-only supplier feed: it implements ONLY the small IProductReader interface.
    class SupplierFeed implements IProductReader {
      private items = [
        { id: 501, name: 'Gaming Mouse (supplier)', description: '', category: 'Electronics', price: 3499, stock: 12, imageUrl: '🖱️' },
        { id: 502, name: 'Keyboard (supplier)', description: '', category: 'Electronics', price: 4999, stock: 7, imageUrl: '⌨️' },
      ];
      findAll() { return this.items; }
      findById(id: number) { return this.items.find((p) => p.id === id); }
    }

    const feed = new SupplierFeed();
    const catalog = new CatalogService(feed);  // CatalogService needs only IProductReader
    out.push('SupplierFeed implements only IProductReader (2 methods: findAll, findById).');
    out.push('It does NOT have to write dummy create()/update()/delete()/decreaseStock() methods.', '');
    out.push('CatalogService(new SupplierFeed()).list():');
    catalog.list().forEach((p) => out.push(`   #${p.id} ${p.name} – Rs. ${p.price}`));

    const repo = new InMemoryProductRepository(sample);
    out.push('', 'InMemoryProductRepository implements all three role interfaces:');
    out.push(`   as IProductReader -> findAll() returns ${repo.findAll().length} products`);
    out.push(`   as IProductWriter -> create() returns #${repo.create({ ...sample[0], name: 'Speaker' }).id}`);
    repo.decreaseStock(1, 2);
    out.push(`   as IStockUpdater  -> decreaseStock(1, 2) -> stock now ${repo.findById(1)!.stock}`);
    out.push('', 'Which interfaces each client depends on:');
    out.push('   CatalogService       -> IProductReader');
    out.push('   ProductAdminService  -> IProductReader + IProductWriter');
    out.push('   OrderService         -> IProductReader + IStockUpdater + IOrderRepository');
    out.push('', '✔ No client is forced to depend on methods it does not use.');

    return {
      key: 'isp', letter: 'I', title: 'Interface Segregation Principle',
      definition: 'Clients should not be forced to depend on interfaces (methods) they do not use.',
      howApplied:
        'The product repository is split into IProductReader, IProductWriter and IStockUpdater. Each service depends ' +
        'only on the role it needs, and a read-only source can plug in by implementing just IProductReader.',
      files: ['src/data/interfaces.ts'],
      code: snippet('data/interfaces.ts', 'ISP'),
      output: out,
    };
  }

  // ---------------------------------------------------------------- D
  private dip(): SolidDemo {
    const out: string[] = [];

    class FakeNotifier implements INotifier {
      messages: string[] = [];
      notify(o: Order) { this.messages.push(`notified about order #${o.id} (Rs. ${o.total})`); }
    }

    const products = new InMemoryProductRepository(sample);
    const notifier = new FakeNotifier();
    const service = new OrderService(
      products, products, new InMemoryOrderRepository(),
      new PriceCalculator([new PercentageDiscount('SAVE10', 10)]),
      new PaymentRegistry([new CardPayment()]),
      notifier,
    );
    out.push('Production wiring (container.ts):  SQLite repositories + Email/SMS notifier');
    out.push('Demo wiring (this run):            In-memory repositories + FakeNotifier', '');
    out.push('OrderService.placeOrder() with the in-memory implementations:');
    const order = service.placeOrder({
      customerName: 'Demo Customer', email: 'demo@example.com', phone: '0300-1234567',
      items: [{ productId: 1, quantity: 1 }, { productId: 2, quantity: 2 }],
      couponCode: 'SAVE10', paymentMethod: 'card',
    });
    out.push(`   order #${order.id}: subtotal ${order.subtotal}, discount ${order.discount}, total ${order.total}, ${order.status}`);
    out.push(`   stock after order: headphones ${products.findById(1)!.stock}, t-shirts ${products.findById(2)!.stock}`);
    out.push(`   FakeNotifier received: "${notifier.messages[0]}"`);
    out.push('', '✔ OrderService code is identical in both cases – it depends on abstractions');
    out.push('  (IProductReader, IStockUpdater, IOrderRepository, INotifier), not on SQLite or email classes.');

    return {
      key: 'dip', letter: 'D', title: 'Dependency Inversion Principle',
      definition: 'High-level modules should not depend on low-level modules; both should depend on abstractions.',
      howApplied:
        'OrderService receives interfaces through its constructor. Concrete classes (SQLite repositories, ' +
        'Email/SMS notifiers) are created only in the composition root src/container.ts.',
      files: ['src/business/orders/OrderService.ts', 'src/container.ts'],
      code: snippet('business/orders/OrderService.ts', 'DIP') + '\n\n// ---- src/container.ts ----\n' + snippet('container.ts', 'DIP2'),
      output: out,
    };
  }
}
