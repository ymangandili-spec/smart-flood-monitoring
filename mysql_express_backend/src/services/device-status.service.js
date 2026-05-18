const db = require("../config/db");
const realtimeService = require("./realtime.service");

const OFFLINE_CHECK_INTERVAL_MS = 15000;
let intervalId = null;

async function markStaleDevicesOffline() {
  const [rows] = await db.execute(`
    SELECT id, binding_code
    FROM devices
    WHERE device_status <> 'OFFLINE'
      AND (last_seen IS NULL OR last_seen < NOW() - INTERVAL 60 SECOND)
  `);

  if (!rows.length) return;

  await db.execute(`
    UPDATE devices
    SET device_status = 'OFFLINE'
    WHERE device_status <> 'OFFLINE'
      AND (last_seen IS NULL OR last_seen < NOW() - INTERVAL 60 SECOND)
  `);

  rows.forEach((device) => {
    realtimeService.emitDeviceStatus({
      id: device.id,
      binding_code: device.binding_code,
      device_status: "OFFLINE",
    });
  });
}

function startOfflineChecker() {
  if (intervalId) return intervalId;
  markStaleDevicesOffline().catch((error) => {
    console.error("Initial offline check failed:", error.message);
  });
  intervalId = setInterval(() => {
    markStaleDevicesOffline().catch((error) => {
      console.error("Offline check failed:", error.message);
    });
  }, OFFLINE_CHECK_INTERVAL_MS);
  return intervalId;
}

module.exports = {
  startOfflineChecker,
  markStaleDevicesOffline,
};
