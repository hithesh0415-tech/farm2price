import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createFirestoreStore, makePriceDocId } from '../server/firestoreStore.js';

function initAdminApp() {
  if (getApps().length > 0) return getApps()[0];

  const keyFilePath = path.resolve(process.cwd(), 'serviceAccountKey.json');
  if (fs.existsSync(keyFilePath)) {
    const parsed = JSON.parse(fs.readFileSync(keyFilePath, 'utf8'));
    return initializeApp({ credential: cert(parsed) });
  }

  if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    return initializeApp({ credential: cert(parsed) });
  }

  return initializeApp();
}

async function main() {
  const dbPath = path.resolve(process.cwd(), 'data', 'farm2price.db');
  const db = new DatabaseSync(dbPath, { readOnly: true });

  const firebaseApp = initAdminApp();
  const firestore = getFirestore(firebaseApp);
  const store = createFirestoreStore(firestore);

  // Initialize catalog and admin account in Firestore
  await store.getCatalog();

  const prices = db.prepare('SELECT * FROM market_prices ORDER BY id ASC').all();
  const history = db.prepare('SELECT * FROM price_update_history ORDER BY id ASC').all();
  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY id ASC').all();

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@farm2price.com').trim().toLowerCase();

  const ops = [];
  for (const p of prices) {
    const docId = makePriceDocId(p.crop_id, p.market_id, p.price_date);
    ops.push({
      ref: firestore.collection('market_prices').doc(docId),
      data: {
        crop_id: p.crop_id,
        market_id: p.market_id,
        min_price: p.min_price,
        max_price: p.max_price,
        modal_price: p.modal_price,
        unit: p.unit,
        price_date: p.price_date,
        remarks: p.remarks || '',
        updated_by_admin_id: adminEmail,
        created_at: p.created_at,
        updated_at: p.updated_at,
      },
    });
  }

  for (const h of history) {
    const docId = `sqlite_hist_${h.id}`;
    const priceDocId = makePriceDocId(h.crop_id, h.market_id, h.price_date);
    ops.push({
      ref: firestore.collection('price_update_history').doc(docId),
      data: {
        market_price_id: priceDocId,
        crop_id: h.crop_id,
        market_id: h.market_id,
        price_date: h.price_date,
        action: h.action,
        previous_value: h.previous_value,
        new_value: h.new_value,
        admin_email: h.admin_email,
        created_at: h.created_at,
      },
    });
  }

  for (const m of messages) {
    const docId = `sqlite_msg_${m.id}`;
    ops.push({
      ref: firestore.collection('contact_messages').doc(docId),
      data: {
        name: m.name,
        email: m.email,
        subject: m.subject,
        message: m.message,
        created_at: m.created_at,
      },
    });
  }

  for (let i = 0; i < ops.length; i += 450) {
    const chunk = ops.slice(i, i + 450);
    const batch = firestore.batch();
    for (const op of chunk) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
  }

  db.close();
  console.log(
    `Migrated to Cloud Firestore: ${prices.length} market_prices, ${history.length} price_update_history, ${messages.length} contact_messages.`
  );
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
