import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { CATEGORIES, CROPS, DISTRICTS, MARKETS } from './seedData.js';
import { hashPassword, verifyPassword } from './cryptoUtils.js';

export { hashPassword, verifyPassword };

export function initDatabase(dbPath = path.resolve(process.cwd(), 'data', 'farm2price.db')) {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS crop_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS crops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL,
      default_unit TEXT NOT NULL CHECK (default_unit IN ('₹/Kg', '₹/Quintal')),
      FOREIGN KEY (category_id) REFERENCES crop_categories(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS districts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS markets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      district_id INTEGER NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      name_en TEXT NOT NULL,
      name_kn TEXT NOT NULL,
      FOREIGN KEY (district_id) REFERENCES districts(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS admin_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT 'Farm2Price Administrator',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS market_prices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      crop_id INTEGER NOT NULL,
      market_id INTEGER NOT NULL,
      min_price REAL NOT NULL CHECK (min_price > 0),
      max_price REAL NOT NULL CHECK (max_price >= min_price),
      modal_price REAL NOT NULL CHECK (modal_price >= min_price AND modal_price <= max_price),
      unit TEXT NOT NULL CHECK (unit IN ('₹/Kg', '₹/Quintal')),
      price_date TEXT NOT NULL,
      remarks TEXT DEFAULT '',
      updated_by_admin_id INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE (crop_id, market_id, price_date),
      FOREIGN KEY (crop_id) REFERENCES crops(id) ON DELETE RESTRICT,
      FOREIGN KEY (market_id) REFERENCES markets(id) ON DELETE RESTRICT,
      FOREIGN KEY (updated_by_admin_id) REFERENCES admin_accounts(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS price_update_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      market_price_id INTEGER,
      crop_id INTEGER NOT NULL,
      market_id INTEGER NOT NULL,
      price_date TEXT NOT NULL,
      action TEXT NOT NULL CHECK (action IN ('CREATE', 'UPDATE', 'DELETE', 'CSV_IMPORT')),
      previous_value TEXT,
      new_value TEXT,
      admin_email TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (crop_id) REFERENCES crops(id) ON DELETE RESTRICT,
      FOREIGN KEY (market_id) REFERENCES markets(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  // Seed canonical reference tables idempotently (NEVER insert demo prices!)
  const upsertCategory = db.prepare(`
    INSERT INTO crop_categories (slug, name_en, name_kn, image_url, sort_order)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name_en = excluded.name_en,
      name_kn = excluded.name_kn,
      image_url = excluded.image_url,
      sort_order = excluded.sort_order
  `);

  for (const cat of CATEGORIES) {
    upsertCategory.run(cat.slug, cat.name_en, cat.name_kn, cat.image_url, cat.sort_order);
  }

  const getCatId = db.prepare('SELECT id FROM crop_categories WHERE slug = ?');
  const upsertCrop = db.prepare(`
    INSERT INTO crops (category_id, slug, name_en, name_kn, default_unit)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      category_id = excluded.category_id,
      name_en = excluded.name_en,
      name_kn = excluded.name_kn,
      default_unit = excluded.default_unit
  `);

  for (const crop of CROPS) {
    const cat = getCatId.get(crop.category_slug);
    if (cat) {
      upsertCrop.run(cat.id, crop.slug, crop.name_en, crop.name_kn, crop.default_unit);
    }
  }

  const upsertDistrict = db.prepare(`
    INSERT INTO districts (slug, name_en, name_kn)
    VALUES (?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name_en = excluded.name_en,
      name_kn = excluded.name_kn
  `);

  for (const dist of DISTRICTS) {
    upsertDistrict.run(dist.slug, dist.name_en, dist.name_kn);
  }

  const getDistId = db.prepare('SELECT id FROM districts WHERE slug = ?');
  const upsertMarket = db.prepare(`
    INSERT INTO markets (district_id, slug, name_en, name_kn)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      district_id = excluded.district_id,
      name_en = excluded.name_en,
      name_kn = excluded.name_kn
  `);

  for (const mkt of MARKETS) {
    const dist = getDistId.get(mkt.district_slug);
    if (dist) {
      upsertMarket.run(dist.id, mkt.slug, mkt.name_en, mkt.name_kn);
    }
  }

  // Seed/sync admin account securely from environment variables (never hardcoded in frontend)
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || '';
  if (adminEmail && adminPassword) {
    const passwordHash = hashPassword(adminPassword);
    const existingAdmin = db.prepare('SELECT id FROM admin_accounts WHERE email = ?').get(adminEmail);
    if (!existingAdmin) {
      db.prepare('UPDATE admin_accounts SET is_active = 0 WHERE email != ?').run(adminEmail);
      db.prepare(`
        INSERT INTO admin_accounts (email, password_hash, full_name, is_active, created_at)
        VALUES (?, ?, ?, 1, ?)
      `).run(adminEmail, passwordHash, 'Farm2Price Administrator', new Date().toISOString());
    } else {
      db.prepare('UPDATE admin_accounts SET is_active = 0 WHERE email != ?').run(adminEmail);
      db.prepare('UPDATE admin_accounts SET password_hash = ?, is_active = 1 WHERE id = ?').run(
        passwordHash,
        existingAdmin.id
      );
    }
  }

  return db;
}
