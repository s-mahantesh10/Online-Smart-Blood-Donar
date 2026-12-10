const db = require('../config/db');

const REQUEST_SELECT_SQL = `
  SELECT br.request_id, br.patient_id, u.name AS requester_name, u.role AS requester_role,
         br.hospital_id,
         COALESCE(h.hospital_name, br.custom_hospital_name) AS hospital_name,
         COALESCE(h.address, br.custom_hospital_address, 'Custom Location') AS hospital_address,
         COALESCE(h.latitude, br.custom_latitude) AS hospital_latitude,
         COALESCE(h.longitude, br.custom_longitude) AS hospital_longitude,
         COALESCE(h.contact_number, u.phone) AS hospital_contact,
         br.required_blood_group, br.units_required, br.urgency_level, br.required_by,
         br.request_status, br.auto_escalate, br.current_radius_km, br.escalation_stage,
         br.escalation_status, br.wait_seconds_per_stage, br.last_escalated_at,
         br.next_escalation_at, br.created_at
  FROM blood_requests br
  INNER JOIN users u ON br.patient_id = u.user_id
  LEFT JOIN hospitals h ON br.hospital_id = h.hospital_id`;

async function createBloodRequest({
  patientId,
  hospitalId = null,
  customHospitalName = null,
  customHospitalAddress = null,
  customLatitude = null,
  customLongitude = null,
  requiredBloodGroup,
  unitsRequired,
  urgencyLevel,
  requiredBy = null,
  autoEscalate = true,
  initialRadiusKm = 5,
  waitSecondsPerStage = 45
}) {
  const [result] = await db.pool.execute(
    `INSERT INTO blood_requests (
       patient_id, hospital_id, custom_hospital_name, custom_hospital_address,
       custom_latitude, custom_longitude, required_blood_group, units_required,
       urgency_level, required_by, request_status, auto_escalate,
       current_radius_km, escalation_stage, escalation_status, wait_seconds_per_stage,
       last_escalated_at, next_escalation_at
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'MATCHING', ?, ?, 1, 'ACTIVE_5KM', ?, NOW(),
       IF(? = 1, DATE_ADD(NOW(), INTERVAL ? SECOND), NULL))`,
    [
      patientId,
      hospitalId,
      customHospitalName,
      customHospitalAddress,
      customLatitude,
      customLongitude,
      requiredBloodGroup,
      unitsRequired,
      urgencyLevel,
      requiredBy || null,
      autoEscalate ? 1 : 0,
      initialRadiusKm,
      waitSecondsPerStage,
      autoEscalate ? 1 : 0,
      waitSecondsPerStage
    ]
  );
  return findById(result.insertId);
}

async function findById(requestId) {
  const rows = await db.query(`${REQUEST_SELECT_SQL} WHERE br.request_id = ? LIMIT 1`, [requestId]);
  return rows[0] || null;
}

async function listRequests({ patientId = null, hospitalId = null } = {}) {
  let sql = REQUEST_SELECT_SQL;
  const params = [];
  const clauses = [];

  if (patientId) {
    clauses.push('br.patient_id = ?');
    params.push(patientId);
  }
  if (hospitalId) {
    clauses.push('br.hospital_id = ?');
    params.push(hospitalId);
  }
  if (clauses.length > 0) {
    sql += ' WHERE ' + clauses.join(' AND ');
  }
  sql += ` ORDER BY FIELD(br.urgency_level, 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'), br.created_at DESC`;

  return db.query(sql, params);
}

async function updateStatus(requestId, requestStatus) {
  let escalationStatus = null;
  if (requestStatus === 'FULFILLED') escalationStatus = 'FULFILLED';
  if (requestStatus === 'CANCELLED') escalationStatus = 'CANCELLED';
  if (requestStatus === 'EXPIRED') escalationStatus = 'EXPIRED';

  if (escalationStatus) {
    await db.pool.execute(
      `UPDATE blood_requests
       SET request_status = ?, escalation_status = ?, next_escalation_at = NULL
       WHERE request_id = ?`,
      [requestStatus, escalationStatus, requestId]
    );
  } else {
    await db.pool.execute(
      'UPDATE blood_requests SET request_status = ? WHERE request_id = ?',
      [requestStatus, requestId]
    );
  }
  return findById(requestId);
}

async function updateEscalationState(requestId, {
  currentRadiusKm,
  escalationStage,
  escalationStatus,
  nextEscalationSeconds = null
}) {
  await db.pool.execute(
    `UPDATE blood_requests
     SET current_radius_km = ?,
         escalation_stage = ?,
         escalation_status = ?,
         last_escalated_at = NOW(),
         next_escalation_at = IF(? IS NOT NULL, DATE_ADD(NOW(), INTERVAL ? SECOND), NULL)
     WHERE request_id = ?`,
    [
      currentRadiusKm,
      escalationStage,
      escalationStatus,
      nextEscalationSeconds,
      nextEscalationSeconds || 0,
      requestId
    ]
  );
  return findById(requestId);
}

async function findRequestsDueForEscalation() {
  return db.query(
    `${REQUEST_SELECT_SQL}
     WHERE br.auto_escalate = 1
       AND br.request_status IN ('PENDING', 'MATCHING', 'IN_PROGRESS')
       AND br.escalation_status IN ('ACTIVE_5KM', 'EXPANDED_10KM', 'EXPANDED_20KM')
       AND br.next_escalation_at IS NOT NULL
       AND br.next_escalation_at <= NOW()`
  );
}

async function findExpiredActiveRequests() {
  return db.query(
    `${REQUEST_SELECT_SQL}
     WHERE br.required_by IS NOT NULL
       AND br.required_by < NOW()
       AND br.request_status IN ('PENDING', 'MATCHING', 'IN_PROGRESS')`
  );
}

async function updateRequestDetails(requestId, {
  unitsRequired,
  urgencyLevel,
  requiredBy,
  reopen = false,
  waitSecondsPerStage = 45,
  initialRadiusKm = 5
}) {
  if (reopen) {
    await db.pool.execute(
      `UPDATE blood_requests
       SET units_required = ?,
           urgency_level = ?,
           required_by = ?,
           request_status = 'MATCHING',
           escalation_stage = 1,
           current_radius_km = ?,
           escalation_status = 'ACTIVE_5KM',
           wait_seconds_per_stage = ?,
           last_escalated_at = NOW(),
           next_escalation_at = IF(auto_escalate = 1, DATE_ADD(NOW(), INTERVAL ? SECOND), NULL)
       WHERE request_id = ?`,
      [
        unitsRequired,
        urgencyLevel,
        requiredBy || null,
        initialRadiusKm,
        waitSecondsPerStage,
        waitSecondsPerStage,
        requestId
      ]
    );
  } else {
    await db.pool.execute(
      `UPDATE blood_requests
       SET units_required = ?,
           urgency_level = ?,
           required_by = ?
       WHERE request_id = ?`,
      [unitsRequired, urgencyLevel, requiredBy || null, requestId]
    );
  }
  return findById(requestId);
}

module.exports = {
  createBloodRequest,
  findById,
  listRequests,
  updateStatus,
  updateEscalationState,
  findRequestsDueForEscalation,
  findExpiredActiveRequests,
  updateRequestDetails
};
