const db = require('../config/db');

async function listHospitals() {
  return db.query(
    `SELECT hospital_id, user_id, hospital_name, address, latitude, longitude, contact_number, created_at
     FROM hospitals
     ORDER BY hospital_name ASC`
  );
}

async function findById(hospitalId) {
  const rows = await db.query(
    `SELECT hospital_id, user_id, hospital_name, address, latitude, longitude, contact_number, created_at
     FROM hospitals
     WHERE hospital_id = ?
     LIMIT 1`,
    [hospitalId]
  );
  return rows[0] || null;
}

async function findByUserId(userId) {
  const rows = await db.query(
    `SELECT hospital_id, user_id, hospital_name, address, latitude, longitude, contact_number, created_at
     FROM hospitals
     WHERE user_id = ?
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

async function createHospital({ userId = null, hospitalName, address, latitude, longitude, contactNumber }) {
  const [result] = await db.pool.execute(
    `INSERT INTO hospitals (user_id, hospital_name, address, latitude, longitude, contact_number)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, hospitalName, address, latitude, longitude, contactNumber]
  );
  return findById(result.insertId);
}

module.exports = {
  listHospitals,
  findById,
  findByUserId,
  createHospital
};
