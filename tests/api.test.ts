import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { buildContainer } from '../src/container';
import { AdminAuthService, hashPassword } from '../src/business/auth/AdminAuth';

// Integration test of all three tiers: HTTP -> services -> SQLite (in memory)
const auth = new AdminAuthService({ email: 'owner@example.com', passwordHash: hashPassword('test-password-1') });
const app = createApp(buildContainer(':memory:'), auth);
const loginCookie = async () => {
  const res = await request(app).post('/api/auth/login').send({ email: 'owner@example.com', password: 'test-password-1' });
  return res.headers['set-cookie'] as unknown as string[];
};

describe('REST API (CRUD + checkout)', () => {
  it('GET /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('full product CRUD cycle', async () => {
    const list = await request(app).get('/api/products');
    expect(list.status).toBe(200);
    expect(list.body.length).toBe(8); // sample data
    const cookie = await loginCookie();

    const created = await request(app).post('/api/products').set('Cookie', cookie)
      .send({ name: 'Phone Case', category: 'Accessories', price: 999, stock: 50, description: 'Silicone', imageUrl: '📱' });
    expect(created.status).toBe(201);
    const id = created.body.id;

    const read = await request(app).get(`/api/products/${id}`);
    expect(read.body.name).toBe('Phone Case');

    const updated = await request(app).put(`/api/products/${id}`).set('Cookie', cookie).send({ price: 899 });
    expect(updated.body.price).toBe(899);

    const bad = await request(app).put(`/api/products/${id}`).set('Cookie', cookie).send({ price: -1 });
    expect(bad.status).toBe(400);

    const del = await request(app).delete(`/api/products/${id}`).set('Cookie', cookie);
    expect(del.status).toBe(204);
    expect((await request(app).get(`/api/products/${id}`)).status).toBe(404);
  });

  it('places an order with a coupon and reduces stock', async () => {
    const before = (await request(app).get('/api/products/3')).body.stock;
    const res = await request(app).post('/api/orders').send({
      customerName: 'Test User', email: 'test@example.com', phone: '0300-1234567',
      items: [{ productId: 3, quantity: 2 }], couponCode: 'SAVE10', paymentMethod: 'cod',
    });
    expect(res.status).toBe(201);
    expect(res.body.total).toBeCloseTo(1499 * 2 * 0.9);
    expect(res.body.status).toBe('PENDING_PAYMENT');
    expect((await request(app).get('/api/products/3')).body.stock).toBe(before - 2);
  });

  it('rejects an invalid coupon', async () => {
    const res = await request(app).post('/api/orders/quote').send({ items: [{ productId: 1, quantity: 1 }], couponCode: 'NOPE' });
    expect(res.status).toBe(400);
  });

  it('GET /api/solid returns the 5 principles', async () => {
    const res = await request(app).get('/api/solid');
    expect(res.body).toHaveLength(5);
  });
});
