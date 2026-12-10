const db = require('../config/db');

async function addEvent({ requestId, stage = 1, radiusKm = 5, eventType, message }) {
  const [result] = await db.pool.execute(
    `INSERT INTO request_tracking_events (request_id, stage, radius_km, event_type, message)
     VALUES (?, ?, ?, ?, ?)`,
    [requestId, stage, radiusKm, eventType, message]
  );
  const rows = await db.query(
    'SELECT * FROM request_tracking_events WHERE event_id = ? LIMIT 1',
    [result.insertId]
  );
  return rows[0] || null;
}

async function listByRequestId(requestId) {
  return db.query(
    `SELECT event_id, request_id, stage, radius_km, event_type, message, created_at
     FROM request_tracking_events
     WHERE request_id = ?
     ORDER BY created_at ASC, event_id ASC`,
    [requestId]
  );
}

module.exports = {
  addEvent,
  listByRequestId
};
