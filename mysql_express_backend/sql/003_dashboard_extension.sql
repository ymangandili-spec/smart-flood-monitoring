USE flood_monitoring;

ALTER TABLE devices
  ADD COLUMN latitude DECIMAL(10,7) NOT NULL DEFAULT 0 AFTER location,
  ADD COLUMN longitude DECIMAL(10,7) NOT NULL DEFAULT 0 AFTER latitude,
  ADD COLUMN warning_level DECIMAL(8,2) NOT NULL DEFAULT 0.50 AFTER longitude,
  ADD COLUMN critical_level DECIMAL(8,2) NOT NULL DEFAULT 1.00 AFTER warning_level,
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE AFTER critical_level;

CREATE TABLE IF NOT EXISTS evacuation_centers (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  address VARCHAR(255) NOT NULL,
  latitude DECIMAL(10,7) NOT NULL,
  longitude DECIMAL(10,7) NOT NULL,
  capacity INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS routes (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  from_area VARCHAR(255) NOT NULL,
  to_center_id BIGINT UNSIGNED NOT NULL,
  instructions TEXT NOT NULL,
  status ENUM('open', 'caution', 'closed') NOT NULL DEFAULT 'open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_routes_center FOREIGN KEY (to_center_id)
    REFERENCES evacuation_centers(id)
    ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS residents (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  full_name VARCHAR(160) NOT NULL,
  contact_number VARCHAR(40) NOT NULL,
  barangay VARCHAR(160) NOT NULL,
  address VARCHAR(255) NOT NULL,
  household_size INT UNSIGNED NOT NULL DEFAULT 1,
  senior_count INT UNSIGNED NOT NULL DEFAULT 0,
  child_count INT UNSIGNED NOT NULL DEFAULT 0,
  pwd_count INT UNSIGNED NOT NULL DEFAULT 0,
  pregnant_count INT UNSIGNED NOT NULL DEFAULT 0,
  risk_level ENUM('safe', 'warning', 'high') NOT NULL DEFAULT 'safe',
  evacuation_status ENUM('not_evacuated', 'contacted', 'evacuated', 'needs_assistance') NOT NULL DEFAULT 'not_evacuated',
  assigned_center_id BIGINT UNSIGNED NULL,
  emergency_contact VARCHAR(160) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_residents_center FOREIGN KEY (assigned_center_id)
    REFERENCES evacuation_centers(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  resident_id BIGINT UNSIGNED NOT NULL,
  alert_id BIGINT UNSIGNED NOT NULL,
  message VARCHAR(255) NOT NULL,
  delivery_status ENUM('queued', 'sent', 'failed') NOT NULL DEFAULT 'queued',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notifications_resident FOREIGN KEY (resident_id)
    REFERENCES residents(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_notifications_alert FOREIGN KEY (alert_id)
    REFERENCES alerts(id)
    ON DELETE CASCADE
);

UPDATE devices
SET
  latitude = CASE binding_code WHEN 'FS-0001' THEN 7.0521000 WHEN 'FS-0002' THEN 7.0444000 ELSE latitude END,
  longitude = CASE binding_code WHEN 'FS-0001' THEN 124.6721000 WHEN 'FS-0002' THEN 124.6890000 ELSE longitude END,
  warning_level = CASE binding_code WHEN 'FS-0001' THEN 0.50 WHEN 'FS-0002' THEN 1.40 ELSE warning_level END,
  critical_level = CASE binding_code WHEN 'FS-0001' THEN 1.00 WHEN 'FS-0002' THEN 2.00 ELSE critical_level END;

INSERT INTO evacuation_centers (name, address, latitude, longitude, capacity)
SELECT *
FROM (
  SELECT 'Pikit Central School', 'Poblacion, Pikit', 7.0507000, 124.6751000, 450
  UNION ALL SELECT 'Municipal Gymnasium', 'Municipal Compound, Pikit', 7.0518000, 124.6737000, 600
  UNION ALL SELECT 'Fort Pikit Covered Court', 'Fort Pikit, Pikit', 7.0376000, 124.6797000, 300
) seed
WHERE NOT EXISTS (SELECT 1 FROM evacuation_centers);

INSERT INTO routes (name, from_area, to_center_id, instructions, status)
SELECT 'Riverside Route A', 'Barangay Riverside', 1,
       'Proceed to Maharlika Highway, turn east at the public market, continue to Pikit Central School.', 'open'
WHERE NOT EXISTS (SELECT 1 FROM routes);

INSERT INTO routes (name, from_area, to_center_id, instructions, status)
SELECT 'Bridge Route C', 'National Highway Bridge', 2,
       'Move north along the highway shoulder and enter the Municipal Compound gate.', 'open'
WHERE NOT EXISTS (SELECT 1 FROM routes WHERE name = 'Bridge Route C');
