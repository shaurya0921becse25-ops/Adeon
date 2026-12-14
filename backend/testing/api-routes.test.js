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

test('GET /api/health returns service status, API key flags, and security headers', async () => {
  const res = await fetch(`${baseUrl}/api/health`)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')

  const body = await res.json()
  assert.equal(body.status, 'ok')
  assert.ok(body.db)
  assert.equal(body.cloudinaryConfigured, true)
  assert.equal(body.hasUnsplashKey, true)
  assert.equal(body.hasWeatherKey, true)
  assert.equal(body.hasGeminiKey, true)
})

test('GET /api/images/search returns image results for destination query', async () => {
  const badRes = await fetch(`${baseUrl}/api/images/search`)
  assert.equal(badRes.status, 400)

  const res = await fetch(`${baseUrl}/api/images/search?q=tokyo`)
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.ok(Array.isArray(body.results))
  assert.ok(body.results.length > 0)
  assert.ok(body.results[0].url)
})

test('GET /api/weather validates coordinates and returns weather payload', async () => {
  const badRes = await fetch(`${baseUrl}/api/weather?lat=999&lon=12`)
  assert.equal(badRes.status, 400)

  const okRes = await fetch(`${baseUrl}/api/weather?lat=31.1048&lon=77.1734`)
  assert.equal(okRes.status, 200)
  const body = await okRes.json()
  assert.ok(body.temp)
  assert.ok(body.description)
})

test('POST /api/auth/signin and /api/auth/signup handle missing credentials', async () => {
  const signinRes = await fetch(`${baseUrl}/api/auth/signin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: '' }),
  })
  assert.ok([400, 503].includes(signinRes.status))

  const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: '' }),
  })
  assert.ok([400, 503].includes(signupRes.status))
})
