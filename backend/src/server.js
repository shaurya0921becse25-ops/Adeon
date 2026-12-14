import crypto from 'node:crypto'
import express from 'express'
import dotenv from 'dotenv'
import { initDatabase, getPool, getDatabaseHealth, hashPassword, verifyPassword } from './db.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173'
const ACCESS_SECRET = process.env.ACCESS_TOKEN_SECRET_KEY || 'dev_access_secret'
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET_KEY || 'dev_refresh_secret'

const IMAGE_CACHE_TTL_MS = 30 * 60 * 1000 // 30 minutes
const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes
const MAX_CACHE_ENTRIES = 200

app.disable('x-powered-by')
app.use(express.json({ limit: '512kb' }))

// Security & CORS middleware
const ALLOWED_ORIGINS = CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)

app.use((req, res, next) => {
  res.header('X-Content-Type-Options', 'nosniff')
  const reqOrigin = req.headers.origin
  if (ALLOWED_ORIGINS.includes('*')) {
    res.header('Access-Control-Allow-Origin', '*')
  } else if (reqOrigin && ALLOWED_ORIGINS.includes(reqOrigin)) {
    res.header('Access-Control-Allow-Origin', reqOrigin)
  } else {
    res.header('Access-Control-Allow-Origin', ALLOWED_ORIGINS[0] || '*')
  }
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization')
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200)
  }
  next()
})

// Lazy-init DB on serverless invocations (e.g. Vercel)
app.use('/api', async (req, res, next) => {
  if (!getPool() && process.env.NODE_ENV !== 'test') {
    try {
      await initDatabase()
    } catch {
      // Degraded mode allowed; DB-dependent routes return 503 via requirePool
    }
  }
  next()
})

/**
 * Lightweight HMAC-SHA256 JWT helpers using configured secrets
 */
function signJwt(payload, secret, expiresInSeconds) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url')
  const signature = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url')
  return `${header}.${body}.${signature}`
}

function verifyJwt(token, secret) {
  try {
    const parts = String(token || '').split('.')
    if (parts.length !== 3) return null
    const [header, body, sig] = parts
    const expected = crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url')
    if (sig !== expected) return null
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
    if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) return null
    return decoded
  } catch {
    return null
  }
}

function issueTokens(user) {
  const claims = { sub: user.id, email: user.email, role: user.role }
  return {
    accessToken: signJwt(claims, ACCESS_SECRET, 60 * 60), // 1h
    refreshToken: signJwt(claims, REFRESH_SECRET, 7 * 24 * 60 * 60), // 7d
  }
}

/**
 * Bounded in-memory TTL cache
 */
function createTTLCache(maxEntries, ttlMs) {
  const store = new Map()
  return {
    get(key) {
      const entry = store.get(key)
      if (!entry) return null
      if (Date.now() > entry.expiresAt) {
        store.delete(key)
        return null
      }
      return entry.value
    },
    set(key, value) {
      if (store.size >= maxEntries) {
        const oldestKey = store.keys().next().value
        if (oldestKey !== undefined) store.delete(oldestKey)
      }
      store.set(key, { value, expiresAt: Date.now() + ttlMs })
    },
  }
}

const imageCache = createTTLCache(MAX_CACHE_ENTRIES, IMAGE_CACHE_TTL_MS)
const weatherCache = createTTLCache(MAX_CACHE_ENTRIES, WEATHER_CACHE_TTL_MS)

function hasConfiguredKey(val) {
  return Boolean(val && !val.includes('replace') && !val.includes('<cloud_name>'))
}

function requirePool(res) {
  const pool = getPool()
  if (!pool) {
    res.status(503).json({ error: 'Database not initialized' })
    return null
  }
  return pool
}

// Curated fallbacks for offline / missing key situations
const FALLBACK_IMAGES = {
  tokyo: [
    {
      id: 'img-tokyo-1',
      url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=800&auto=format&fit=crop&q=80',
      description: 'Tokyo Pagoda and city skyline at twilight',
      photographer: 'Susann Schuster',
    },
    {
      id: 'img-tokyo-2',
      url: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=800&auto=format&fit=crop&q=80',
      description: 'Shibuya Crossing Tokyo at night',
      photographer: 'Jezael Melgoza',
    },
    {
      id: 'img-tokyo-3',
      url: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=800&auto=format&fit=crop&q=80',
      description: 'Senso-ji Temple Asakusa Tokyo',
      photographer: 'Sora Sagano',
    },
  ],
  japan: [
    {
      id: 'img-japan-1',
      url: 'https://images.unsplash.com/photo-1528164344705-475426879c0d?w=800&auto=format&fit=crop&q=80',
      description: 'Mount Fuji and Chureito Pagoda cherry blossoms',
      photographer: 'Manuel Cosentino',
    },
  ],
  shimla: [
    {
      id: 'img-shimla-1',
      url: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=800&auto=format&fit=crop&q=80',
      description: 'Shimla Himalayan ridges and pine valleys',
      photographer: 'Unsplash',
    },
  ],
  jaipur: [
    {
      id: 'img-jaipur-1',
      url: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?w=800&auto=format&fit=crop&q=80',
      description: 'Hawa Mahal terracotta facade in Jaipur',
      photographer: 'Unsplash',
    },
  ],
  dubai: [
    {
      id: 'img-dubai-1',
      url: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&auto=format&fit=crop&q=80',
      description: 'Dubai skyline at sunset',
      photographer: 'Unsplash',
    },
  ],
  chandigarh: [
    {
      id: 'img-chandigarh-1',
      url: 'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=800&auto=format&fit=crop&q=80',
      description: 'Modernist architecture and gardens',
      photographer: 'Unsplash',
    },
  ],
}

/**
 * Health check endpoint (includes MySQL connectivity status)
 */
app.get('/api/health', async (req, res) => {
  const db = await getDatabaseHealth()
  res.json({
    status: 'ok',
    service: 'ABEON Backend API',
    timestamp: new Date().toISOString(),
    db,
    cloudinaryConfigured: hasConfiguredKey(process.env.CLOUDINARY_URL),
    hasUnsplashKey: hasConfiguredKey(process.env.UNSPLASH_ACCESS_KEY),
    hasWeatherKey: hasConfiguredKey(process.env.OPENWEATHER_API_KEY),
    hasGeminiKey: hasConfiguredKey(process.env.GEMINI_API_KEY),
  })
})

/**
 * Auth Endpoints (MySQL-backed)
 */
app.post('/api/auth/signup', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const cleanEmail = String(req.body?.email || '').trim().toLowerCase()
  const fullName = String(req.body?.fullName || req.body?.name || '').trim()
  const role = req.body?.role === 'guide' ? 'guide' : 'traveler'
  const password = String(req.body?.password || '1234').trim()

  if (!cleanEmail || !fullName) {
    return res.status(400).json({ success: false, message: 'Full name and email are required.' })
  }

  try {
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [cleanEmail])
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        exists: true,
        message: 'An account with this email already exists. Please sign in.',
      })
    }

    const id = `usr-${Date.now()}`
    const avatar =
      role === 'guide'
        ? '/agam-profile.jpg'
        : 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=85'
    const handle = `@${cleanEmail.split('@')[0]}`

    await pool.execute(
      `INSERT INTO users (id, name, full_name, email, password_hash, role, avatar, handle)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, fullName, fullName, cleanEmail, hashPassword(password), role, avatar, handle]
    )

    const user = { id, name: fullName, fullName, email: cleanEmail, role, avatar, handle }
    return res.status(201).json({ success: true, role, user, ...issueTokens(user) })
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/auth/signin', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const cleanEmail = String(req.body?.email || '').trim().toLowerCase()
  const password = String(req.body?.password || '').trim()

  if (!cleanEmail) {
    return res.status(400).json({ success: false, message: 'Email is required.' })
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, name, full_name, email, password_hash, role, avatar, handle FROM users WHERE email = ? LIMIT 1',
      [cleanEmail]
    )
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        notFound: true,
        message: 'No account found with this email. Please sign up to create an account.',
      })
    }

    const row = rows[0]
    if (password && !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({
        success: false,
        wrongPassword: true,
        message: 'Incorrect password. Please try again.',
      })
    }

    const user = {
      id: row.id,
      name: row.full_name || row.name,
      fullName: row.full_name || row.name,
      email: row.email,
      role: row.role,
      avatar: row.avatar,
      handle: row.handle,
    }
    return res.json({ success: true, role: row.role, user, ...issueTokens(user) })
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/auth/google', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const cleanEmail = String(req.body?.email || '').trim().toLowerCase()
  const name = String(req.body?.name || 'Google Explorer').trim()
  const role = req.body?.role === 'guide' ? 'guide' : 'traveler'
  const avatar = req.body?.avatar || null

  if (!cleanEmail) {
    return res.status(400).json({ success: false, message: 'Email is required.' })
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, name, full_name, email, role, avatar, handle FROM users WHERE email = ? LIMIT 1',
      [cleanEmail]
    )

    let user
    if (rows.length > 0) {
      const existing = rows[0]
      const finalAvatar = avatar || existing.avatar
      if (avatar && avatar !== existing.avatar) {
        await pool.execute('UPDATE users SET avatar = ? WHERE id = ?', [avatar, existing.id])
      }
      user = {
        id: existing.id,
        name: existing.full_name || existing.name,
        fullName: existing.full_name || existing.name,
        email: existing.email,
        role: existing.role,
        avatar: finalAvatar,
        handle: existing.handle,
        isGoogleAuth: true,
      }
    } else {
      const id = `google-${Date.now()}`
      const defaultAvatar =
        avatar ||
        (role === 'guide'
          ? '/agam-profile.jpg'
          : 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80')
      const handle = `@${cleanEmail.split('@')[0]}`

      await pool.execute(
        `INSERT INTO users (id, name, full_name, email, password_hash, role, avatar, handle, is_google_auth)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
        [id, name, name, cleanEmail, hashPassword('oauth'), role, defaultAvatar, handle]
      )
      user = { id, name, fullName: name, email: cleanEmail, role, avatar: defaultAvatar, handle, isGoogleAuth: true }
    }

    return res.json({ success: true, role: user.role, user, ...issueTokens(user) })
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message })
  }
})

app.post('/api/auth/refresh', (req, res) => {
  const token = req.body?.refreshToken
  const decoded = verifyJwt(token, REFRESH_SECRET)
  if (!decoded) {
    return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' })
  }
  const user = { id: decoded.sub, email: decoded.email, role: decoded.role }
  return res.json({ success: true, ...issueTokens(user) })
})

app.get('/api/auth/me', async (req, res) => {
  const authHeader = String(req.headers.authorization || '')
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  const decoded = verifyJwt(token, ACCESS_SECRET)
  if (!decoded) {
    return res.status(401).json({ success: false, message: 'Unauthorized: invalid or expired token' })
  }

  const pool = getPool()
  if (pool) {
    try {
      const [rows] = await pool.execute(
        `SELECT id, name, full_name AS fullName, email, role, avatar, handle FROM users WHERE id = ? LIMIT 1`,
        [decoded.sub]
      )
      if (rows.length > 0) {
        return res.json({ success: true, user: rows[0] })
      }
      return res.status(401).json({ success: false, message: 'User account no longer exists' })
    } catch {
      // Fall back to verified JWT claims if DB query fails
    }
  }

  return res.json({
    success: true,
    user: { id: decoded.sub, email: decoded.email, role: decoded.role || 'traveler' },
  })
})

/**
 * Trips Endpoints (MySQL-backed via Stored Procedures, Views & Functions)
 */
app.get('/api/trips', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const userId = req.query?.userId ? String(req.query.userId).slice(0, 64) : null

  try {
    const [resultSets] = await pool.query('CALL get_user_trips(?)', [userId])
    const rows = Array.isArray(resultSets?.[0]) ? resultSets[0] : []
    const trips = rows.map((r) => (typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload))
    res.json({ trips })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.get('/api/trips/summary', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const userId = req.query?.userId ? String(req.query.userId).slice(0, 64) : null
  const tripId = req.query?.tripId ? String(req.query.tripId).slice(0, 64) : null

  try {
    const [userSummary] = userId
      ? await pool.execute('SELECT * FROM user_trip_summary WHERE user_id = ?', [userId])
      : await pool.query('SELECT * FROM user_trip_summary')

    const [tripSummary] = tripId
      ? await pool.execute('SELECT * FROM trip_booking_summary WHERE trip_id = ?', [tripId])
      : await pool.query('SELECT * FROM trip_booking_summary')

    res.json({ userSummary, tripSummary })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.get('/api/trips/:id/expense', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const tripId = String(req.params.id || '').slice(0, 64)
  try {
    const [rows] = await pool.execute('SELECT calculate_trip_expense(?) AS total_expense', [tripId])
    res.json({ tripId, totalExpense: Number(rows[0]?.total_expense || 0) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.get('/api/users/:userId/trip-report', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const userId = String(req.params.userId || '').slice(0, 64)
  try {
    const [resultSets] = await pool.query('CALL generate_user_trip_report(?)', [userId])
    const report = Array.isArray(resultSets?.[0]) ? resultSets[0] : []
    res.json({ userId, report })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.put('/api/trips/:id', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const tripId = String(req.params.id || '').slice(0, 64)
  const store = req.body
  const trip = store?.trip
  if (!tripId || !trip) {
    return res.status(400).json({ error: 'Valid trip store payload required' })
  }

  try {
    const allowedStatuses = new Set(['planned', 'active', 'completed', 'archived'])
    const status = allowedStatuses.has(trip.status) ? trip.status : 'planned'

    await pool.query(
      'CALL create_trip(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, @p_result_msg)',
      [
        tripId,
        trip.userId || null,
        String(trip.title || 'Untitled Trip').slice(0, 200),
        String(trip.destination || 'Unknown').slice(0, 150),
        trip.startDate || null,
        trip.endDate || null,
        String(trip.currency || 'INR').slice(0, 10),
        Math.max(0, Math.round(Number(trip.budget) || 0)),
        status,
        JSON.stringify(store),
      ]
    )
    const [msgRows] = await pool.query('SELECT @p_result_msg AS message')
    res.json({ ok: true, id: tripId, message: msgRows[0]?.message || 'Trip saved' })
  } catch (err) {
    const statusCode = err?.sqlState === '45000' ? 400 : 500
    res.status(statusCode).json({ error: err.message })
  }
})

app.delete('/api/trips/:id', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  try {
    await pool.execute('DELETE FROM trips WHERE id = ?', [String(req.params.id || '').slice(0, 64)])
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/**
 * Community Posts Endpoints (MySQL-backed)
 */
app.get('/api/community/posts', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  try {
    const [rows] = await pool.query(
      'SELECT payload FROM community_posts ORDER BY helpful_count DESC, created_at DESC LIMIT 200'
    )
    const posts = rows.map((r) => (typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload))
    res.json({ posts })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/community/posts', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const post = req.body
  if (!post?.id || !post?.title) {
    return res.status(400).json({ error: 'Post id and title are required' })
  }

  try {
    await pool.execute(
      `INSERT INTO community_posts (id, author_id, author_name, city, category, title, body, helpful_count, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         body = VALUES(body),
         helpful_count = VALUES(helpful_count),
         payload = VALUES(payload)`,
      [
        String(post.id).slice(0, 64),
        post.authorId || null,
        String(post.author || post.authorName || 'Traveler').slice(0, 120),
        String(post.city || post.destination || 'General').slice(0, 100),
        String(post.category || 'general').slice(0, 60),
        String(post.title).slice(0, 255),
        String(post.body || post.content || ''),
        Math.max(0, Number(post.helpfulCount) || 0),
        JSON.stringify(post),
      ]
    )
    res.status(201).json({ ok: true, id: post.id })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/community/posts/:id/helpful', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const delta = req.body?.delta === -1 ? -1 : 1
  try {
    await pool.execute(
      'UPDATE community_posts SET helpful_count = GREATEST(0, CAST(helpful_count AS SIGNED) + ?) WHERE id = ?',
      [delta, String(req.params.id).slice(0, 64)]
    )
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/**
 * Bookings & Chat Endpoints (MySQL-backed)
 */
app.get('/api/bookings', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  try {
    const [rows] = await pool.query('SELECT payload FROM bookings ORDER BY created_at DESC LIMIT 200')
    res.json({
      bookings: rows.map((r) => (typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload)),
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/bookings', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const booking = req.body
  if (!booking?.id || !booking?.serviceId) {
    return res.status(400).json({ error: 'Booking id and serviceId are required' })
  }

  try {
    await pool.execute(
      `INSERT INTO bookings (id, service_id, guide_id, traveler_id, trip_id, status, booking_date, total_price, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         trip_id = COALESCE(VALUES(trip_id), trip_id),
         status = VALUES(status),
         payload = VALUES(payload)`,
      [
        String(booking.id).slice(0, 64),
        String(booking.serviceId).slice(0, 64),
        String(booking.guideId || 'guide-agam-demo').slice(0, 64),
        booking.travelerId || null,
        booking.tripId ? String(booking.tripId).slice(0, 64) : null,
        ['pending', 'confirmed', 'declined', 'completed'].includes(booking.status)
          ? booking.status
          : 'pending',
        booking.date || null,
        Math.max(0, Math.round(Number(booking.totalPrice || booking.price) || 0)),
        JSON.stringify(booking),
      ]
    )
    res.status(201).json({ ok: true, id: booking.id })
  } catch (err) {
    const statusCode = err?.sqlState === '45000' || err?.errno === 1452 ? 400 : 500
    res.status(statusCode).json({ error: err.message })
  }
})

app.patch('/api/bookings/:id', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const bookingId = String(req.params.id || '').slice(0, 64)
  const nextStatus = req.body?.status
  const allowed = new Set(['pending', 'confirmed', 'declined', 'completed'])
  if (!bookingId || !allowed.has(nextStatus)) {
    return res.status(400).json({ error: 'Valid booking id and status are required' })
  }

  try {
    const [rows] = await pool.execute('SELECT payload FROM bookings WHERE id = ? LIMIT 1', [bookingId])
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' })
    }
    const payload = typeof rows[0].payload === 'string' ? JSON.parse(rows[0].payload) : rows[0].payload
    const updatedPayload = { ...payload, status: nextStatus }

    await pool.execute('UPDATE bookings SET status = ?, payload = ? WHERE id = ?', [
      nextStatus,
      JSON.stringify(updatedPayload),
      bookingId,
    ])
    res.json({ ok: true, id: bookingId, status: nextStatus })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.delete('/api/bookings/:id', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const bookingId = String(req.params.id || '').slice(0, 64)
  try {
    await pool.execute('DELETE FROM bookings WHERE id = ?', [bookingId])
    res.json({ ok: true, id: bookingId })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.get('/api/chats/:threadId', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  try {
    const [rows] = await pool.execute(
      'SELECT id, thread_id, sender_id, sender_role, body, created_at FROM chat_messages WHERE thread_id = ? ORDER BY created_at ASC LIMIT 200',
      [String(req.params.threadId).slice(0, 64)]
    )
    res.json({ messages: rows })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

app.post('/api/chats/:threadId', async (req, res) => {
  const pool = requirePool(res)
  if (!pool) return

  const threadId = String(req.params.threadId).slice(0, 64)
  const senderId = String(req.body?.senderId || 'anonymous').slice(0, 64)
  const senderRole = req.body?.senderRole === 'guide' ? 'guide' : 'traveler'
  const body = String(req.body?.body || '').trim()

  if (!body) {
    return res.status(400).json({ error: 'Message body is required' })
  }

  try {
    const [result] = await pool.execute(
      'INSERT INTO chat_messages (thread_id, sender_id, sender_role, body) VALUES (?, ?, ?, ?)',
      [threadId, senderId, senderRole, body]
    )
    res.status(201).json({ ok: true, id: result.insertId })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

/**
 * Image search proxy endpoint (caches results and falls back safely)
 */
app.get('/api/images/search', async (req, res) => {
  const query = (req.query.q || '').toString().trim().toLowerCase().slice(0, 100)
  if (!query) {
    return res.status(400).json({ error: 'Query parameter q is required' })
  }

  const cached = imageCache.get(query)
  if (cached) {
    return res.json({ source: 'cache', results: cached })
  }

  const accessKey = process.env.UNSPLASH_ACCESS_KEY
  if (!hasConfiguredKey(accessKey)) {
    const fallbackKey = Object.keys(FALLBACK_IMAGES).find(k => query.includes(k)) || 'tokyo'
    const fallbackResults = FALLBACK_IMAGES[fallbackKey] || FALLBACK_IMAGES.tokyo
    return res.json({ source: 'fallback', results: fallbackResults })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 4000)

  try {
    const response = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=6&orientation=landscape`,
      {
        headers: {
          Authorization: `Client-ID ${accessKey}`,
          'Accept-Version': 'v1',
        },
        signal: controller.signal,
      }
    )

    if (!response.ok) {
      throw new Error(`Unsplash returned ${response.status}`)
    }

    const data = await response.json()
    const results = (data.results || []).map(photo => ({
      id: photo.id,
      url: photo.urls?.regular || photo.urls?.small,
      thumb: photo.urls?.thumb,
      description: photo.description || photo.alt_description || query,
      photographer: photo.user?.name || 'Unsplash',
      link: photo.links?.html,
    }))

    imageCache.set(query, results)
    res.json({ source: 'unsplash', results })
  } catch {
    const fallbackKey = Object.keys(FALLBACK_IMAGES).find(k => query.includes(k)) || 'tokyo'
    const fallbackResults = FALLBACK_IMAGES[fallbackKey] || FALLBACK_IMAGES.tokyo
    res.json({ source: 'fallback', results: fallbackResults, note: 'Network or key limitation' })
  } finally {
    clearTimeout(timeout)
  }
})

/**
 * Weather endpoint proxy
 */
app.get('/api/weather', async (req, res) => {
  const { lat, lon } = req.query
  const apiKey = process.env.OPENWEATHER_API_KEY

  if (lat !== undefined && lon !== undefined) {
    const latNum = Number(lat)
    const lonNum = Number(lon)
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum) || Math.abs(latNum) > 90 || Math.abs(lonNum) > 180) {
      return res.status(400).json({ error: 'Invalid lat/lon coordinates' })
    }
  }

  if (!lat || !lon || !hasConfiguredKey(apiKey)) {
    return res.json({
      source: 'mock',
      temp: '20°C',
      description: 'Clear Sky',
      icon: 'sun',
    })
  }

  const cacheKey = `${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`
  const cachedWeather = weatherCache.get(cacheKey)
  if (cachedWeather) {
    return res.json({ ...cachedWeather, source: 'cache' })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 4000)

  try {
    const response = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&units=metric&appid=${apiKey}`,
      { signal: controller.signal }
    )

    if (!response.ok) throw new Error('Weather API error')
    const data = await response.json()
    const payload = {
      source: 'live',
      temp: `${Math.round(data.main?.temp || 20)}°C`,
      description: data.weather?.[0]?.description || 'Clear Sky',
      icon: data.weather?.[0]?.main?.toLowerCase() || 'sun',
    }
    weatherCache.set(cacheKey, payload)
    res.json(payload)
  } catch {
    res.json({
      source: 'fallback',
      temp: '20°C',
      description: 'Partly Cloudy',
      icon: 'cloud-sun',
    })
  } finally {
    clearTimeout(timeout)
  }
})

/**
 * Gemini AI Trip Enrichment Endpoint (days, weather, shopGuide, expenses, transports)
 * Never returns image URLs — frontend keeps its existing curated images.
 */
app.post('/api/ai/trip-plan', async (req, res) => {
  const {
    destination = 'Shimla',
    daysCount = 4,
    budget = 18000,
    currency = 'INR',
    startDate = '',
    placeNames = [],
  } = req.body || {}

  const safeDestination = String(destination || '').trim()
  if (!safeDestination) {
    return res.status(400).json({ error: 'destination is required' })
  }

  const safeDays = Math.max(1, Math.min(14, Number(daysCount) || 4))
  const safeBudget = Math.max(1000, Number(budget) || 18000)
  const apiKey = process.env.GEMINI_API_KEY

  if (!hasConfiguredKey(apiKey)) {
    return res.status(503).json({ error: 'GEMINI_API_KEY is not configured' })
  }

  const prompt = [
    `Create a realistic ${safeDays}-day travel plan for "${destination}" with total budget ${safeBudget} ${currency}${startDate ? ` starting ${startDate}` : ''}.`,
    placeNames.length > 0 ? `Existing places in the itinerary: ${placeNames.slice(0, 10).join(', ')}.` : '',
    `Return ONLY valid JSON matching this exact schema (DO NOT include any image URLs):`,
    `{`,
    `  "days": [`,
    `    { "dayNumber": 1, "title": "Short day title", "summary": "1-sentence day plan", "weatherTemp": "18°C", "weatherIcon": "sun|cloud|cloud-sun|cloud-rain|cloud-drizzle", "transportNote": "Brief local transit tip" }`,
    `  ],`,
    `  "shopGuide": [`,
    `    { "name": "Local item name", "category": "Food & Snacks|Traditional Crafts|Apparel|Souvenirs", "estimatedPrice": 450, "area": "Local market or street", "story": "1-sentence cultural note", "tip": "Practical buying tip", "tags": ["local", "gift"] }`,
    `  ],`,
    `  "expenses": [`,
    `    { "title": "Itemized cost", "category": "stay|food|transport|activities|shopping|other", "amount": 2500, "dayIndex": 0, "notes": "Brief note" }`,
    `  ],`,
    `  "transports": [`,
    `    { "type": "Train|Flight|Bus|Car|Taxi", "title": "Route title", "provider": "Carrier/Service", "departureLocation": "Origin", "arrivalLocation": "Destination", "departureTime": "08:00", "arrivalTime": "12:30", "bookingRef": "REF-101", "cost": 1800, "notes": "Practical transit note" }`,
    `  ]`,
    `}`,
    `Requirements: "days" MUST have exactly ${safeDays} items. "shopGuide" MUST have 6 items. "expenses" MUST have 6 items summing close to ${safeBudget}. "transports" MUST have 3 items. Prices/costs must be numbers in ${currency}.`,
  ]
    .filter(Boolean)
    .join('\n')

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 18000)

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.4,
          },
        }),
        signal: controller.signal,
      }
    )

    if (!response.ok) {
      const errText = await response.text().catch(() => '')
      return res.status(502).json({ error: 'Gemini API request failed', detail: errText.slice(0, 200) })
    }

    const data = await response.json()
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
    const parsed = JSON.parse(cleaned)

    return res.json({
      source: 'gemini',
      destination,
      daysCount: safeDays,
      days: Array.isArray(parsed.days) ? parsed.days.slice(0, safeDays) : [],
      shopGuide: Array.isArray(parsed.shopGuide) ? parsed.shopGuide : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      transports: Array.isArray(parsed.transports) ? parsed.transports : [],
    })
  } catch (err) {
    if (err?.name === 'AbortError') {
      return res.status(504).json({ error: 'Gemini AI request timed out' })
    }
    return res.status(502).json({ error: 'Failed to parse Gemini trip plan', detail: err.message })
  } finally {
    clearTimeout(timeout)
  }
})

// 404 handler for unknown /api/* endpoints
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` })
})

// Global JSON error handler (catches malformed JSON body SyntaxError & unexpected errors)
app.use((err, _req, res, _next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body' })
  }
  const status = Number(err?.status || err?.statusCode) || 500
  return res.status(status).json({
    error: status >= 500 ? 'Internal server error' : err.message || 'Request error',
  })
})

let server = null

if (!process.env.VERCEL && process.env.NODE_ENV !== 'test') {
  initDatabase()
    .then(() => {
      server = app.listen(PORT, () => {
        console.log(`ABEON Backend API running on http://localhost:${PORT} (MySQL connected)`)
      })
    })
    .catch((err) => {
      console.error('MySQL initialization failed, starting server in degraded mode:', err.message)
      server = app.listen(PORT, () => {
        console.log(`ABEON Backend API running on http://localhost:${PORT} (No DB)`)
      })
    })
}

function shutdown() {
  if (server) server.close(() => process.exit(0))
  else process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

export default app
