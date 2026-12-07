import path from 'node:path';
import { buildContainer } from './container';
import { createApp } from './app';

const PORT = Number(process.env.PORT ?? 3000);
const DB_FILE = process.env.DB_FILE ?? path.resolve(__dirname, '..', 'data', 'shopease.db');

const app = createApp(buildContainer(DB_FILE));
app.listen(PORT, () => {
  console.log(`ShopEase running on http://localhost:${PORT}`);
});
