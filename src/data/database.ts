import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

// ---------------------------------------------------------------
// DATA TIER – opens the SQLite database, creates the tables and
// inserts sample products the first time the app starts.
// ---------------------------------------------------------------

const SAMPLE_PRODUCTS = [
  ['Wireless Headphones', 'Over-ear Bluetooth headphones with 30 h battery.', 'Electronics', 7499, 25, '🎧'],
  ['Smart Watch', 'Fitness tracking, heart-rate and notifications.', 'Electronics', 11999, 15, '⌚'],
  ['Cotton T-Shirt', '100% cotton, regular fit, available in many colours.', 'Clothing', 1499, 80, '👕'],
  ['Denim Jeans', 'Slim-fit stretchable denim jeans.', 'Clothing', 3299, 40, '👖'],
  ['Running Shoes', 'Lightweight shoes with breathable mesh.', 'Footwear', 5999, 30, '👟'],
  ['Backpack', 'Water-resistant 25 L laptop backpack.', 'Accessories', 2899, 35, '🎒'],
  ['Coffee Mug', 'Ceramic 350 ml mug, dishwasher safe.', 'Home', 799, 100, '☕'],
  ['Desk Lamp', 'LED desk lamp with 3 brightness levels.', 'Home', 2499, 20, '💡'],
] as const;

export function openDatabase(file: string): DatabaseSync {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT    NOT NULL,
      description TEXT    NOT NULL DEFAULT '',
      category    TEXT    NOT NULL DEFAULT 'General',
      price       REAL    NOT NULL,
      stock       INTEGER NOT NULL DEFAULT 0,
      image_url   TEXT    NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS orders (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name     TEXT NOT NULL,
      email             TEXT NOT NULL,
      phone             TEXT NOT NULL,
      lines_json        TEXT NOT NULL,
      subtotal          REAL NOT NULL,
      discount          REAL NOT NULL,
      discount_name     TEXT NOT NULL,
      total             REAL NOT NULL,
      payment_method    TEXT NOT NULL,
      payment_reference TEXT NOT NULL,
      status            TEXT NOT NULL,
      created_at        TEXT NOT NULL
    );
  `);

  const row = db.prepare('SELECT COUNT(*) AS n FROM products').get() as { n: number };
  if (row.n === 0) {
    const insert = db.prepare(
      'INSERT INTO products (name, description, category, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?)',
    );
    for (const p of SAMPLE_PRODUCTS) insert.run(...p);
  }
  return db;
}
