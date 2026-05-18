# Device Binding System

## Architecture

```text
ESP32
  -> HTTP POST JSON
  -> Web API
  -> SQLite database
  -> Admin dashboard
```

## Database schema

```sql
CREATE TABLE devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sensor_id INTEGER NOT NULL UNIQUE,
  sensor_name TEXT NOT NULL,
  location TEXT NOT NULL,
  binding_code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  FOREIGN KEY(sensor_id) REFERENCES sensors(id)
);

CREATE TABLE readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sensor_id INTEGER NOT NULL,
  water_level REAL NOT NULL,
  recorded_at TEXT NOT NULL,
  device_id INTEGER,
  distance_cm REAL,
  water_depth_cm REAL,
  status TEXT,
  FOREIGN KEY(sensor_id) REFERENCES sensors(id)
);
```

## REST endpoints

```text
GET  /api/devices
POST /api/devices
POST /api/readings
```

## Create device request

```json
{
  "sensor_name": "Main River Sensor",
  "location": "Barangay Riverside",
  "latitude": 7.0521,
  "longitude": 124.6721,
  "warning_level": 0.5,
  "critical_level": 1.0
}
```

Example response:

```json
{
  "ok": true,
  "sensor_id": 4,
  "binding_code": "FS-8392",
  "status": "pending"
}
```

## ESP32 payload

```json
{
  "binding_code": "FS-8392",
  "distance_cm": 80,
  "water_depth_cm": 70,
  "status": "WARNING"
}
```

## Validation flow

1. Reject binding codes that do not match `FS-0000`.
2. Reject unknown binding codes with `404`.
3. Require `distance_cm`, `water_depth_cm`, and `status`.
4. Reject negative reading values.
5. Allow only `SAFE`, `WARNING`, `DANGER`, or `DANGER FLOOD`.
6. Resolve the bound device server-side; never trust a client-provided sensor ID for bound devices.
7. Mark a device as `bound` after its first accepted reading.

## Frontend flow

1. Open `Devices`.
2. Enter the sensor details.
3. Create the device.
4. Copy the generated binding code into the ESP32 WiFiManager portal.
5. The ESP32 sends readings with that code.

## Scaling suggestions

1. Move sessions to persistent storage and hash passwords with a stronger password hashing algorithm.
2. Add device secrets or signed requests in addition to human-readable binding codes.
3. Add rate limiting and per-device last-seen timestamps.
4. Store raw readings separately from derived alerts.
5. Add audit logs for device creation, binding, and deactivation.
6. For production deployments, move from SQLite to PostgreSQL and use migrations.
