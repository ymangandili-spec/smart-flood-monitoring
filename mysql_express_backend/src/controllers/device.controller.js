const deviceService = require("../services/device.service");
const db = require("../config/db");

async function generateBindingCode() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const bindingCode = `FS-${Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, "0")}`;
    const existing = await deviceService.findByBindingCode(bindingCode);
    if (!existing) return bindingCode;
  }
  throw new Error("Unable to generate unique binding code");
}

async function getDevices(req, res, next) {
  try {
    const devices = await deviceService.listDevices();
    res.json({ ok: true, data: devices });
  } catch (error) {
    next(error);
  }
}

async function createDevice(req, res, next) {
  try {
    const body = req.body;
    const bindingCode = await generateBindingCode();
    const [result] = await db.execute(
      `INSERT INTO devices (
        sensor_name, location, latitude, longitude, warning_level, critical_level,
        binding_code, device_status, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'OFFLINE', TRUE)`,
      [
        body.sensor_name,
        body.location,
        body.latitude || 0,
        body.longitude || 0,
        body.warning_level || 0.5,
        body.critical_level || 1.0,
        bindingCode,
      ],
    );
    res.status(201).json({
      ok: true,
      sensor_id: result.insertId,
      binding_code: bindingCode,
      status: "pending",
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDevices,
  createDevice,
};
