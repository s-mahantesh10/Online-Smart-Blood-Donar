-- ============================================================================
-- Migration 002: Intelligent Emergency Donor Matching & Automatic Escalation
-- Compatible with MySQL 8.0+ / 9.x
-- ============================================================================

USE smart_blood_donor;

ALTER TABLE blood_requests
    MODIFY COLUMN hospital_id INT UNSIGNED NULL,
    MODIFY COLUMN request_status ENUM('PENDING', 'MATCHING', 'IN_PROGRESS', 'FULFILLED', 'CANCELLED', 'EXPIRED')
        NOT NULL DEFAULT 'MATCHING',
    ADD COLUMN required_by DATETIME NULL AFTER urgency_level,
    ADD COLUMN custom_hospital_name VARCHAR(160) NULL AFTER hospital_id,
    ADD COLUMN custom_hospital_address VARCHAR(255) NULL AFTER custom_hospital_name,
    ADD COLUMN custom_latitude DECIMAL(9, 6) NULL AFTER custom_hospital_address,
    ADD COLUMN custom_longitude DECIMAL(9, 6) NULL AFTER custom_latitude,
    ADD COLUMN auto_escalate TINYINT(1) NOT NULL DEFAULT 1 AFTER request_status,
    ADD COLUMN current_radius_km INT UNSIGNED NOT NULL DEFAULT 5 AFTER auto_escalate,
    ADD COLUMN escalation_stage INT UNSIGNED NOT NULL DEFAULT 1 AFTER current_radius_km,
    ADD COLUMN escalation_status ENUM(
        'ACTIVE_5KM',
        'EXPANDED_10KM',
        'EXPANDED_20KM',
        'ESCALATED_ADMIN_BLOODBANK',
        'DONOR_RESPONDED',
        'FULFILLED',
        'CANCELLED',
        'EXPIRED'
    ) NOT NULL DEFAULT 'ACTIVE_5KM' AFTER escalation_stage,
    ADD COLUMN wait_seconds_per_stage INT UNSIGNED NOT NULL DEFAULT 45 AFTER escalation_status,
    ADD COLUMN last_escalated_at TIMESTAMP NULL AFTER wait_seconds_per_stage,
    ADD COLUMN next_escalation_at TIMESTAMP NULL AFTER last_escalated_at;

CREATE INDEX idx_requests_escalation_due
    ON blood_requests (auto_escalate, escalation_status, next_escalation_at);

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
