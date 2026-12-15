import crypto from 'node:crypto'

/**
 * In-memory / LocalStorage-first persistence layer (MySQL-free for standalone Vercel & GitHub deployment).
 */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password, storedHash) {
  const [salt, key] = String(storedHash || '').split(':')
  if (!salt || !key) return false
  const derived = crypto.scryptSync(String(password), salt, 64)
  const keyBuf = Buffer.from(key, 'hex')
  if (derived.length !== keyBuf.length) return false
  return crypto.timingSafeEqual(derived, keyBuf)
}

export async function initDatabase() {
  return null
}

export function getPool() {
  return null
}

export async function getDatabaseHealth() {
  return {
    connected: false,
    mode: 'local-storage',
    database: 'browser-local-storage',
  }
}
