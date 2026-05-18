USE flood_monitoring;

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
