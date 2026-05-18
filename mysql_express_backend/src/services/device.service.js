const db = require("../config/db");

async function findByBindingCode(bindingCode) {
  const [rows] = await db.execute(
    "SELECT * FROM devices WHERE binding_code = ? LIMIT 1",
    [bindingCode],
  );
  return rows[0] || null;
}

async function markOnline(deviceId, connection) {
  await connection.execute(
    `
    UPDATE devices
    SET device_status = 'ONLINE',
        last_seen = NOW()
    WHERE id = ?
    `,
    [deviceId],
  );
}

async function listDevices() {
  const [rows] = await db.execute(
    `
    SELECT
      id,
      id AS sensor_id,
      sensor_name,
      location,
      binding_code,
      CASE
        WHEN last_seen IS NULL OR last_seen < NOW() - INTERVAL 60 SECOND THEN 'OFFLINE'
        ELSE 'ONLINE'
      END AS device_status,
      CASE
        WHEN is_active = FALSE THEN 'inactive'
        WHEN last_seen IS NULL THEN 'pending'
        ELSE 'bound'
      END AS status,
      latitude,
      longitude,
      warning_level,
      critical_level,
      is_active,
      last_seen,
      created_at,
      updated_at
    FROM devices
    ORDER BY sensor_name
    `,
  );
  return rows.map((row) => ({
    ...row,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    warning_level: Number(row.warning_level),
    critical_level: Number(row.critical_level),
  }));
}

module.exports = {
  findByBindingCode,
  markOnline,
  listDevices,
};
