const db = require("../config/db");

async function getAlerts(req, res, next) {
  try {
    const [rows] = await db.execute(
      `
      SELECT
        alerts.*,
        devices.sensor_name,
        devices.location
      FROM alerts
      JOIN devices ON devices.id = alerts.device_id
      ORDER BY alerts.created_at DESC
      LIMIT 100
      `,
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAlerts,
};

