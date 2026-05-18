async function fetchDashboardData() {
  const [devicesRes, readingsRes, alertsRes] = await Promise.all([
    fetch("/api/devices"),
    fetch("/api/readings?limit=20"),
    fetch("/api/alerts"),
  ]);

  const devices = await devicesRes.json();
  const readings = await readingsRes.json();
  const alerts = await alertsRes.json();

  return {
    devices: devices.data,
    readings: readings.data,
    alerts: alerts.data,
  };
}

async function sendEsp32Reading() {
  const response = await fetch("/api/readings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      binding_code: "FS-0001",
      distance_cm: 82.5,
      water_depth_cm: 67.5,
      water_level: 0.68,
      status: "WARNING",
    }),
  });

  return response.json();
}

