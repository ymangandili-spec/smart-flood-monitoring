const db = require("../config/db");

async function getOverview() {
  const [sensors] = await db.execute(`
    SELECT
      d.id,
      d.sensor_name AS name,
      d.location,
      d.latitude,
      d.longitude,
      d.warning_level,
      d.critical_level,
      d.is_active,
      CASE
        WHEN d.last_seen IS NULL OR d.last_seen < NOW() - INTERVAL 60 SECOND THEN 'OFFLINE'
        ELSE 'ONLINE'
      END AS device_status,
      latest.water_level,
      latest.created_at AS recorded_at
    FROM devices d
    JOIN readings latest ON latest.id = (
      SELECT r.id
      FROM readings r
      WHERE r.device_id = d.id
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT 1
    )
    WHERE d.is_active = TRUE
    ORDER BY d.id
  `);
  const [alerts] = await db.execute(`
    SELECT
      a.id,
      a.device_id AS sensor_id,
      LOWER(a.alert_type) AS severity,
      a.message,
      a.created_at,
      d.sensor_name,
      d.location
    FROM alerts a
    JOIN devices d ON d.id = a.device_id
    WHERE d.is_active = TRUE
    ORDER BY a.created_at DESC, a.id DESC
    LIMIT 5
  `);
  return {
    sensors: sensors.map((sensor) => ({
      ...sensor,
      latitude: Number(sensor.latitude),
      longitude: Number(sensor.longitude),
      warning_level: Number(sensor.warning_level),
      critical_level: Number(sensor.critical_level),
      water_level: Number(sensor.water_level),
    })),
    alerts,
  };
}

async function getHistory() {
  const [rows] = await db.execute(`
    SELECT sensor_id, sensor_name, water_level, recorded_at
    FROM (
      SELECT
        r.device_id AS sensor_id,
        d.sensor_name,
        r.water_level,
        r.created_at AS recorded_at,
        ROW_NUMBER() OVER (
          PARTITION BY r.device_id
          ORDER BY r.created_at DESC, r.id DESC
        ) AS rn
      FROM readings r
      JOIN devices d ON d.id = r.device_id
      WHERE d.is_active = TRUE
    ) ranked
    WHERE rn <= 12
    ORDER BY sensor_id, recorded_at
  `);
  return rows.map((row) => ({
    ...row,
    water_level: Number(row.water_level),
  }));
}

module.exports = { getOverview, getHistory };
