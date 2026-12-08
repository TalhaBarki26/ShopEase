import { NextFunction, Request, RequestHandler, Response, Router } from 'express';
import { Container } from '../container';
import { ShopError } from '../domain/models';
import { SolidDemoService } from '../business/solid/SolidDemoService';

// ---------------------------------------------------------------
// API LAYER (part of the application tier) – only translates HTTP
// requests into service calls and service results into JSON.
// No business rules and no SQL here (SRP).
// ---------------------------------------------------------------

const toId = (raw: string | string[]): number => {
  const id = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(id) || id < 1) throw new ShopError('Invalid id');
  return id;
};

export function productRoutes(c: Container, adminOnly: RequestHandler): Router {
  const r = Router();
  r.get('/', (req, res) => {
    res.json(c.catalog.list(req.query.search as string | undefined, req.query.category as string | undefined));
  });
  r.get('/categories', (_req, res) => { res.json(c.catalog.categories()); });
  r.get('/:id', (req, res) => { res.json(c.catalog.get(toId(req.params.id))); });
  r.post('/', adminOnly, (req, res) => { res.status(201).json(c.productAdmin.create(req.body)); });
  r.put('/:id', adminOnly, (req, res) => { res.json(c.productAdmin.update(toId(req.params.id), req.body)); });
  r.delete('/:id', adminOnly, (req, res) => {
    c.productAdmin.remove(toId(req.params.id));
    res.status(204).end();
  });
  return r;
}

export function orderRoutes(c: Container, adminOnly: RequestHandler): Router {
  const r = Router();
  r.get('/', adminOnly, (_req, res) => { res.json(c.orders.listOrders()); });
  r.post('/', (req, res) => { res.status(201).json(c.orders.placeOrder(req.body)); });
  r.post('/quote', (req, res) => {
    // price preview for the cart page (no payment, no saving)
    const items = (req.body.items ?? []) as { productId: number; quantity: number }[];
    const lines = items.map((i) => {
      const p = c.catalog.get(Number(i.productId));
      return { productId: p.id, name: p.name, unitPrice: p.price, quantity: Number(i.quantity) };
    });
    res.json(c.pricing.calculate(lines, req.body.couponCode || undefined));
  });
  return r;
}

export function metaRoutes(c: Container, adminOnly: RequestHandler): Router {
  const r = Router();
  r.get('/payment-methods', (_req, res) => { res.json(c.payments.list()); });
  r.get('/coupons', (_req, res) => { res.json(c.pricing.availableCoupons()); });
  r.get('/notifications', adminOnly, (_req, res) => {
    res.json({ email: c.notifications.email.sent, sms: c.notifications.sms.sent });
  });
  return r;
}

export function solidRoutes(): Router {
  const r = Router();
  const demo = new SolidDemoService();
  r.get('/', (_req, res) => { res.json(demo.runAll()); });
  return r;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ShopError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
}
