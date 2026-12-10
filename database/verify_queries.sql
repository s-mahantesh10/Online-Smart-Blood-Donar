-- ============================================================================
-- Smart Blood Donor Finder - Module 2 Verification Queries
-- Run after schema.sql and seed.sql to verify relationships and index usage.
-- ============================================================================

USE smart_blood_donor;

-- 1. List all tables in smart_blood_donor
SHOW TABLES;

-- 2. Verify foreign key constraints across all tables
SELECT
    TABLE_NAME,
    CONSTRAINT_NAME,
    COLUMN_NAME,
    REFERENCED_TABLE_NAME,
    REFERENCED_COLUMN_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = 'smart_blood_donor'
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, CONSTRAINT_NAME;

-- 3. Example indexed candidate pre-filter query for A+ blood request
--    (Only fetches compatible, available, verified donors instead of full table scan)
EXPLAIN
SELECT
    d.donor_id,
    u.name,
    d.blood_group,
    d.latitude,
    d.longitude,
    d.last_donation_date
FROM donors d
INNER JOIN users u ON d.user_id = u.user_id
WHERE d.blood_group IN ('O-', 'O+', 'A-', 'A+')
  AND d.availability_status = 'AVAILABLE'
  AND d.verification_status = 'VERIFIED';

SELECT
    d.donor_id,
    u.name,
    d.blood_group,
    d.latitude,
    d.longitude,
    d.last_donation_date
FROM donors d
INNER JOIN users u ON d.user_id = u.user_id
WHERE d.blood_group IN ('O-', 'O+', 'A-', 'A+')
  AND d.availability_status = 'AVAILABLE'
  AND d.verification_status = 'VERIFIED';

-- 4. Verify request -> hospital -> notification -> pending donation join
SELECT
    br.request_id,
    h.hospital_name,
    br.required_blood_group,
    br.urgency_level,
    br.request_status,
    u.name AS donor_name,
    dn.notification_status,
    don.donation_status
FROM blood_requests br
INNER JOIN hospitals h ON br.hospital_id = h.hospital_id
LEFT JOIN donor_notifications dn ON br.request_id = dn.request_id
LEFT JOIN donors d ON dn.donor_id = d.donor_id
LEFT JOIN users u ON d.user_id = u.user_id
LEFT JOIN donations don ON don.request_id = br.request_id AND don.donor_id = d.donor_id;
