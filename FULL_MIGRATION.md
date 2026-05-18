# Full migration status

The Express/MySQL app now contains:

- static file serving for the frontend pages
- admin login/session endpoints
- resident public portal endpoints
- MySQL-backed dashboard APIs
- ESP32 reading ingestion

## New canonical app URL

```text
http://127.0.0.1:3000/
```

## Admin login

```text
username: admin
password: admin123
```

## Resident portal

```text
http://127.0.0.1:3000/resident.html
```

## Important final action

The older Node process that was already using port `3000` must be stopped and restarted once so it loads the newest code.

Run in PowerShell:

```powershell
taskkill /PID 6940 /F
cd "C:\Users\ASUS\OneDrive\Attachments\Documents\Smart Flood Monitoring\mysql_express_backend"
npm run dev
```

After that, the Python server on port `8000` is no longer needed.
