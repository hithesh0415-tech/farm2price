import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { initDatabase } from './db.js';
import { createSqliteStore } from './sqliteStore.js';
import { createExpressApp } from './app.js';

export function createApp({ dbPath } = {}) {
  const db = initDatabase(dbPath);
  const store = createSqliteStore(db);
  const app = createExpressApp(store);

  // Serve built frontend in production if dist/ exists
  const distDir = path.resolve(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return { app, db };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isDirectRun) {
  const port = Number(process.env.PORT || 3001);
  const { app } = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`Farm2Price API server running on http://localhost:${port}`);
    const nets = os.networkInterfaces();
    for (const iface of Object.values(nets)) {
      for (const info of iface || []) {
        if (info.family === 'IPv4' && !info.internal) {
          console.log(`Mobile / LAN access: http://${info.address}:${port}`);
        }
      }
    }
  });
}
