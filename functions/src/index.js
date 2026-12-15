import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { createFirestoreStore } from '../../server/firestoreStore.js';
import { createExpressApp } from '../../server/app.js';

const adminEmailSecret = defineSecret('ADMIN_EMAIL');
const adminPasswordSecret = defineSecret('ADMIN_PASSWORD');
const sessionSecret = defineSecret('SESSION_SECRET');

if (!getApps().length) {
  initializeApp();
}

const firestore = getFirestore();
const store = createFirestoreStore(firestore);
const app = createExpressApp(store);

export const api = onRequest(
  {
    region: 'asia-south1',
    memory: '256MiB',
    timeoutSeconds: 60,
    secrets: [adminEmailSecret, adminPasswordSecret, sessionSecret],
  },
  (req, res) => {
    process.env.ADMIN_EMAIL = adminEmailSecret.value();
    process.env.ADMIN_PASSWORD = adminPasswordSecret.value();
    process.env.SESSION_SECRET = sessionSecret.value();
    return app(req, res);
  }
);
