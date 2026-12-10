const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const db = require('../config/db');

async function columnExists(tableName, columnName) {
  const rows = await db.query(
    `SELECT 1 FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [tableName, columnName]
  );
  return rows.length > 0;
}

async function indexExists(tableName, indexName) {
  const rows = await db.query(
    `SELECT 1 FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ? LIMIT 1`,
    [tableName, indexName]
  );
  return rows.length > 0;
}

async function run() {
  await db.pool.execute(
    `ALTER TABLE blood_requests
     MODIFY COLUMN hospital_id INT UNSIGNED NULL,
     MODIFY COLUMN request_status ENUM('PENDING', 'MATCHING', 'IN_PROGRESS', 'FULFILLED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'MATCHING'`
  );

  const columns = [
    ['required_by', 'ADD COLUMN required_by DATETIME NULL AFTER urgency_level'],
    ['custom_hospital_name', 'ADD COLUMN custom_hospital_name VARCHAR(160) NULL AFTER hospital_id'],
    ['custom_hospital_address', 'ADD COLUMN custom_hospital_address VARCHAR(255) NULL AFTER custom_hospital_name'],
    ['custom_latitude', 'ADD COLUMN custom_latitude DECIMAL(9, 6) NULL AFTER custom_hospital_address'],
    ['custom_longitude', 'ADD COLUMN custom_longitude DECIMAL(9, 6) NULL AFTER custom_latitude'],
    ['auto_escalate', 'ADD COLUMN auto_escalate TINYINT(1) NOT NULL DEFAULT 1 AFTER request_status'],
    ['current_radius_km', 'ADD COLUMN current_radius_km INT UNSIGNED NOT NULL DEFAULT 5 AFTER auto_escalate'],
    ['escalation_stage', 'ADD COLUMN escalation_stage INT UNSIGNED NOT NULL DEFAULT 1 AFTER current_radius_km'],
    [
      'escalation_status',
      `ADD COLUMN escalation_status ENUM(
        'ACTIVE_5KM','EXPANDED_10KM','EXPANDED_20KM','ESCALATED_ADMIN_BLOODBANK',
        'DONOR_RESPONDED','FULFILLED','CANCELLED','EXPIRED'
      ) NOT NULL DEFAULT 'ACTIVE_5KM' AFTER escalation_stage`
    ],
    ['wait_seconds_per_stage', 'ADD COLUMN wait_seconds_per_stage INT UNSIGNED NOT NULL DEFAULT 45 AFTER escalation_status'],
    ['last_escalated_at', 'ADD COLUMN last_escalated_at TIMESTAMP NULL AFTER wait_seconds_per_stage'],
    ['next_escalation_at', 'ADD COLUMN next_escalation_at TIMESTAMP NULL AFTER last_escalated_at']
  ];

  for (const [col, ddl] of columns) {
    if (!(await columnExists('blood_requests', col))) {
      await db.pool.execute(`ALTER TABLE blood_requests ${ddl}`);
    }
  }

  if (!(await indexExists('blood_requests', 'idx_requests_escalation_due'))) {
    await db.pool.execute(
      'CREATE INDEX idx_requests_escalation_due ON blood_requests (auto_escalate, escalation_status, next_escalation_at)'
    );
  }

  await db.pool.execute(`
    CREATE TABLE IF NOT EXISTS request_tracking_events (
      event_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      request_id INT UNSIGNED NOT NULL,
      stage INT UNSIGNED NOT NULL DEFAULT 1,
      radius_km INT UNSIGNED NOT NULL DEFAULT 5,
      event_type VARCHAR(64) NOT NULL,
      message VARCHAR(500) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_tracking_request
        FOREIGN KEY (request_id) REFERENCES blood_requests(request_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
      INDEX idx_tracking_request (request_id, created_at)
    ) ENGINE=InnoDB
  `);

  console.log('Escalation & tracking migration applied cleanly.');
  await db.pool.end();
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
