import { DatabaseSync } from 'node:sqlite';
import { NewProduct, Product, ShopError } from '../domain/models';
import { IProductReader, IProductWriter, IStockUpdater } from './interfaces';

interface ProductRow {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  image_url: string;
}

const toProduct = (r: ProductRow): Product => ({
  id: r.id,
  name: r.name,
  description: r.description,
  category: r.category,
  price: r.price,
  stock: r.stock,
  imageUrl: r.image_url,
});

/**
 * DATA TIER – the only class that knows SQL for products.
 * It implements the three small role interfaces (ISP).
 */
export class SqliteProductRepository implements IProductReader, IProductWriter, IStockUpdater {
  constructor(private readonly db: DatabaseSync) {}

  findAll(): Product[] {
    const rows = this.db.prepare('SELECT * FROM products ORDER BY id').all() as unknown as ProductRow[];
    return rows.map(toProduct);
  }

  findById(id: number): Product | undefined {
    const row = this.db.prepare('SELECT * FROM products WHERE id = ?').get(id) as unknown as ProductRow | undefined;
    return row ? toProduct(row) : undefined;
  }

  create(p: NewProduct): Product {
    const result = this.db
      .prepare('INSERT INTO products (name, description, category, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?)')
      .run(p.name, p.description, p.category, p.price, p.stock, p.imageUrl);
    return this.findById(Number(result.lastInsertRowid))!;
  }

  update(id: number, changes: Partial<NewProduct>): Product | undefined {
    const current = this.findById(id);
    if (!current) return undefined;
    const next = { ...current, ...changes };
    this.db
      .prepare('UPDATE products SET name=?, description=?, category=?, price=?, stock=?, image_url=? WHERE id=?')
      .run(next.name, next.description, next.category, next.price, next.stock, next.imageUrl, id);
    return this.findById(id);
  }

  delete(id: number): boolean {
    return Number(this.db.prepare('DELETE FROM products WHERE id = ?').run(id).changes) > 0;
  }

  decreaseStock(productId: number, quantity: number): void {
    const result = this.db
      .prepare('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?')
      .run(quantity, productId, quantity);
    if (Number(result.changes) === 0) throw new ShopError(`Not enough stock for product ${productId}`);
  }
}
