const db = require('../config/db');

async function createPendingDonation({ donorId, requestId }) {
  await db.pool.execute(
    `INSERT INTO donations (donor_id, request_id, donation_date, donation_status)
     VALUES (?, ?, NULL, 'ACCEPTED_PENDING_SCREENING')
     ON DUPLICATE KEY UPDATE donation_status = donation_status`,
    [donorId, requestId]
  );
  const rows = await db.query(
    'SELECT * FROM donations WHERE donor_id = ? AND request_id = ? LIMIT 1',
    [donorId, requestId]
  );
  return rows[0] || null;
}

async function listByDonorId(donorId) {
  return db.query(
    `SELECT don.donation_id, don.donor_id, don.request_id, don.donation_date, don.donation_status,
            br.required_blood_group, br.units_required, br.urgency_level, br.request_status,
            h.hospital_name, h.address AS hospital_address
     FROM donations don
     INNER JOIN blood_requests br ON don.request_id = br.request_id
     INNER JOIN hospitals h ON br.hospital_id = h.hospital_id
     WHERE don.donor_id = ?
     ORDER BY don.donation_id DESC`,
    [donorId]
  );
}

async function listAllDonations({ hospitalId = null } = {}) {
  let sql = `
    SELECT don.donation_id, don.donor_id, u.name AS donor_name, d.blood_group,
           don.request_id, don.donation_date, don.donation_status,
           br.required_blood_group, br.urgency_level, br.hospital_id, h.hospital_name
    FROM donations don
    INNER JOIN donors d ON don.donor_id = d.donor_id
    INNER JOIN users u ON d.user_id = u.user_id
    INNER JOIN blood_requests br ON don.request_id = br.request_id
    INNER JOIN hospitals h ON br.hospital_id = h.hospital_id`;

  const params = [];
  if (hospitalId) {
    sql += ' WHERE br.hospital_id = ?';
    params.push(hospitalId);
  }
  sql += ' ORDER BY don.donation_id DESC';
  return db.query(sql, params);
}

async function updateDonationStatus(donationId, donationStatus) {
  const connection = await db.pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      'SELECT donation_id, donor_id, request_id FROM donations WHERE donation_id = ? LIMIT 1',
      [donationId]
    );
    const donation = rows[0];
    if (!donation) {
      await connection.rollback();
      return null;
    }

    if (donationStatus === 'COMPLETED') {
      await connection.execute(
        'UPDATE donations SET donation_status = ?, donation_date = NOW() WHERE donation_id = ?',
        [donationStatus, donationId]
      );
      await connection.execute(
        `UPDATE donors SET last_donation_date = CURDATE(), availability_status = 'COOLDOWN' WHERE donor_id = ?`,
        [donation.donor_id]
      );
    } else {
      await connection.execute(
        'UPDATE donations SET donation_status = ? WHERE donation_id = ?',
        [donationStatus, donationId]
      );
    }

    await connection.commit();
    const [updated] = await connection.execute(
      'SELECT * FROM donations WHERE donation_id = ? LIMIT 1',
      [donationId]
    );
    return updated[0] || null;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

module.exports = {
  createPendingDonation,
  listByDonorId,
  listAllDonations,
  updateDonationStatus
};
