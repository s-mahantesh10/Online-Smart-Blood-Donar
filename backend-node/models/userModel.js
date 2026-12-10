const db = require('../config/db');

async function findByEmail(email) {
  const rows = await db.query(
    'SELECT user_id, name, email, password, phone, role, created_at FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0] || null;
}

async function findById(userId) {
  const rows = await db.query(
    'SELECT user_id, name, email, phone, role, created_at FROM users WHERE user_id = ? LIMIT 1',
    [userId]
  );
  return rows[0] || null;
}

async function createUser({ name, email, passwordHash, phone, role }) {
  const [result] = await db.pool.execute(
    'INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)',
    [name, email, passwordHash, phone, role]
  );
  return findById(result.insertId);
}

async function listAllUsers() {
  return db.query(
    'SELECT user_id, name, email, phone, role, created_at FROM users ORDER BY created_at DESC'
  );
}

async function updateUserDetails(userId, { name, phone }) {
  await db.pool.execute(
    'UPDATE users SET name = ?, phone = ? WHERE user_id = ?',
    [name, phone, userId]
  );
  return findById(userId);
}

module.exports = {
  findByEmail,
  findById,
  createUser,
  listAllUsers,
  updateUserDetails
};
