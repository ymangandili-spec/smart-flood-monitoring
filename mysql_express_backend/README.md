# Smart Flood Monitoring API

Production-oriented backend for an ESP32-based flood monitoring system using Node.js, Express, MySQL, Socket.IO, JWT admin auth, and OTA firmware support.

## Architecture

```text
ESP32 devices
  -> POST /api/readings
  -> Express validation middleware
  -> Reading service
  -> MySQL
  -> Alerts + dashboard APIs
```

## Folder structure

```text
mysql_express_backend/
  scripts/
    create-admin.js
  sql/
    001_schema.sql
    002_seed.sql
    005_cloud_ota_analytics.sql
  src/
    app.js
    server.js
    config/
      db.js
      env.js
    controllers/
      alert.controller.js
      device.controller.js
      reading.controller.js
      firmware.controller.js
    middleware/
      validateReading.js
      auth.js
    routes/
      alert.routes.js
      device.routes.js
      reading.routes.js
      firmware.routes.js
    services/
      alert.service.js
      device.service.js
      reading.service.js
      firmware.service.js
      device-status.service.js
      realtime.service.js
  frontend/
    dashboard.fetch.example.js
  .env.example
  package.json
```

## Required endpoints

```text
POST /api/readings
GET  /api/devices
GET  /api/readings
GET  /api/alerts
GET  /health
GET  /api/firmware/latest
```

## Online/offline rule

A device is considered offline when `last_seen` is older than 60 seconds.

## Core ingestion flow

1. Validate JSON payload.
2. Resolve device by `binding_code`.
3. Reject unknown binding codes.
4. Insert reading.
5. Update `last_seen` and `device_status`.
6. Create alert for `WARNING` or `DANGER`.
7. Return normalized JSON response.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Import the SQL files first:

```sql
SOURCE sql/001_schema.sql;
SOURCE sql/002_seed.sql;
SOURCE sql/005_cloud_ota_analytics.sql;
```

Create a real admin after installing dependencies:

```bash
node scripts/create-admin.js "MDRRMO Admin" admin@example.com "strong-password"
```

See `PRODUCTION_PLATFORM.md` for Render/VPS deployment guidance and OTA notes.
