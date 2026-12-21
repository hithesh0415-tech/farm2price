import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { verifyPassword } from './cryptoUtils.js';
import {
  ADMIN_COOKIE_NAME,
  isHttpsRequest,
  requireAdmin,
  signSessionToken,
  verifySessionToken,
} from './auth.js';

export function createExpressApp(store) {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin:
        allowedOrigins.length > 0
          ? (origin, callback) => {
              if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
              }
              return callback(new Error('Origin not allowed by CORS'));
            }
          : true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'farm2price-api', timestamp: new Date().toISOString() });
  });

  // Public Catalog
  app.get('/api/catalog', async (_req, res, next) => {
    try {
      const catalog = await store.getCatalog();
      res.json(catalog);
    } catch (err) {
      next(err);
    }
  });

  // Public Market Prices query
  app.get('/api/prices', async (req, res, next) => {
    try {
      const result = await store.listPrices(req.query);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Public Price Comparison across the 5 selected Karnataka markets
  app.get('/api/prices/compare', async (req, res, next) => {
    try {
      const { crop = '', date = '' } = req.query;
      if (!crop) {
        return res.status(400).json({ error: 'Crop parameter is required' });
      }
      const result = await store.comparePrices({ crop: String(crop), date: String(date) });
      if (!result) {
        return res.status(404).json({ error: 'Crop not found in predefined catalog' });
      }
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // Public Contact Form
  app.post('/api/contact', async (req, res, next) => {
    try {
      const { name = '', email = '', subject = '', message = '' } = req.body || {};
      const trimmedName = String(name).trim();
      const trimmedEmail = String(email).trim();
      const trimmedSubject = String(subject).trim() || 'General Inquiry';
      const trimmedMessage = String(message).trim();

      if (!trimmedName || !trimmedEmail || !trimmedMessage) {
        return res.status(400).json({ error: 'Name, email, and message are required.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      if (trimmedName.length > 120 || trimmedEmail.length > 160 || trimmedSubject.length > 200 || trimmedMessage.length > 2000) {
        return res.status(400).json({ error: 'One or more fields exceed the maximum allowed length.' });
      }

      const saved = await store.createContactMessage({
        name: trimmedName,
        email: trimmedEmail,
        subject: trimmedSubject,
        message: trimmedMessage,
      });
      res.status(201).json({ ok: true, id: saved.id, createdAt: saved.createdAt });
    } catch (err) {
      next(err);
    }
  });

  // Simple Normal User Login (Accepts any username/email & password; NO admin privileges)
  app.post('/api/auth/user/login', (req, res) => {
    const { identifier = '', password = '' } = req.body || {};
    const cleanId = String(identifier).trim();
    if (!cleanId || !String(password)) {
      return res.status(400).json({ error: 'Please enter both username/email and password.' });
    }
    res.json({
      authenticated: true,
      user: {
        displayName: cleanId,
        role: 'user',
        loggedInAt: new Date().toISOString(),
      },
    });
  });

  // Secure Admin Authentication
  app.post('/api/auth/admin/login', async (req, res, next) => {
    try {
      const { email = '', password = '' } = req.body || {};
      const cleanEmail = String(email).trim().toLowerCase();
      const cleanPassword = String(password);

      if (!cleanEmail || !cleanPassword) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const admin = await store.getAdminByEmail(cleanEmail);
      if (!admin || !admin.is_active || !verifyPassword(cleanPassword, admin.password_hash)) {
        return res.status(401).json({ error: 'Invalid administrator credentials.' });
      }

      const token = signSessionToken({
        adminId: admin.id,
        email: admin.email,
        role: 'admin',
      });

      const secure = isHttpsRequest(req);
      const requestedSameSite = String(process.env.COOKIE_SAMESITE || 'lax').trim().toLowerCase();
      const sameSite = requestedSameSite === 'none' && secure ? 'none' : 'lax';

      res.cookie(ADMIN_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite,
        secure,
        maxAge: 12 * 60 * 60 * 1000,
        path: '/',
      });

      res.json({
        authenticated: true,
        admin: {
          id: admin.id,
          email: admin.email,
          fullName: admin.full_name,
          role: 'admin',
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/admin/me', async (req, res, next) => {
    try {
      const token = req.cookies?.[ADMIN_COOKIE_NAME];
      const session = verifySessionToken(token);
      if (!session) {
        return res.status(401).json({ authenticated: false });
      }
      const admin = await store.getAdminByIdAndEmail(session.adminId, session.email);
      if (!admin || !admin.is_active) {
        return res.status(401).json({ authenticated: false });
      }
      res.json({
        authenticated: true,
        admin: {
          id: admin.id,
          email: admin.email,
          fullName: admin.full_name,
          role: 'admin',
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/admin/logout', (req, res) => {
    const secure = isHttpsRequest(req);
    const requestedSameSite = String(process.env.COOKIE_SAMESITE || 'lax').trim().toLowerCase();
    const sameSite = requestedSameSite === 'none' && secure ? 'none' : 'lax';
    res.clearCookie(ADMIN_COOKIE_NAME, { path: '/', sameSite, secure });
    res.json({ ok: true });
  });

  // Downloadable CSV Template
  app.get('/api/admin/template.csv', requireAdmin(store), (_req, res) => {
    const csvHeader = '\uFEFFcategory,crop,district,market,min_price,max_price,modal_price,unit,price_date,remarks\n';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="farm2price_upload_template.csv"');
    res.send(csvHeader);
  });

  // Protected Admin Routes
  const adminRouter = express.Router();
  adminRouter.use(requireAdmin(store));

  adminRouter.get('/stats', async (_req, res, next) => {
    try {
      const stats = await store.getStats();
      res.json(stats);
    } catch (err) {
      next(err);
    }
  });

  adminRouter.post('/prices', async (req, res, next) => {
    try {
      const result = await store.createOrOverwritePrice(req.body || {}, req.admin);
      res.status(result.status).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  adminRouter.put('/prices/:id', async (req, res, next) => {
    try {
      const result = await store.updatePriceById(req.params.id, req.body || {}, req.admin);
      res.status(result.status).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  adminRouter.delete('/prices/:id', async (req, res, next) => {
    try {
      const result = await store.deletePriceById(req.params.id, req.admin);
      res.status(result.status).json(result.body);
    } catch (err) {
      next(err);
    }
  });

  adminRouter.post('/prices/bulk-preview', async (req, res, next) => {
    try {
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      if (rows.length === 0) {
        return res.status(400).json({ error: 'No rows found in uploaded file.' });
      }
      const preview = await store.bulkPreview(rows);
      res.json(preview);
    } catch (err) {
      next(err);
    }
  });

  adminRouter.post('/prices/bulk-import', async (req, res, next) => {
    try {
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const duplicateMode = req.body?.duplicateMode === 'overwrite' ? 'overwrite' : 'skip';
      if (rows.length === 0) {
        return res.status(400).json({ error: 'No rows provided for import.' });
      }
      const result = await store.bulkImport(rows, duplicateMode, req.admin);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  adminRouter.get('/history', async (_req, res, next) => {
    try {
      const history = await store.getHistory();
      res.json({ history });
    } catch (err) {
      next(err);
    }
  });

  adminRouter.get('/messages', async (_req, res, next) => {
    try {
      const messages = await store.getContactMessages();
      res.json({ messages });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/admin', adminRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use((err, _req, res, _next) => {
    console.error('API Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
