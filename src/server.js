import { createApp } from './app.js';
import { openDb } from './db.js';

const port = Number(process.env.PORT ?? 3000);
const db = openDb(process.env.DATA_DIR ?? './data');

const options = { adminPassword: process.env.ADMIN_PASSWORD, adminAuth: process.env.ADMIN_AUTH };
if (!options.adminPassword && options.adminAuth !== 'proxy') {
  console.log('Admin is locked: set ADMIN_PASSWORD, or ADMIN_AUTH=proxy if your reverse proxy handles the login.');
}

createApp(db, options).listen(port, () => console.log(`BrandCabinet on port ${port}`));
