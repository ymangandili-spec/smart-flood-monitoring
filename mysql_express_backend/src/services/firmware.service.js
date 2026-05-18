const path = require("path");
const db = require("../config/db");
const env = require("../config/env");

function versionParts(version) {
  return String(version)
    .split(".")
    .map((part) => Number.parseInt(part, 10) || 0);
}

function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  const max = Math.max(a.length, b.length);
  for (let index = 0; index < max; index += 1) {
    const delta = (a[index] || 0) - (b[index] || 0);
    if (delta !== 0) return delta;
  }
  return 0;
}

async function latestFirmware(deviceType = "esp32-flood-sensor") {
  const [rows] = await db.execute(
    `SELECT id, version, device_type, original_name, file_name, checksum_sha256,
            release_notes, is_active, created_at
     FROM firmware_versions
     WHERE device_type = ? AND is_active = TRUE
     ORDER BY created_at DESC, id DESC
     LIMIT 1`,
    [deviceType],
  );
  const firmware = rows[0];
  if (!firmware) return null;
  return {
    ...firmware,
    download_url: `${env.firmwareDownloadBaseUrl}/api/firmware/${firmware.id}/download`,
  };
}

async function listFirmware() {
  const [rows] = await db.execute(
    `SELECT id, version, device_type, original_name, checksum_sha256,
            release_notes, is_active, created_at
     FROM firmware_versions
     ORDER BY created_at DESC, id DESC`,
  );
  return rows;
}

async function createFirmware({ version, deviceType, releaseNotes, file, checksum }) {
  const [result] = await db.execute(
    `INSERT INTO firmware_versions (
      version, device_type, original_name, file_name, file_path, checksum_sha256,
      release_notes, is_active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, TRUE)`,
    [
      version,
      deviceType,
      file.originalname,
      file.filename,
      file.path,
      checksum,
      releaseNotes || null,
    ],
  );
  return result.insertId;
}

async function getById(id) {
  const [rows] = await db.execute(
    "SELECT * FROM firmware_versions WHERE id = ? LIMIT 1",
    [id],
  );
  return rows[0] || null;
}

module.exports = {
  compareVersions,
  latestFirmware,
  listFirmware,
  createFirmware,
  getById,
};
