// ═══════════════════════════════════════════════════════
//  יד3 — Backend API  |  Node.js + Express + PostgreSQL
//  Deploy free on Railway.app
// ═══════════════════════════════════════════════════════
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'yad3-super-secret-change-in-production';

// ── Middleware ──
app.use(cors({ origin: '*' }));
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// ── DB Connection (Supabase / Railway PostgreSQL) ──
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

// ── File Upload ──
const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// ════════════════════════════════
//  DB SETUP — run once
// ════════════════════════════════
app.get('/api/setup', async (req, res) => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) UNIQUE NOT NULL,
        phone VARCHAR(20),
        password_hash TEXT NOT NULL,
        avatar TEXT,
        is_verified BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS listings (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        category VARCHAR(50) NOT NULL,
        subcategory VARCHAR(50),
        title VARCHAR(200) NOT NULL,
        description TEXT,
        price NUMERIC(12,2),
        price_type VARCHAR(20) DEFAULT 'fixed',
        city VARCHAR(80),
        neighborhood VARCHAR(80),
        address TEXT,
        images TEXT[],
        is_premium BOOLEAN DEFAULT FALSE,
        is_verified BOOLEAN DEFAULT FALSE,
        status VARCHAR(20) DEFAULT 'active',
        views INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        listing_id INTEGER REFERENCES listings(id) ON DELETE CASCADE,
        sender_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        receiver_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        content TEXT NOT NULL,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS saved_searches (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(100),
        filters JSONB,
        new_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS favorites (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        listing_id INTEGER REFERENCES listings(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(user_id, listing_id)
      );

      CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category);
      CREATE INDEX IF NOT EXISTS idx_listings_city ON listings(city);
      CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status);
    `);
    res.json({ success: true, message: 'DB tables created ✅' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ════════════════════════════════
//  AUTH ROUTES
// ════════════════════════════════

// Register
app.post('/api/auth/register', async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ error: 'שם, אימייל וסיסמה נדרשים' });

  try {
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      'INSERT INTO users (name,email,phone,password_hash) VALUES($1,$2,$3,$4) RETURNING id,name,email,phone',
      [name, email, phone, hash]
    );
    const user = result.rows[0];
    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ success: true, user, token });
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'אימייל כבר קיים במערכת' });
    res.status(500).json({ error: err.message });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE email=$1', [email]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: 'אימייל או סיסמה שגויים' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'אימייל או סיסמה שגויים' });

    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '30d' });
    const { password_hash, ...safeUser } = user;
    res.json({ success: true, user: safeUser, token });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Auth middleware
const auth = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'נדרש אימות' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'טוקן לא תקין' });
  }
};

// Get profile
app.get('/api/auth/me', auth, async (req, res) => {
  const result = await pool.query(
    'SELECT id,name,email,phone,avatar,is_verified,created_at FROM users WHERE id=$1',
    [req.user.id]
  );
  res.json(result.rows[0]);
});

// ════════════════════════════════
//  LISTINGS ROUTES
// ════════════════════════════════

// Get all listings (with filters)
app.get('/api/listings', async (req, res) => {
  const {
    category, city, min_price, max_price,
    search, sort = 'newest', page = 1, limit = 20
  } = req.query;

  let conditions = ["l.status = 'active'"];
  let params = [];
  let i = 1;

  if (category) { conditions.push(`l.category = $${i++}`); params.push(category); }
  if (city) { conditions.push(`l.city ILIKE $${i++}`); params.push(`%${city}%`); }
  if (min_price) { conditions.push(`l.price >= $${i++}`); params.push(min_price); }
  if (max_price) { conditions.push(`l.price <= $${i++}`); params.push(max_price); }
  if (search) {
    conditions.push(`(l.title ILIKE $${i} OR l.description ILIKE $${i})`);
    params.push(`%${search}%`); i++;
  }

  const sortMap = {
    newest: 'l.created_at DESC',
    oldest: 'l.created_at ASC',
    price_asc: 'l.price ASC',
    price_desc: 'l.price DESC',
    popular: 'l.views DESC',
  };

  const offset = (page - 1) * limit;
  const where = conditions.join(' AND ');

  try {
    const [listingsRes, countRes] = await Promise.all([
      pool.query(
        `SELECT l.*, u.name as seller_name, u.phone as seller_phone, u.avatar as seller_avatar
         FROM listings l JOIN users u ON l.user_id = u.id
         WHERE ${where}
         ORDER BY l.is_premium DESC, ${sortMap[sort] || sortMap.newest}
         LIMIT $${i} OFFSET $${i+1}`,
        [...params, limit, offset]
      ),
      pool.query(`SELECT COUNT(*) FROM listings l WHERE ${where}`, params),
    ]);

    res.json({
      listings: listingsRes.rows,
      total: parseInt(countRes.rows[0].count),
      page: parseInt(page),
      pages: Math.ceil(countRes.rows[0].count / limit),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get single listing
app.get('/api/listings/:id', async (req, res) => {
  try {
    await pool.query('UPDATE listings SET views = views + 1 WHERE id=$1', [req.params.id]);
    const result = await pool.query(
      `SELECT l.*, u.name as seller_name, u.phone as seller_phone, u.avatar as seller_avatar, u.created_at as seller_since
       FROM listings l JOIN users u ON l.user_id = u.id WHERE l.id=$1`,
      [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'מודעה לא נמצאה' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create listing
app.post('/api/listings', auth, async (req, res) => {
  const { category, subcategory, title, description, price, price_type, city, neighborhood, address, images } = req.body;
  if (!category || !title) return res.status(400).json({ error: 'קטגוריה וכותרת נדרשות' });

  try {
    const result = await pool.query(
      `INSERT INTO listings (user_id,category,subcategory,title,description,price,price_type,city,neighborhood,address,images)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [req.user.id, category, subcategory, title, description, price, price_type, city, neighborhood, address, images || []]
    );
    res.json({ success: true, listing: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update listing
app.put('/api/listings/:id', auth, async (req, res) => {
  const { title, description, price, city, neighborhood, images, status } = req.body;
  try {
    const check = await pool.query('SELECT user_id FROM listings WHERE id=$1', [req.params.id]);
    if (!check.rows[0] || check.rows[0].user_id !== req.user.id)
      return res.status(403).json({ error: 'אין הרשאה' });

    const result = await pool.query(
      `UPDATE listings SET title=$1,description=$2,price=$3,city=$4,neighborhood=$5,images=$6,status=$7,updated_at=NOW()
       WHERE id=$8 RETURNING *`,
      [title, description, price, city, neighborhood, images, status, req.params.id]
    );
    res.json({ success: true, listing: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete listing
app.delete('/api/listings/:id', auth, async (req, res) => {
  try {
    const check = await pool.query('SELECT user_id FROM listings WHERE id=$1', [req.params.id]);
    if (!check.rows[0] || check.rows[0].user_id !== req.user.id)
      return res.status(403).json({ error: 'אין הרשאה' });

    await pool.query('DELETE FROM listings WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload images
app.post('/api/upload', auth, upload.array('images', 10), (req, res) => {
  const urls = req.files.map(f => `/uploads/${f.filename}`);
  res.json({ success: true, urls });
});

// ════════════════════════════════
//  MESSAGES ROUTES
// ════════════════════════════════

app.get('/api/messages', auth, async (req, res) => {
  const result = await pool.query(
    `SELECT m.*, u.name as sender_name, l.title as listing_title
     FROM messages m
     JOIN users u ON m.sender_id = u.id
     JOIN listings l ON m.listing_id = l.id
     WHERE m.receiver_id = $1
     ORDER BY m.created_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

app.post('/api/messages', auth, async (req, res) => {
  const { listing_id, receiver_id, content } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO messages (listing_id,sender_id,receiver_id,content) VALUES($1,$2,$3,$4) RETURNING *',
      [listing_id, req.user.id, receiver_id, content]
    );
    res.json({ success: true, message: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/messages/:id/read', auth, async (req, res) => {
  await pool.query('UPDATE messages SET is_read=true WHERE id=$1 AND receiver_id=$2', [req.params.id, req.user.id]);
  res.json({ success: true });
});

// ════════════════════════════════
//  FAVORITES ROUTES
// ════════════════════════════════

app.get('/api/favorites', auth, async (req, res) => {
  const result = await pool.query(
    `SELECT l.* FROM favorites f JOIN listings l ON f.listing_id = l.id WHERE f.user_id=$1 ORDER BY f.created_at DESC`,
    [req.user.id]
  );
  res.json(result.rows);
});

app.post('/api/favorites/:listing_id', auth, async (req, res) => {
  try {
    await pool.query('INSERT INTO favorites (user_id,listing_id) VALUES($1,$2) ON CONFLICT DO NOTHING', [req.user.id, req.params.listing_id]);
    res.json({ success: true, saved: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/favorites/:listing_id', auth, async (req, res) => {
  await pool.query('DELETE FROM favorites WHERE user_id=$1 AND listing_id=$2', [req.user.id, req.params.listing_id]);
  res.json({ success: true, saved: false });
});

// ════════════════════════════════
//  STATS ROUTE
// ════════════════════════════════

app.get('/api/stats', async (req, res) => {
  const [listings, users, today] = await Promise.all([
    pool.query("SELECT COUNT(*) FROM listings WHERE status='active'"),
    pool.query('SELECT COUNT(*) FROM users'),
    pool.query("SELECT COUNT(*) FROM listings WHERE created_at > NOW() - INTERVAL '24 hours'"),
  ]);
  res.json({
    total_listings: parseInt(listings.rows[0].count),
    total_users: parseInt(users.rows[0].count),
    new_today: parseInt(today.rows[0].count),
  });
});

// ── Health check ──
app.get('/api/health', (req, res) => res.json({ status: '✅ יד3 API פועל', time: new Date() }));

app.listen(PORT, () => console.log(`🚀 יד3 API running on port ${PORT}`));
