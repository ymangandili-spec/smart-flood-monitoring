# Smart Flood Monitoring Prototype

This is a first working version of the capstone system described in the proposal:

- live water-level monitoring
- automatic warning and critical alerts
- evacuation centers
- evacuation route management
- simulated sensor readings for demonstrations
- a sample ESP32 sketch for real ultrasonic sensor integration

## Run the system

```powershell
& 'C:\Users\ASUS\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' .\server.py
```

Then open:

```text
http://127.0.0.1:8000
```

## Admin login

Use this default account for the first prototype:

- Username: `admin`
- Password: `admin123`

Change this before presenting a final deployed version.

## What to demo

1. Open the dashboard.
2. In **Sensor Simulator**, choose a sensor.
3. Send a reading above the warning or critical level.
4. Watch the live card and alert panel update.
5. Change route status to show how MDRRMO staff can manage evacuation guidance.

## Suggested next upgrades

1. User login for MDRRMO staff
2. Resident registration and SMS delivery
3. Real map integration
4. Historical charts and downloadable reports
5. Multiple barangays and route assignment by resident location
