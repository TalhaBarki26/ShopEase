import { NewProduct, Product, ShopError } from '../../domain/models';
import { IProductReader, IProductWriter } from '../../data/interfaces';
import { ProductValidator } from './ProductValidator';

/**
 * BUSINESS TIER – read-only catalogue used by the shop front.
 * ISP: it depends ONLY on IProductReader, so it cannot modify data.
 */
export class CatalogService {
  constructor(private readonly reader: IProductReader) {}

  list(search?: string, category?: string): Product[] {
    const q = (search ?? '').trim().toLowerCase();
    return this.reader
      .findAll()
      .filter((p) => !category || p.category === category)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
  }

  get(id: number): Product {
    const p = this.reader.findById(id);
    if (!p) throw new ShopError(`Product ${id} not found`, 404);
    return p;
  }

  categories(): string[] {
    return [...new Set(this.reader.findAll().map((p) => p.category))].sort();
  }
}

// @solid:SRP2:start
/**
 * BUSINESS TIER – CRUD rules for the admin panel.
 * SRP: it only coordinates; validation is delegated to ProductValidator
 * and storage to the repository it receives.
 */
export class ProductAdminService {
  constructor(
    private readonly reader: IProductReader,
    private readonly writer: IProductWriter,
    private readonly validator: ProductValidator,
  ) {}

  create(data: NewProduct): Product {
    this.validator.assertValid(data);
    return this.writer.create({
      name: data.name.trim(),
      description: (data.description ?? '').trim(),
      category: (data.category ?? 'General').trim() || 'General',
      price: data.price,
      stock: data.stock,
      imageUrl: data.imageUrl || '📦',
    });
  }

  update(id: number, changes: Partial<NewProduct>): Product {
    this.validator.assertValid(changes, true);
    const updated = this.writer.update(id, changes);
    if (!updated) throw new ShopError(`Product ${id} not found`, 404);
    return updated;
  }

  remove(id: number): void {
    if (!this.reader.findById(id)) throw new ShopError(`Product ${id} not found`, 404);
    this.writer.delete(id);
  }
}
// @solid:SRP2:end
