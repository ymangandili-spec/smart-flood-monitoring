# Backend architecture notes

## Relationships

```text
devices 1 --- many readings
devices 1 --- many alerts
devices 1 --- many sms_logs
```

## Example API responses

### `POST /api/readings`

```json
{
  "ok": true,
  "message": "Reading accepted",
  "data": {
    "reading_id": 101,
    "device_id": 1,
    "device_status": "ONLINE",
    "alert": {
      "id": 55,
      "alert_type": "WARNING",
      "message": "Main River Sensor reported warning water level."
    }
  }
}
```

### Invalid binding code

```json
{
  "ok": false,
  "error": "Unknown binding code"
}
```

### `GET /api/devices`

```json
{
  "ok": true,
  "data": [
    {
      "id": 1,
      "sensor_name": "Main River Sensor",
      "location": "Barangay Riverside",
      "binding_code": "FS-0001",
      "device_status": "ONLINE",
      "last_seen": "2026-05-18T09:00:00.000Z"
    }
  ]
}
```

## Dashboard structure

1. Summary strip
   - online devices
   - offline devices
   - latest warning count
   - latest danger count
2. Device list
   - name
   - location
   - binding code
   - online/offline badge
   - last seen
3. Latest reading cards
   - distance
   - water depth
   - water level
   - status
4. Historical charts
   - water level by device over time
5. Alerts panel
   - unread alerts
   - warning/danger badges

## Scaling recommendations

1. Add authentication and role-based authorization for admin endpoints.
2. Add per-device API secret or HMAC signature; binding code alone is not enough for production security.
3. Use a job queue for SMS delivery and alert fan-out.
4. Partition or archive old readings when volume grows.
5. Add rate limiting per device.
6. Store threshold configuration per device if each sensor uses different warning/danger values.
7. Add observability:
   - request logs
   - alert logs
   - device uptime metrics
8. For many devices, consider:
   - MQTT ingestion in front of the API
   - Redis for latest device state
   - WebSocket/SSE for live dashboards
9. Add migrations with a tool such as Knex, Prisma Migrate, Sequelize CLI, or Laravel migrations if you later switch stacks.

