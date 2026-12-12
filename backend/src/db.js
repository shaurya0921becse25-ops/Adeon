import crypto from 'node:crypto'
import mysql from 'mysql2/promise'

const DB_CONFIG = {
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || 'kali',
  database: process.env.MYSQL_DATABASE || 'fee_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
}

let pool = null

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
  // Ensure database exists first
  const bootstrapConn = await mysql.createConnection({
    host: DB_CONFIG.host,
    port: DB_CONFIG.port,
    user: DB_CONFIG.user,
    password: DB_CONFIG.password,
  })

  await bootstrapConn.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_CONFIG.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  )
  await bootstrapConn.end()

  pool = mysql.createPool(DB_CONFIG)

  // Create tables with InnoDB & covering indexes
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id VARCHAR(64) PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      full_name VARCHAR(120) NOT NULL,
      email VARCHAR(191) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('traveler', 'guide') NOT NULL DEFAULT 'traveler',
      avatar TEXT,
      handle VARCHAR(80),
      is_google_auth BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_users_role (role)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS trips (
      id VARCHAR(64) PRIMARY KEY,
      user_id VARCHAR(64) NULL,
      title VARCHAR(200) NOT NULL,
      destination VARCHAR(150) NOT NULL,
      start_date DATE NULL,
      end_date DATE NULL,
      currency VARCHAR(10) NOT NULL DEFAULT 'INR',
      budget INT UNSIGNED NOT NULL DEFAULT 0,
      status ENUM('planned', 'active', 'completed', 'archived') NOT NULL DEFAULT 'planned',
      payload JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_trips_user_updated (user_id, updated_at DESC),
      INDEX idx_trips_destination (destination),
      CONSTRAINT fk_trips_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT chk_trips_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
      CONSTRAINT chk_trips_budget CHECK (budget >= 0)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS community_posts (
      id VARCHAR(64) PRIMARY KEY,
      author_id VARCHAR(64) NULL,
      author_name VARCHAR(120) NOT NULL,
      city VARCHAR(100) NOT NULL,
      category VARCHAR(60) NOT NULL,
      title VARCHAR(255) NOT NULL,
      body TEXT NOT NULL,
      helpful_count INT UNSIGNED NOT NULL DEFAULT 0,
      payload JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_posts_city_cat (city, category),
      INDEX idx_posts_helpful (helpful_count DESC, created_at DESC),
      INDEX fk_community_posts_author (author_id),
      CONSTRAINT fk_community_posts_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT chk_posts_helpful CHECK (helpful_count >= 0)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS bookings (
      id VARCHAR(64) PRIMARY KEY,
      service_id VARCHAR(64) NOT NULL,
      guide_id VARCHAR(64) NOT NULL,
      traveler_id VARCHAR(64) NULL,
      trip_id VARCHAR(64) NULL,
      status ENUM('pending', 'confirmed', 'declined', 'completed') NOT NULL DEFAULT 'pending',
      booking_date DATE NULL,
      total_price INT UNSIGNED NOT NULL DEFAULT 0,
      payload JSON NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_bookings_guide_status (guide_id, status),
      INDEX idx_bookings_traveler (traveler_id, created_at DESC),
      INDEX idx_bookings_trip (trip_id),
      CONSTRAINT fk_bookings_guide FOREIGN KEY (guide_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT fk_bookings_traveler FOREIGN KEY (traveler_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT fk_bookings_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT chk_bookings_price CHECK (total_price >= 0)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  await pool.query(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      thread_id VARCHAR(64) NOT NULL,
      sender_id VARCHAR(64) NOT NULL,
      sender_role ENUM('traveler', 'guide') NOT NULL,
      body TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_chat_thread_created (thread_id, created_at ASC),
      INDEX fk_chat_messages_sender (sender_id),
      CONSTRAINT fk_chat_messages_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `)

  // Seed default demo accounts if not present
  const demoPassHash = hashPassword('1234')
  await pool.execute(
    `INSERT IGNORE INTO users (id, name, full_name, email, password_hash, role, avatar, handle)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?), (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'usr-traveler-demo',
      'Aarav Mehta',
      'Aarav Mehta',
      'demo1@gmail.com',
      demoPassHash,
      'traveler',
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=300&q=85',
      '@demo1',
      'guide-agam-demo',
      'Agam Sharma',
      'Agam Sharma',
      'demo2@gmail.com',
      demoPassHash,
      'guide',
      '/agam-profile.jpg',
      '@demo2',
    ]
  )

  // Refresh MySQL optimizer statistics
  await pool.query('ANALYZE TABLE users, trips, community_posts, bookings, chat_messages')

  return pool
}

export function getPool() {
  return pool
}

export async function getDatabaseHealth() {
  if (!pool) return { connected: false, database: DB_CONFIG.database }
  try {
    const [rows] = await pool.query('SELECT VERSION() AS version, DATABASE() AS db')
    return {
      connected: true,
      database: rows[0]?.db || DB_CONFIG.database,
      version: rows[0]?.version || 'unknown',
    }
  } catch (err) {
    return { connected: false, database: DB_CONFIG.database, error: err.message }
  }
}
