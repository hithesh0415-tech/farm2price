import crypto from 'node:crypto';

// Firebase Hosting CDN only forwards the '__session' cookie to Cloud Functions / Cloud Run rewrites.
export const ADMIN_COOKIE_NAME = '__session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

let warnedMissingSecret = false;

function getSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (!warnedMissingSecret && process.env.NODE_ENV === 'production') {
    warnedMissingSecret = true;
    console.warn('WARNING: SESSION_SECRET is not set in production. Configure a strong random SESSION_SECRET.');
  }
  return 'farm2price-ephemeral-dev-secret-change-in-env';
}

export function isHttpsRequest(req) {
  return Boolean(req.secure || req.headers['x-forwarded-proto'] === 'https');
}

export function signSessionToken(payload) {
  const data = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (parsed.role !== 'admin' || !parsed.adminId || !parsed.email) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function requireAdmin(store) {
  return async (req, res, next) => {
    try {
      const token = req.cookies?.[ADMIN_COOKIE_NAME];
      const session = verifySessionToken(token);
      if (!session) {
        return res.status(401).json({ error: 'Admin authentication required' });
      }
      const admin = await store.getAdminByIdAndEmail(session.adminId, session.email);
      if (!admin || !admin.is_active) {
        return res.status(401).json({ error: 'Admin account not active or unauthorized' });
      }
      req.admin = {
        id: admin.id,
        email: admin.email,
        fullName: admin.full_name,
        role: 'admin',
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
