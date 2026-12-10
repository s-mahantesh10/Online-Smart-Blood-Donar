const db = require('../config/db');

async function findByUserId(userId) {
  const rows = await db.query(
    `SELECT d.donor_id, d.user_id, u.name, u.email, u.phone, d.blood_group,
            d.latitude, d.longitude, d.availability_status,
            d.last_donation_date, d.verification_status
     FROM donors d
     INNER JOIN users u ON d.user_id = u.user_id
     WHERE d.user_id = ?
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

async function findByDonorId(donorId) {
  const rows = await db.query(
    `SELECT d.donor_id, d.user_id, u.name, u.email, u.phone, d.blood_group,
            d.latitude, d.longitude, d.availability_status,
            d.last_donation_date, d.verification_status
     FROM donors d
     INNER JOIN users u ON d.user_id = u.user_id
     WHERE d.donor_id = ?
     LIMIT 1`,
    [donorId]
  );
  return rows[0] || null;
}

async function upsertDonorProfile({
  userId,
  bloodGroup,
  latitude,
  longitude,
  availabilityStatus = 'AVAILABLE',
  lastDonationDate = null
}) {
  await db.pool.execute(
    `INSERT INTO donors (user_id, blood_group, latitude, longitude, availability_status, last_donation_date, verification_status)
     VALUES (?, ?, ?, ?, ?, ?, 'PENDING')
     ON DUPLICATE KEY UPDATE
       blood_group = VALUES(blood_group),
       latitude = VALUES(latitude),
       longitude = VALUES(longitude),
       availability_status = VALUES(availability_status),
       last_donation_date = VALUES(last_donation_date)`,
    [userId, bloodGroup, latitude, longitude, availabilityStatus, lastDonationDate]
  );
  return findByUserId(userId);
}

async function updateAvailability(userId, availabilityStatus) {
  await db.pool.execute(
    'UPDATE donors SET availability_status = ? WHERE user_id = ?',
    [availabilityStatus, userId]
  );
  return findByUserId(userId);
}

async function updateVerificationStatus(donorId, verificationStatus) {
  await db.pool.execute(
    'UPDATE donors SET verification_status = ? WHERE donor_id = ?',
    [verificationStatus, donorId]
  );
  return findByDonorId(donorId);
}

/**
 * Queries ONLY compatible, available, verified donors using the composite index
 * idx_donors_match_filter instead of loading the entire donor table into memory.
 */
async function findEligibleCandidatesForBloodGroups(compatibleGroups, maxRows = 250) {
  if (!compatibleGroups || compatibleGroups.length === 0) {
    return [];
  }
  const placeholders = compatibleGroups.map(() => '?').join(', ');
  const sql = `
    SELECT d.donor_id, d.user_id, u.name, u.email, d.blood_group,
           d.latitude, d.longitude, d.availability_status,
           d.last_donation_date, d.verification_status,
           COALESCE(SUM(CASE WHEN don.donation_status = 'COMPLETED' THEN 1 ELSE 0 END), 0) AS completed_donations_count
    FROM donors d
    INNER JOIN users u ON d.user_id = u.user_id
    LEFT JOIN donations don ON don.donor_id = d.donor_id
    WHERE d.blood_group IN (${placeholders})
      AND d.availability_status = 'AVAILABLE'
      AND d.verification_status = 'VERIFIED'
    GROUP BY d.donor_id, d.user_id, u.name, u.email, d.blood_group,
             d.latitude, d.longitude, d.availability_status,
             d.last_donation_date, d.verification_status
    LIMIT ?`;
  return db.query(sql, [...compatibleGroups, Number(maxRows)]);
}

async function listAllDonors() {
  return db.query(
    `SELECT d.donor_id, d.user_id, u.name, u.email, u.phone, d.blood_group,
            d.latitude, d.longitude, d.availability_status,
            d.last_donation_date, d.verification_status
     FROM donors d
     INNER JOIN users u ON d.user_id = u.user_id
     ORDER BY d.verification_status ASC, d.donor_id DESC`
  );
}

module.exports = {
  findByUserId,
  findByDonorId,
  upsertDonorProfile,
  updateAvailability,
  updateVerificationStatus,
  findEligibleCandidatesForBloodGroups,
  listAllDonors
};
