import { NewOrder, NewProduct, Order, Product, ShopError } from '../domain/models';
import { IOrderRepository, IProductReader, IProductWriter, IStockUpdater } from './interfaces';

/**
 * A second implementation of the same data interfaces that keeps
 * everything in memory. Used by unit tests and by the live DIP demo
 * to prove that the business tier does not care where data lives.
 */
export class InMemoryProductRepository implements IProductReader, IProductWriter, IStockUpdater {
  private items: Product[] = [];
  private nextId = 1;

  constructor(seed: NewProduct[] = []) {
    seed.forEach((p) => this.create(p));
  }

  findAll(): Product[] {
    return this.items.map((p) => ({ ...p }));
  }
  findById(id: number): Product | undefined {
    const p = this.items.find((x) => x.id === id);
    return p ? { ...p } : undefined;
  }
  create(p: NewProduct): Product {
    const product = { ...p, id: this.nextId++ };
    this.items.push(product);
    return { ...product };
  }
  update(id: number, changes: Partial<NewProduct>): Product | undefined {
    const i = this.items.findIndex((x) => x.id === id);
    if (i < 0) return undefined;
    this.items[i] = { ...this.items[i], ...changes };
    return { ...this.items[i] };
  }
  delete(id: number): boolean {
    const before = this.items.length;
    this.items = this.items.filter((x) => x.id !== id);
    return this.items.length < before;
  }
  decreaseStock(productId: number, quantity: number): void {
    const p = this.items.find((x) => x.id === productId);
    if (!p || p.stock < quantity) throw new ShopError(`Not enough stock for product ${productId}`);
    p.stock -= quantity;
  }
}

export class InMemoryOrderRepository implements IOrderRepository {
  private orders: Order[] = [];
  save(o: NewOrder): Order {
    const order = { ...o, id: this.orders.length + 1 };
    this.orders.push(order);
    return order;
  }
  findAll(): Order[] {
    return [...this.orders].reverse();
  }
}
