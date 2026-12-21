import crypto from 'node:crypto';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex || originalHex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(originalHex)) {
    return false;
  }
  const candidateBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (candidateBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(candidateBuf, originalBuf);
}
