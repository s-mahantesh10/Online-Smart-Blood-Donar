const db = require('../config/db');

async function createNotification({ donorId, requestId }) {
  await db.pool.execute(
    `INSERT IGNORE INTO donor_notifications (donor_id, request_id, notification_status)
     VALUES (?, ?, 'SENT')`,
    [donorId, requestId]
  );
  const rows = await db.query(
    'SELECT * FROM donor_notifications WHERE donor_id = ? AND request_id = ? LIMIT 1',
    [donorId, requestId]
  );
  return rows[0] || null;
}

async function listByDonorId(donorId) {
  return db.query(
    `SELECT dn.notification_id, dn.donor_id, dn.request_id, dn.notification_status, dn.created_at,
            br.required_blood_group, br.units_required, br.urgency_level, br.request_status,
            h.hospital_name, h.address AS hospital_address, h.contact_number AS hospital_contact,
            h.latitude AS hospital_latitude, h.longitude AS hospital_longitude
     FROM donor_notifications dn
     INNER JOIN blood_requests br ON dn.request_id = br.request_id
     INNER JOIN hospitals h ON br.hospital_id = h.hospital_id
     WHERE dn.donor_id = ?
     ORDER BY dn.created_at DESC`,
    [donorId]
  );
}

async function findById(notificationId) {
  const rows = await db.query(
    'SELECT * FROM donor_notifications WHERE notification_id = ? LIMIT 1',
    [notificationId]
  );
  return rows[0] || null;
}

async function updateStatus(notificationId, notificationStatus) {
  await db.pool.execute(
    'UPDATE donor_notifications SET notification_status = ? WHERE notification_id = ?',
    [notificationStatus, notificationId]
  );
  return findById(notificationId);
}

async function listByRequestId(requestId) {
  return db.query(
    `SELECT dn.notification_id, dn.donor_id, d.user_id, dn.request_id, dn.notification_status, dn.created_at,
            d.blood_group, u.name AS donor_name, u.email AS donor_email
     FROM donor_notifications dn
     INNER JOIN donors d ON dn.donor_id = d.donor_id
     INNER JOIN users u ON d.user_id = u.user_id
     WHERE dn.request_id = ?
     ORDER BY dn.created_at DESC`,
    [requestId]
  );
}

async function getNotifiedDonorIdsForRequest(requestId) {
  const rows = await db.query(
    'SELECT donor_id FROM donor_notifications WHERE request_id = ?',
    [requestId]
  );
  return rows.map((r) => r.donor_id);
}

async function hasAcceptedDonor(requestId) {
  const rows = await db.query(
    `SELECT 1 FROM donor_notifications
     WHERE request_id = ? AND notification_status = 'ACCEPTED'
     LIMIT 1`,
    [requestId]
  );
  return rows.length > 0;
}

async function expireOpenNotificationsForRequest(requestId) {
  await db.pool.execute(
    `UPDATE donor_notifications
     SET notification_status = 'EXPIRED'
     WHERE request_id = ? AND notification_status = 'SENT'`,
    [requestId]
  );
}

module.exports = {
  createNotification,
  listByDonorId,
  findById,
  updateStatus,
  listByRequestId,
  getNotifiedDonorIdsForRequest,
  hasAcceptedDonor,
  expireOpenNotificationsForRequest
};
