import express from 'express';
import path from 'node:path';
import { Container } from './container';
import { errorHandler, metaRoutes, orderRoutes, productRoutes, solidRoutes } from './api/routes';
import { authRoutes, requireAdminApi, requireAdminPage } from './api/auth';
import { AdminAuthService, IAuthenticator } from './business/auth/AdminAuth';

/**
 * Builds the Express application.
 *   Presentation tier : static HTML/CSS/JS in /public (runs in the browser)
 *   Application tier  : this Express app + business services
 *   Data tier         : SQLite database used through repositories
 *
 * `auth` decides who is the admin. Without one, nobody can log in
 * (safe default), so the admin page and admin APIs stay locked.
 */
export function createApp(container: Container, auth: IAuthenticator = new AdminAuthService(null)) {
  const app = express();
  app.set('trust proxy', 'loopback'); // real visitor IP behind nginx (used to limit login attempts)
  app.use(express.json());

  const adminOnly = requireAdminApi(auth);

  app.get('/health', (_req, res) => { res.json({ status: 'ok', time: new Date().toISOString() }); });
  app.use('/api/auth', authRoutes(auth));
  app.use('/api/products', productRoutes(container, adminOnly));
  app.use('/api/orders', orderRoutes(container, adminOnly));
  app.use('/api/meta', metaRoutes(container, adminOnly));
  app.use('/api/solid', solidRoutes());

  // the admin page itself is only sent to the logged-in admin
  const publicDir = path.resolve(__dirname, '..', 'public');
  app.get(/^\/admin(\.html)?$/i, requireAdminPage(auth), (_req, res) => {
    res.sendFile(path.join(publicDir, 'admin.html'));
  });

  app.use(express.static(publicDir));
  app.use(errorHandler);
  return app;
}
