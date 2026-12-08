import fs from 'node:fs';
import path from 'node:path';
import { buildContainer } from './container';
import { createApp } from './app';
import { adminAuthFromEnv } from './business/auth/AdminAuth';

// private settings (admin email + password hash) live in .env, which is never committed to Git
const ENV_FILE = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const PORT = Number(process.env.PORT ?? 3000);
const DB_FILE = process.env.DB_FILE ?? path.resolve(__dirname, '..', 'data', 'shopease.db');

const auth = adminAuthFromEnv();
const app = createApp(buildContainer(DB_FILE), auth);
app.listen(PORT, () => {
  console.log(`ShopEase running on http://localhost:${PORT}`);
  if (!auth.enabled) console.log('Admin login is not set up yet – run: npm run set-admin');
});
