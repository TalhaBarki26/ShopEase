import express from 'express';
import path from 'node:path';
import { Container } from './container';
import { errorHandler, metaRoutes, orderRoutes, productRoutes, solidRoutes } from './api/routes';

/**
 * Builds the Express application.
 *   Presentation tier : static HTML/CSS/JS in /public (runs in the browser)
 *   Application tier  : this Express app + business services
 *   Data tier         : SQLite database used through repositories
 */
export function createApp(container: Container) {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => { res.json({ status: 'ok', time: new Date().toISOString() }); });
  app.use('/api/products', productRoutes(container));
  app.use('/api/orders', orderRoutes(container));
  app.use('/api/meta', metaRoutes(container));
  app.use('/api/solid', solidRoutes());

  app.use(express.static(path.resolve(__dirname, '..', 'public')));
  app.use(errorHandler);
  return app;
}
