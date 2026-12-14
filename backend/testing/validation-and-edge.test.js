process.env.NODE_ENV = 'test'

import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'

const { default: app } = await import('../src/server.js')

let server
let baseUrl

test.before(async () => {
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  baseUrl = `http://127.0.0.1:${port}`
})

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('CORS preflight OPTIONS responds 200 with allowed headers and methods', async () => {
  const res = await fetch(`${baseUrl}/api/health`, {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:5173' },
  })
  assert.equal(res.status, 200)
  assert.ok(res.headers.get('access-control-allow-methods')?.includes('POST'))
  assert.ok(res.headers.get('access-control-allow-headers')?.includes('Authorization'))
})

test('POST /api/auth/refresh rejects missing or tampered refresh tokens', async () => {
  const missingRes = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  })
  assert.ok([400, 401].includes(missingRes.status))

  const invalidRes = await fetch(`${baseUrl}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: 'not.a.valid.jwt' }),
  })
  assert.equal(invalidRes.status, 401)
})

test('POST /api/auth/google validates required email payload', async () => {
  const res = await fetch(`${baseUrl}/api/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test User' }),
  })
  assert.ok([400, 503].includes(res.status))
})

test('GET /api/weather validates coordinate boundaries and non-numeric inputs', async () => {
  const nanRes = await fetch(`${baseUrl}/api/weather?lat=abc&lon=77`)
  assert.equal(nanRes.status, 400)

  const outOfRangeRes = await fetch(`${baseUrl}/api/weather?lat=-95&lon=185`)
  assert.equal(outOfRangeRes.status, 400)

  const missingRes = await fetch(`${baseUrl}/api/weather`)
  assert.equal(missingRes.status, 200)
  const fallbackBody = await missingRes.json()
  assert.equal(fallbackBody.source, 'mock')
})

test('GET /api/images/search rejects empty query and returns shimla results', async () => {
  const emptyRes = await fetch(`${baseUrl}/api/images/search?q=   `)
  assert.equal(emptyRes.status, 400)

  const shimlaRes = await fetch(`${baseUrl}/api/images/search?q=shimla`)
  assert.equal(shimlaRes.status, 200)
  const data = await shimlaRes.json()
  assert.ok(Array.isArray(data.results))
  assert.ok(data.results.length > 0)
})

test('DB-backed routes return 503 cleanly when database is not initialized in unit test mode', async () => {
  const endpoints = [
    { method: 'GET', path: '/api/trips' },
    { method: 'PUT', path: '/api/trips/test-trip-1', body: { title: 'Test' } },
    { method: 'GET', path: '/api/community/posts' },
    { method: 'POST', path: '/api/community/posts', body: { title: 'Post' } },
    { method: 'GET', path: '/api/bookings' },
    { method: 'POST', path: '/api/bookings', body: { serviceId: 'svc-1' } },
    { method: 'GET', path: '/api/chats/thread-1' },
  ]

  for (const ep of endpoints) {
    const res = await fetch(`${baseUrl}${ep.path}`, {
      method: ep.method,
      headers: { 'Content-Type': 'application/json' },
      body: ep.body ? JSON.stringify(ep.body) : undefined,
    })
    assert.ok([400, 503].includes(res.status), `${ep.method} ${ep.path} returned ${res.status}`)
  }
})

test('Malformed JSON body returns 400 JSON error instead of HTML', async () => {
  const res = await fetch(`${baseUrl}/api/auth/signin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad-json',
  })
  assert.equal(res.status, 400)
  const body = await res.json()
  assert.equal(body.error, 'Invalid JSON request body')
})

test('Unknown /api/* route returns 404 JSON error', async () => {
  const res = await fetch(`${baseUrl}/api/does-not-exist`)
  assert.equal(res.status, 404)
  const body = await res.json()
  assert.ok(body.error?.includes('API endpoint not found'))
})

test('POST /api/ai/trip-plan rejects empty destination with 400', async () => {
  const res = await fetch(`${baseUrl}/api/ai/trip-plan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ destination: '   ' }),
  })
  assert.equal(res.status, 400)
  const body = await res.json()
  assert.equal(body.error, 'destination is required')
})

test('GET /api/auth/me rejects missing or invalid bearer token with 401', async () => {
  const noAuthRes = await fetch(`${baseUrl}/api/auth/me`)
  assert.equal(noAuthRes.status, 401)

  const badAuthRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: 'Bearer forged.jwt.token' },
  })
  assert.equal(badAuthRes.status, 401)
})
