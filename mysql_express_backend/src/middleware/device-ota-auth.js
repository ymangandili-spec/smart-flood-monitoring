const env = require("../config/env");

function requireDeviceOtaToken(req, res, next) {
  if (!env.deviceOtaToken) return next();
  const token = req.get("x-device-token") || req.query.token;
  if (token !== env.deviceOtaToken) {
    return res.status(401).json({ error: "Invalid device OTA token" });
  }
  next();
}

module.exports = { requireDeviceOtaToken };
