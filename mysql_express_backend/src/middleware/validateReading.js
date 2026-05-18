const ALLOWED_STATUSES = new Set(["SAFE", "WARNING", "DANGER"]);
const BINDING_CODE_PATTERN = /^FS-\d{4}$/;

function validateReading(req, res, next) {
  const {
    binding_code,
    distance_cm,
    water_depth_cm,
    water_level,
    status,
  } = req.body || {};

  if (!binding_code || !BINDING_CODE_PATTERN.test(binding_code)) {
    return res.status(400).json({
      ok: false,
      error: "binding_code is required and must match FS-0000 format",
    });
  }

  if (![distance_cm, water_depth_cm, water_level].every(Number.isFinite)) {
    return res.status(400).json({
      ok: false,
      error: "distance_cm, water_depth_cm, and water_level must be numbers",
    });
  }

  if ([distance_cm, water_depth_cm, water_level].some((value) => value < 0)) {
    return res.status(400).json({
      ok: false,
      error: "reading values cannot be negative",
    });
  }

  if (!ALLOWED_STATUSES.has(status)) {
    return res.status(400).json({
      ok: false,
      error: "status must be SAFE, WARNING, or DANGER",
    });
  }

  next();
}

module.exports = validateReading;

