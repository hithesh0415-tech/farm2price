import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { createExpressApp } from '../server/app.js';
import { createFirestoreStore } from '../server/firestoreStore.js';

function getFirebaseApp() {
  if (getApps().length > 0) return getApps()[0];

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (rawJson) {
    const parsed = JSON.parse(rawJson);
    return initializeApp({ credential: cert(parsed) });
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (projectId && clientEmail && privateKey) {
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
    });
  }

  throw new Error('Missing Firebase Admin credentials (FIREBASE_SERVICE_ACCOUNT_JSON).');
}

let cachedApp = null;

export default function handler(req, res) {
  if (!cachedApp) {
    const firebaseApp = getFirebaseApp();
    const firestore = getFirestore(firebaseApp);
    const store = createFirestoreStore(firestore);
    cachedApp = createExpressApp(store);
  }
  return cachedApp(req, res);
}
