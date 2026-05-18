CREATE DATABASE IF NOT EXISTS flood_monitoring
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE flood_monitoring;

CREATE TABLE IF NOT EXISTS devices (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  sensor_name VARCHAR(120) NOT NULL,
  location VARCHAR(255) NOT NULL,
  binding_code VARCHAR(20) NOT NULL,
  device_status ENUM('ONLINE', 'OFFLINE', 'INACTIVE') NOT NULL DEFAULT 'OFFLINE',
  last_seen DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_devices_binding_code (binding_code),
  KEY idx_devices_status_last_seen (device_status, last_seen)
);

CREATE TABLE IF NOT EXISTS readings (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  device_id BIGINT UNSIGNED NOT NULL,
  distance_cm DECIMAL(8,2) NOT NULL,
  water_depth_cm DECIMAL(8,2) NOT NULL,
  water_level DECIMAL(8,2) NOT NULL,
  status ENUM('SAFE', 'WARNING', 'DANGER') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_readings_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  KEY idx_readings_device_created (device_id, created_at),
  KEY idx_readings_status_created (status, created_at)
);

CREATE TABLE IF NOT EXISTS alerts (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  device_id BIGINT UNSIGNED NOT NULL,
  alert_type ENUM('WARNING', 'DANGER') NOT NULL,
  message VARCHAR(255) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_alerts_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  KEY idx_alerts_device_created (device_id, created_at),
  KEY idx_alerts_read_created (is_read, created_at)
);

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN') NOT NULL DEFAULT 'ADMIN',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
);

CREATE TABLE IF NOT EXISTS sms_logs (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  device_id BIGINT UNSIGNED NOT NULL,
  phone_number VARCHAR(30) NOT NULL,
  message VARCHAR(255) NOT NULL,
  send_status ENUM('PENDING', 'SENT', 'FAILED') NOT NULL DEFAULT 'PENDING',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sms_logs_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  KEY idx_sms_logs_device_created (device_id, created_at),
  KEY idx_sms_logs_status_created (send_status, created_at)
);

CREATE TABLE IF NOT EXISTS firmware_versions (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  version VARCHAR(32) NOT NULL,
  device_type VARCHAR(80) NOT NULL DEFAULT 'esp32-flood-sensor',
  original_name VARCHAR(255) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  checksum_sha256 CHAR(64) NOT NULL,
  release_notes TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_firmware_device_version (device_type, version),
  KEY idx_firmware_device_active_created (device_type, is_active, created_at)
);

CREATE TABLE IF NOT EXISTS hourly_reading_rollups (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  device_id BIGINT UNSIGNED NOT NULL,
  bucket_start DATETIME NOT NULL,
  reading_count INT UNSIGNED NOT NULL,
  min_water_level DECIMAL(8,2) NOT NULL,
  avg_water_level DECIMAL(8,2) NOT NULL,
  max_water_level DECIMAL(8,2) NOT NULL,
  max_status ENUM('SAFE', 'WARNING', 'DANGER') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_hourly_rollups_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  UNIQUE KEY uq_hourly_rollups_device_bucket (device_id, bucket_start),
  KEY idx_hourly_rollups_bucket (bucket_start)
);

CREATE TABLE IF NOT EXISTS prediction_runs (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  device_id BIGINT UNSIGNED NOT NULL,
  model_version VARCHAR(80) NOT NULL,
  predicted_for DATETIME NOT NULL,
  predicted_water_level DECIMAL(8,2) NOT NULL,
  predicted_status ENUM('SAFE', 'WARNING', 'DANGER') NOT NULL,
  confidence DECIMAL(5,4) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_prediction_runs_device
    FOREIGN KEY (device_id) REFERENCES devices(id)
    ON DELETE CASCADE,
  KEY idx_prediction_runs_device_time (device_id, predicted_for),
  KEY idx_prediction_runs_created (created_at)
);
