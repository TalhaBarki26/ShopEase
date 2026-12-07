// ---------------------------------------------------------------
// Domain models shared by all three tiers.
// They are plain data shapes – no behaviour, no database code.
// ---------------------------------------------------------------

export interface Product {
  id: number;
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  imageUrl: string;
}

export type NewProduct = Omit<Product, 'id'>;

/** One line of a shopping cart sent by the browser. */
export interface CartLine {
  productId: number;
  quantity: number;
}

/** A cart line after the price has been looked up. */
export interface PricedLine {
  productId: number;
  name: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: number;
  customerName: string;
  email: string;
  phone: string;
  lines: PricedLine[];
  subtotal: number;
  discount: number;
  discountName: string;
  total: number;
  paymentMethod: string;
  paymentReference: string;
  status: 'PAID' | 'PENDING_PAYMENT';
  createdAt: string;
}

export type NewOrder = Omit<Order, 'id'>;

/** Error type the API layer turns into HTTP 400 / 404 responses. */
export class ShopError extends Error {
  constructor(message: string, public readonly status: number = 400) {
    super(message);
    this.name = 'ShopError';
  }
}
