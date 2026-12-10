-- ============================================================================
-- Smart Blood Donor Finder - MySQL Database Schema (Module 2)
-- Target DBMS: MySQL 8.0+ / 9.x
-- ============================================================================

CREATE DATABASE IF NOT EXISTS smart_blood_donor
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_blood_donor;

-- ============================================================================
-- 1. users: Stores authentication credentials and role metadata
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
    user_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(191) NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    role ENUM('DONOR', 'PATIENT', 'HOSPITAL', 'ADMIN') NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_users_email UNIQUE (email),
    INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- ============================================================================
-- 2. donors: Stores donor clinical metadata, location, and availability
-- ============================================================================
CREATE TABLE IF NOT EXISTS donors (
    donor_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    blood_group ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NOT NULL,
    latitude DECIMAL(9, 6) NOT NULL,
    longitude DECIMAL(9, 6) NOT NULL,
    availability_status ENUM('AVAILABLE', 'UNAVAILABLE', 'COOLDOWN') NOT NULL DEFAULT 'AVAILABLE',
    last_donation_date DATE NULL,
    verification_status ENUM('PENDING', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'PENDING',

    CONSTRAINT uq_donors_user_id UNIQUE (user_id),
    CONSTRAINT fk_donors_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT chk_donor_latitude CHECK (latitude BETWEEN -90.000000 AND 90.000000),
    CONSTRAINT chk_donor_longitude CHECK (longitude BETWEEN -180.000000 AND 180.000000),

    -- Composite index for efficient candidate pre-filtering in SQL before Java DSA ranking
    INDEX idx_donors_match_filter (blood_group, availability_status, verification_status),
    INDEX idx_donors_coords (latitude, longitude)
) ENGINE=InnoDB;

-- ============================================================================
-- 3. hospitals: Stores verified hospital locations and optional staff account link
-- ============================================================================
CREATE TABLE IF NOT EXISTS hospitals (
    hospital_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNSIGNED NULL,
    hospital_name VARCHAR(160) NOT NULL,
    address VARCHAR(255) NOT NULL,
    latitude DECIMAL(9, 6) NOT NULL,
    longitude DECIMAL(9, 6) NOT NULL,
    contact_number VARCHAR(20) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_hospitals_user_id UNIQUE (user_id),
    CONSTRAINT fk_hospitals_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT chk_hospital_latitude CHECK (latitude BETWEEN -90.000000 AND 90.000000),
    CONSTRAINT chk_hospital_longitude CHECK (longitude BETWEEN -180.000000 AND 180.000000),

    INDEX idx_hospitals_name (hospital_name),
    INDEX idx_hospitals_coords (latitude, longitude)
) ENGINE=InnoDB;

-- ============================================================================
-- 4. blood_requests: Tracks emergency & scheduled blood requests
-- ============================================================================
CREATE TABLE IF NOT EXISTS blood_requests (
    request_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    patient_id INT UNSIGNED NOT NULL,
    hospital_id INT UNSIGNED NULL,
    custom_hospital_name VARCHAR(160) NULL,
    custom_hospital_address VARCHAR(255) NULL,
    custom_latitude DECIMAL(9, 6) NULL,
    custom_longitude DECIMAL(9, 6) NULL,
    required_blood_group ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NOT NULL,
    units_required INT UNSIGNED NOT NULL,
    urgency_level ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    required_by DATETIME NULL,
    request_status ENUM('PENDING', 'MATCHING', 'IN_PROGRESS', 'FULFILLED', 'CANCELLED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
    auto_escalate TINYINT(1) NOT NULL DEFAULT 1,
    current_radius_km INT UNSIGNED NOT NULL DEFAULT 5,
    escalation_stage INT UNSIGNED NOT NULL DEFAULT 1,
    escalation_status ENUM(
        'ACTIVE_5KM',
        'EXPANDED_10KM',
        'EXPANDED_20KM',
        'ESCALATED_ADMIN_BLOODBANK',
        'DONOR_RESPONDED',
        'FULFILLED',
        'CANCELLED',
        'EXPIRED'
    ) NOT NULL DEFAULT 'ACTIVE_5KM',
    wait_seconds_per_stage INT UNSIGNED NOT NULL DEFAULT 45,
    last_escalated_at TIMESTAMP NULL,
    next_escalation_at TIMESTAMP NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_requests_patient
        FOREIGN KEY (patient_id) REFERENCES users(user_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_requests_hospital
        FOREIGN KEY (hospital_id) REFERENCES hospitals(hospital_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT chk_units_required CHECK (units_required > 0 AND units_required <= 20),

    INDEX idx_requests_status_urgency (request_status, urgency_level, created_at),
    INDEX idx_requests_escalation_due (auto_escalate, escalation_status, next_escalation_at),
    INDEX idx_requests_patient (patient_id),
    INDEX idx_requests_hospital (hospital_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 4b. request_tracking_events: Audit timeline for escalation & donor status
-- ============================================================================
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
) ENGINE=InnoDB;

-- ============================================================================
-- 5. donations: Tracks donor commitments and clinical verification status
-- Note: Accepting a request creates an ACCEPTED_PENDING_SCREENING record;
--       it is NOT marked COMPLETED until verified by blood-bank/hospital staff.
-- ============================================================================
CREATE TABLE IF NOT EXISTS donations (
    donation_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    donor_id INT UNSIGNED NOT NULL,
    request_id INT UNSIGNED NOT NULL,
    donation_date DATETIME NULL,
    donation_status ENUM('ACCEPTED_PENDING_SCREENING', 'COMPLETED', 'DEFERRED', 'CANCELLED')
        NOT NULL DEFAULT 'ACCEPTED_PENDING_SCREENING',

    CONSTRAINT uq_donation_donor_request UNIQUE (donor_id, request_id),
    CONSTRAINT fk_donations_donor
        FOREIGN KEY (donor_id) REFERENCES donors(donor_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_donations_request
        FOREIGN KEY (request_id) REFERENCES blood_requests(request_id)
        ON DELETE CASCADE ON UPDATE CASCADE,

    INDEX idx_donations_donor_status (donor_id, donation_status),
    INDEX idx_donations_request (request_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 6. donor_notifications: Tracks outreach sent to ranked donor candidates
-- ============================================================================
CREATE TABLE IF NOT EXISTS donor_notifications (
    notification_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    donor_id INT UNSIGNED NOT NULL,
    request_id INT UNSIGNED NOT NULL,
    notification_status ENUM('SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED') NOT NULL DEFAULT 'SENT',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_notification_donor_request UNIQUE (donor_id, request_id),
    CONSTRAINT fk_notifications_donor
        FOREIGN KEY (donor_id) REFERENCES donors(donor_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_notifications_request
        FOREIGN KEY (request_id) REFERENCES blood_requests(request_id)
        ON DELETE CASCADE ON UPDATE CASCADE,

    INDEX idx_notifications_donor_status (donor_id, notification_status),
    INDEX idx_notifications_request (request_id)
) ENGINE=InnoDB;

-- ============================================================================
-- 7. Supporting Road Network Tables (Graph Vertices & Weighted Edges for Dijkstra)
-- ============================================================================
CREATE TABLE IF NOT EXISTS road_nodes (
    node_id VARCHAR(64) PRIMARY KEY,
    node_name VARCHAR(120) NOT NULL,
    node_type ENUM('INTERSECTION', 'HOSPITAL', 'AREA') NOT NULL DEFAULT 'INTERSECTION',
    hospital_id INT UNSIGNED NULL,
    latitude DECIMAL(9, 6) NOT NULL,
    longitude DECIMAL(9, 6) NOT NULL,

    CONSTRAINT fk_road_nodes_hospital
        FOREIGN KEY (hospital_id) REFERENCES hospitals(hospital_id)
        ON DELETE SET NULL ON UPDATE CASCADE,
    INDEX idx_road_nodes_coords (latitude, longitude),
    INDEX idx_road_nodes_hospital (hospital_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS road_edges (
    edge_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    source_node_id VARCHAR(64) NOT NULL,
    target_node_id VARCHAR(64) NOT NULL,
    distance_km DECIMAL(8, 3) NOT NULL,
    road_name VARCHAR(120) NOT NULL,
    is_bidirectional TINYINT(1) NOT NULL DEFAULT 1,

    CONSTRAINT fk_edges_source
        FOREIGN KEY (source_node_id) REFERENCES road_nodes(node_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_edges_target
        FOREIGN KEY (target_node_id) REFERENCES road_nodes(node_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT chk_edge_distance CHECK (distance_km > 0),
    CONSTRAINT uq_edge_pair UNIQUE (source_node_id, target_node_id),

    INDEX idx_edges_source (source_node_id),
    INDEX idx_edges_target (target_node_id)
) ENGINE=InnoDB;
