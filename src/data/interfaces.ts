import { NewOrder, NewProduct, Order, Product } from '../domain/models';

// =================================================================
// I — INTERFACE SEGREGATION PRINCIPLE
// "Clients should not be forced to depend on methods they do not use."
//
// Instead of one big IProductRepository with read + write + stock
// methods, the data tier exposes three small role interfaces.
//   * CatalogService (shop front)  -> only IProductReader
//   * ProductAdminService (CRUD)   -> IProductReader + IProductWriter
//   * OrderService (checkout)      -> IProductReader + IStockUpdater
// A read-only client can never call delete() by mistake, and a
// read-only data source (e.g. a supplier feed) only has to implement
// the small IProductReader interface.
// =================================================================
// @solid:ISP:start
export interface IProductReader {
  findAll(): Product[];
  findById(id: number): Product | undefined;
}

export interface IProductWriter {
  create(product: NewProduct): Product;
  update(id: number, changes: Partial<NewProduct>): Product | undefined;
  delete(id: number): boolean;
}

export interface IStockUpdater {
  decreaseStock(productId: number, quantity: number): void;
}

export interface IOrderRepository {
  save(order: NewOrder): Order;
  findAll(): Order[];
}
// @solid:ISP:end
