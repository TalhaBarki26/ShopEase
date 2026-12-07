import { DatabaseSync } from 'node:sqlite';
import { NewOrder, Order } from '../domain/models';
import { IOrderRepository } from './interfaces';

interface OrderRow {
  id: number;
  customer_name: string;
  email: string;
  phone: string;
  lines_json: string;
  subtotal: number;
  discount: number;
  discount_name: string;
  total: number;
  payment_method: string;
  payment_reference: string;
  status: Order['status'];
  created_at: string;
}

/** DATA TIER – stores orders in SQLite. */
export class SqliteOrderRepository implements IOrderRepository {
  constructor(private readonly db: DatabaseSync) {}

  save(o: NewOrder): Order {
    const result = this.db
      .prepare(
        `INSERT INTO orders (customer_name, email, phone, lines_json, subtotal, discount, discount_name,
                             total, payment_method, payment_reference, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        o.customerName, o.email, o.phone, JSON.stringify(o.lines), o.subtotal, o.discount, o.discountName,
        o.total, o.paymentMethod, o.paymentReference, o.status, o.createdAt,
      );
    return { ...o, id: Number(result.lastInsertRowid) };
  }

  findAll(): Order[] {
    const rows = this.db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as unknown as OrderRow[];
    return rows.map((r) => ({
      id: r.id,
      customerName: r.customer_name,
      email: r.email,
      phone: r.phone,
      lines: JSON.parse(r.lines_json),
      subtotal: r.subtotal,
      discount: r.discount,
      discountName: r.discount_name,
      total: r.total,
      paymentMethod: r.payment_method,
      paymentReference: r.payment_reference,
      status: r.status,
      createdAt: r.created_at,
    }));
  }
}
