const env = require("../config/env");

function requireDeviceIngestToken(req, res, next) {
  if (!env.deviceIngestToken) return next();
  const token = req.get("x-device-token");
  if (token !== env.deviceIngestToken) {
    return res.status(401).json({ error: "Invalid device ingest token" });
  }
  next();
}

module.exports = { requireDeviceIngestToken };
