const db = require("../config/db");
const deviceService = require("./device.service");
const alertService = require("./alert.service");
const realtimeService = require("./realtime.service");

async function ingestReading(payload) {
  const device = await deviceService.findByBindingCode(payload.binding_code);
  if (!device) {
    const error = new Error("Unknown binding code");
    error.statusCode = 404;
    throw error;
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [readingResult] = await connection.execute(
      `
      INSERT INTO readings (
        device_id,
        distance_cm,
        water_depth_cm,
        water_level,
        status
      )
      VALUES (?, ?, ?, ?, ?)
      `,
      [
        device.id,
        payload.distance_cm,
        payload.water_depth_cm,
        payload.water_level,
        payload.status,
      ],
    );

    await deviceService.markOnline(device.id, connection);
    const alert = await alertService.createAlertForReading(
      connection,
      device,
      payload.status,
    );

    await connection.commit();

    const result = {
      reading_id: readingResult.insertId,
      device_id: device.id,
      device_status: "ONLINE",
      alert,
    };

    realtimeService.emitReading({
      reading_id: readingResult.insertId,
      device_id: device.id,
      binding_code: device.binding_code,
      sensor_name: device.sensor_name,
      location: device.location,
      distance_cm: Number(payload.distance_cm),
      water_depth_cm: Number(payload.water_depth_cm),
      water_level: Number(payload.water_level),
      status: payload.status,
      created_at: new Date().toISOString(),
    });
    realtimeService.emitDevice({
      id: device.id,
      binding_code: device.binding_code,
      sensor_name: device.sensor_name,
      location: device.location,
      device_status: "ONLINE",
      last_seen: new Date().toISOString(),
    });
    if (alert) {
      realtimeService.emitAlert({
        ...alert,
        device_id: device.id,
        binding_code: device.binding_code,
        sensor_name: device.sensor_name,
        location: device.location,
      });
    }

    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function listReadings(limit = 100) {
  const safeLimit = Number.parseInt(limit, 10) || 100;
  const [rows] = await db.query(
    `
    SELECT
      readings.*,
      devices.sensor_name,
      devices.location
    FROM readings
    JOIN devices ON devices.id = readings.device_id
    ORDER BY readings.created_at DESC
    LIMIT ?
    `,
    [safeLimit],
  );
  return rows;
}

module.exports = {
  ingestReading,
  listReadings,
};
