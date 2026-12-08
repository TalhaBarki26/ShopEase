import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';
import { buildContainer } from '../src/container';
import { AdminAuthService, LoginAttemptLimiter, adminAuthFromEnv, hashPassword } from '../src/business/auth/AdminAuth';

const EMAIL = 'owner@example.com';
const PASSWORD = 'correct-horse-42';
const makeApp = () =>
  createApp(buildContainer(':memory:'), new AdminAuthService({ email: EMAIL, passwordHash: hashPassword(PASSWORD) }));

describe('Admin authentication service', () => {
  const auth = new AdminAuthService({ email: EMAIL, passwordHash: hashPassword(PASSWORD) }, 'secret');

  it('stores only a salted hash, never the password', () => {
    const h = hashPassword(PASSWORD);
    expect(h).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(h).not.toContain(PASSWORD);
    expect(hashPassword(PASSWORD)).not.toBe(h); // different salt each time
  });

  it('accepts only the right email and password', () => {
    expect(auth.login(EMAIL, PASSWORD)).toBeTypeOf('string');
    expect(auth.login(' Owner@Example.com ', PASSWORD)).toBeTypeOf('string'); // email is not case-sensitive
    expect(auth.login(EMAIL, 'wrong-password')).toBeNull();
    expect(auth.login('someone@else.com', PASSWORD)).toBeNull();
  });

  it('rejects forged, changed and expired tokens', () => {
    const token = auth.login(EMAIL, PASSWORD)!;
    expect(auth.isValid(token)).toBe(true);
    expect(auth.isValid(token.slice(0, -2) + 'xx')).toBe(false);
    expect(new AdminAuthService({ email: EMAIL, passwordHash: hashPassword(PASSWORD) }, 'other-secret').isValid(token)).toBe(false);
    const expired = new AdminAuthService({ email: EMAIL, passwordHash: hashPassword(PASSWORD) }, 'secret', -1000);
    expect(expired.isValid(expired.login(EMAIL, PASSWORD)!)).toBe(false);
    expect(auth.isValid(undefined)).toBe(false);
  });

  it('is locked when no admin is configured', () => {
    const none = adminAuthFromEnv({});
    expect(none.enabled).toBe(false);
    expect(none.login(EMAIL, PASSWORD)).toBeNull();
  });

  it('limits wrong attempts', () => {
    const limiter = new LoginAttemptLimiter(3, 60_000);
    for (let i = 0; i < 3; i++) limiter.recordFailure('1.2.3.4');
    expect(limiter.isBlocked('1.2.3.4')).toBe(true);
    expect(limiter.isBlocked('5.6.7.8')).toBe(false);
  });
});

describe('Admin page and admin API are protected', () => {
  it('visitors are sent to the login page and cannot change data', async () => {
    const app = makeApp();
    for (const url of ['/admin.html', '/admin', '/ADMIN.html']) {
      const page = await request(app).get(url);
      expect(page.status).toBe(302);
      expect(page.headers.location).toBe('/login.html');
    }
    expect((await request(app).post('/api/products').send({ name: 'Hack', category: 'X', price: 1, stock: 1 })).status).toBe(401);
    expect((await request(app).put('/api/products/1').send({ price: 1 })).status).toBe(401);
    expect((await request(app).delete('/api/products/1')).status).toBe(401);
    expect((await request(app).get('/api/orders')).status).toBe(401);
    expect((await request(app).get('/api/meta/notifications')).status).toBe(401);
    // the shop itself stays public
    expect((await request(app).get('/api/products')).status).toBe(200);
    expect((await request(app).get('/')).status).toBe(200);
    expect((await request(app).get('/login.html')).status).toBe(200);
  });

  it('wrong password is refused', async () => {
    const res = await request(makeApp()).post('/api/auth/login').send({ email: EMAIL, password: 'nope-nope' });
    expect(res.status).toBe(401);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('the owner can log in, open the admin page, change data and log out', async () => {
    const app = makeApp();
    const login = await request(app).post('/api/auth/login').send({ email: EMAIL, password: PASSWORD });
    expect(login.status).toBe(200);
    const cookie = login.headers['set-cookie'] as unknown as string[];
    expect(cookie[0]).toMatch(/HttpOnly/);
    expect(cookie[0]).toMatch(/SameSite=Strict/);

    const page = await request(app).get('/admin.html').set('Cookie', cookie);
    expect(page.status).toBe(200);
    expect(page.text).toContain('Product management');
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).body.admin).toBe(true);
    expect((await request(app).put('/api/products/1').set('Cookie', cookie).send({ price: 1234 })).body.price).toBe(1234);

    const logout = await request(app).post('/api/auth/logout').set('Cookie', cookie);
    expect(logout.headers['set-cookie'][0]).toMatch(/Max-Age=0/);
  });

  it('blocks an address after 5 wrong passwords', async () => {
    const app = makeApp();
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: 'guess' + i })).status).toBe(401);
    }
    const blocked = await request(app).post('/api/auth/login').send({ email: EMAIL, password: PASSWORD });
    expect(blocked.status).toBe(429);
  });

  it('without a configured admin nobody can log in', async () => {
    const app = createApp(buildContainer(':memory:'));
    expect((await request(app).post('/api/auth/login').send({ email: EMAIL, password: PASSWORD })).status).toBe(503);
    expect((await request(app).get('/admin.html')).status).toBe(302);
  });
});
