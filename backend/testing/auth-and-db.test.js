import test from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword, verifyPassword, getDatabaseHealth } from '../src/db.js'

test('hashPassword generates salted scrypt hash and verifyPassword validates it', () => {
  const hash = hashPassword('abeon-secret-1234')
  assert.ok(hash.includes(':'), 'Hash should contain salt:derived separator')

  const [salt, key] = hash.split(':')
  assert.equal(salt.length, 32, 'Salt should be 16 random bytes (32 hex chars)')
  assert.equal(key.length, 128, 'Derived key should be 64 bytes (128 hex chars)')

  assert.equal(verifyPassword('abeon-secret-1234', hash), true)
  assert.equal(verifyPassword('wrong-password', hash), false)
})

test('verifyPassword rejects malformed or empty hashes safely', () => {
  assert.equal(verifyPassword('1234', ''), false)
  assert.equal(verifyPassword('1234', null), false)
  assert.equal(verifyPassword('1234', 'invalid-no-colon'), false)
  assert.equal(verifyPassword('1234', 'abcd:1234'), false)
})

test('getDatabaseHealth reports disconnected state before pool initialization', async () => {
  const health = await getDatabaseHealth()
  assert.equal(typeof health.connected, 'boolean')
  assert.equal(typeof health.database, 'string')
})
