-- ============================================================================
-- Smart Blood Donor Finder - Sample Seed Data (Module 2)
-- Run AFTER schema.sql to verify foreign keys, constraints, and indexed queries.
-- Note: Sample password hashes are placeholder bcrypt strings for schema testing;
--       real user passwords will be hashed by Node.js bcrypt in Modules 5 & 8.
-- ============================================================================

USE smart_blood_donor;

-- 1. Sample Users (1 Admin, 1 Hospital Staff, 1 Patient, 3 Donors)
INSERT IGNORE INTO users (user_id, name, email, password, phone, role) VALUES
(1, 'System Admin', 'admin@smartblood.local', '$2b$10$samplePlaceholderHashForSchemaTest00000000000000000001', '+91-9000000001', 'ADMIN'),
(2, 'City General Blood Bank', 'hospital@smartblood.local', '$2b$10$samplePlaceholderHashForSchemaTest00000000000000000002', '+91-9000000002', 'HOSPITAL'),
(3, 'Aarav Sharma', 'patient@smartblood.local', '$2b$10$samplePlaceholderHashForSchemaTest00000000000000000003', '+91-9000000003', 'PATIENT'),
(4, 'Priya Nair', 'donor.one@smartblood.local', '$2b$10$samplePlaceholderHashForSchemaTest00000000000000000004', '+91-9000000004', 'DONOR'),
(5, 'Rohan Verma', 'donor.two@smartblood.local', '$2b$10$samplePlaceholderHashForSchemaTest00000000000000000005', '+91-9000000005', 'DONOR'),
(6, 'Meera Iyer', 'donor.three@smartblood.local', '$2b$10$samplePlaceholderHashForSchemaTest00000000000000000006', '+91-9000000006', 'DONOR');

-- 2. Sample Donors
INSERT IGNORE INTO donors (donor_id, user_id, blood_group, latitude, longitude, availability_status, last_donation_date, verification_status) VALUES
(1, 4, 'O-', 12.975600, 77.606600, 'AVAILABLE', '2026-06-15', 'VERIFIED'),
(2, 5, 'A+', 12.935200, 77.624500, 'AVAILABLE', '2026-08-01', 'VERIFIED'),
(3, 6, 'B+', 12.961100, 77.638700, 'COOLDOWN', '2026-11-20', 'VERIFIED');

-- 3. Sample Hospitals
INSERT IGNORE INTO hospitals (hospital_id, user_id, hospital_name, address, latitude, longitude, contact_number) VALUES
(1, 2, 'City General Hospital', 'MG Road, Central Medical District', 12.971600, 77.594600, '+91-80-22221111'),
(2, NULL, 'St. Jude Emergency Care', 'Indiranagar 100ft Road', 12.978400, 77.640800, '+91-80-22223333');

-- 4. Sample Blood Request
INSERT IGNORE INTO blood_requests (request_id, patient_id, hospital_id, required_blood_group, units_required, urgency_level, request_status) VALUES
(1, 3, 1, 'A+', 2, 'CRITICAL', 'MATCHING');

-- 5. Sample Notification & Pending Donation (not auto-confirmed!)
INSERT IGNORE INTO donor_notifications (notification_id, donor_id, request_id, notification_status) VALUES
(1, 1, 1, 'ACCEPTED'),
(2, 2, 1, 'SENT');

INSERT IGNORE INTO donations (donation_id, donor_id, request_id, donation_date, donation_status) VALUES
(1, 1, 1, NULL, 'ACCEPTED_PENDING_SCREENING');

INSERT IGNORE INTO request_tracking_events (event_id, request_id, stage, radius_km, event_type, message) VALUES
(1, 1, 1, 5, 'REQUEST_CREATED', 'Sample critical A+ request submitted at City General Hospital (5 km radius).'),
(2, 1, 1, 5, 'DONOR_ACCEPTED', 'Verified Donor #1 (O-) accepted request #1 for hospital clinical screening.');

-- 6. Sample City Road Network (Vertices & Weighted Edges for Dijkstra)
INSERT IGNORE INTO road_nodes (node_id, node_name, node_type, hospital_id, latitude, longitude) VALUES
('HOSP_1', 'City General Hospital', 'HOSPITAL', 1, 12.971600, 77.594600),
('HOSP_2', 'St. Jude Emergency Care', 'HOSPITAL', 2, 12.978400, 77.640800),
('AREA_MG', 'MG Road Junction', 'INTERSECTION', NULL, 12.975600, 77.606600),
('AREA_TRINITY', 'Trinity Circle', 'INTERSECTION', NULL, 12.973100, 77.619900),
('AREA_KOR', 'Koramangala Hub', 'AREA', NULL, 12.935200, 77.624500),
('AREA_DOM', 'Domlur Flyover', 'INTERSECTION', NULL, 12.961100, 77.638700);

INSERT IGNORE INTO road_edges (source_node_id, target_node_id, distance_km, road_name, is_bidirectional) VALUES
('HOSP_1', 'AREA_MG', 1.450, 'MG Road West', 1),
('AREA_MG', 'AREA_TRINITY', 1.550, 'MG Road East', 1),
('AREA_TRINITY', 'AREA_DOM', 2.400, 'Old Airport Road', 1),
('AREA_DOM', 'HOSP_2', 1.950, '100ft Road North', 1),
('AREA_TRINITY', 'AREA_KOR', 4.300, 'Inner Ring Road South', 1),
('AREA_DOM', 'AREA_KOR', 3.400, 'Intermediate Ring Road', 1),
('HOSP_1', 'AREA_KOR', 5.200, 'Richmond-Hosur Corridor', 1);
