# FloodWatch Cloud Platform Plan

## Target architecture

```text
ESP32 devices
  -> HTTPS POST /api/readings
  -> Node.js / Express API
  -> MySQL cloud database
  -> Socket.IO admin dashboard
  -> Firmware service + future analytics jobs
```

## Recommended hosting

1. **Render** for the Node.js web service.
   - Simple Git-based deploys, environment variables, public HTTPS URL, and `/health` checks.
2. **Railway** if you want one dashboard for app + database experiments.
3. **VPS** when you want full control.
   - Use Nginx for TLS termination, PM2 for the Node process, and managed MySQL or a separate database host.

## Deploy on Render

1. Push the project to GitHub.
2. Create a Render web service from the repository.
3. Set the root directory to `mysql_express_backend`.
4. Use build command `npm install`.
5. Use start command `npm start`.
6. Set health check path to `/health`.
7. Add the values from `.env.production.example` as Render environment variables.
8. Run `sql/005_cloud_ota_analytics.sql` on the production database after the older schema files.
9. Update every ESP32 `serverUrl` to `https://your-domain/api/readings`.

## Production checklist

- Use a long random `JWT_SECRET`.
- Use a dedicated least-privilege MySQL user, not `root`.
- Keep `COOKIE_SECURE=true` and `FORCE_HTTPS=true`.
- Restrict `ALLOWED_ORIGINS` to your real dashboard domains.
- Store firmware binaries in object storage for cloud deployments; the built-in disk uploader is suitable for local/VPS testing.
- Set `DEVICE_OTA_TOKEN` and send it from firmware-capable devices so random callers cannot fetch release binaries.
- Set `DEVICE_INGEST_TOKEN` and include it as `x-device-token` on ESP32 reading posts; keep the binding code for device identity, not as the only secret.
- Back up the database and keep firmware release notes and checksums.
- Rotate the Blynk token you exposed during development.

## OTA flow

```text
ESP32 boots
  -> GET /api/firmware/latest?device_type=esp32-flood-sensor&current_version=1.0.0
     with x-device-token header
  -> if update_available=true, download_url is fetched over HTTPS
  -> checksum verified
  -> OTA partition updated
  -> reboot
```

## AI-ready strategy

- Keep raw readings for detailed analysis.
- Add hourly rollups for charts and long-term reporting.
- Store future predictions separately from measurements in `prediction_runs`.
- For larger deployments, move analytics jobs into a worker queue and eventually a warehouse/time-series store.
- Useful future features:
  - rising water prediction
  - abnormal sensor detection
  - danger forecasting
  - route risk scoring from sensor trends
