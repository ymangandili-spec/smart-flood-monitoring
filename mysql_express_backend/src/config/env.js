function bool(value, fallback = false) {
  if (value === undefined) return fallback;
  return String(value).toLowerCase() === "true";
}

function csv(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

module.exports = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT || 3000),
  appBaseUrl: process.env.APP_BASE_URL || "http://127.0.0.1:3000",
  allowedOrigins: csv(process.env.ALLOWED_ORIGINS),
  trustProxy: bool(process.env.TRUST_PROXY),
  forceHttps: bool(process.env.FORCE_HTTPS),
  dbSsl: bool(process.env.DB_SSL),
  jwtSecret: process.env.JWT_SECRET || "development-only-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
  cookieSecure: bool(process.env.COOKIE_SECURE),
  firmwareStorageDir: process.env.FIRMWARE_STORAGE_DIR || "uploads/firmware",
  firmwareDownloadBaseUrl:
    process.env.FIRMWARE_DOWNLOAD_BASE_URL ||
    process.env.APP_BASE_URL ||
    "http://127.0.0.1:3000",
  deviceOtaToken: process.env.DEVICE_OTA_TOKEN || "",
  deviceIngestToken: process.env.DEVICE_INGEST_TOKEN || "",
};
