const sensorGrid = document.querySelector("#sensorGrid");
const alertsList = document.querySelector("#alertsList");
const centersList = document.querySelector("#centersList");
const centerSummary = document.querySelector("#centerSummary");
const centerForm = document.querySelector("#centerForm");
const centerNameInput = document.querySelector("#centerNameInput");
const centerAddressInput = document.querySelector("#centerAddressInput");
const centerLatitudeInput = document.querySelector("#centerLatitudeInput");
const centerLongitudeInput = document.querySelector("#centerLongitudeInput");
const centerCapacityInput = document.querySelector("#centerCapacityInput");
const routesList = document.querySelector("#routesList");
const routeSummary = document.querySelector("#routeSummary");
const routeFilters = document.querySelector("#routeFilters");
const routeForm = document.querySelector("#routeForm");
const routeNameInput = document.querySelector("#routeNameInput");
const routeFromInput = document.querySelector("#routeFromInput");
const routeCenterInput = document.querySelector("#routeCenterInput");
const routeStatusInput = document.querySelector("#routeStatusInput");
const routeInstructionsInput = document.querySelector("#routeInstructionsInput");
const systemStatus = document.querySelector("#systemStatus");
const logoutButton = document.querySelector("#logoutButton");
const trendCharts = document.querySelector("#trendCharts");
const evacuationMap = document.querySelector("#evacuationMap");
const residentsList = document.querySelector("#residentsList");
const residentSummary = document.querySelector("#residentSummary");
const residentSearchInput = document.querySelector("#residentSearchInput");
const residentStatusFilter = document.querySelector("#residentStatusFilter");
const residentRiskFilter = document.querySelector("#residentRiskFilter");
const residentForm = document.querySelector("#residentForm");
const residentNameInput = document.querySelector("#residentNameInput");
const residentContactInput = document.querySelector("#residentContactInput");
const residentBarangayInput = document.querySelector("#residentBarangayInput");
const residentAddressInput = document.querySelector("#residentAddressInput");
const residentHouseholdInput = document.querySelector("#residentHouseholdInput");
const residentSeniorInput = document.querySelector("#residentSeniorInput");
const residentChildInput = document.querySelector("#residentChildInput");
const residentPwdInput = document.querySelector("#residentPwdInput");
const residentPregnantInput = document.querySelector("#residentPregnantInput");
const residentRiskInput = document.querySelector("#residentRiskInput");
const residentEvacuationInput = document.querySelector("#residentEvacuationInput");
const residentCenterInput = document.querySelector("#residentCenterInput");
const residentEmergencyInput = document.querySelector("#residentEmergencyInput");
const notificationsList = document.querySelector("#notificationsList");
const menuToggle = document.querySelector("#menuToggle");
const sidebarNav = document.querySelector("#sidebarNav");
const viewLinks = [...document.querySelectorAll("[data-view]")];
const viewPanels = [...document.querySelectorAll("[data-view-panel]")];
const actualSensorPanel = document.querySelector("#actualSensorPanel");
const monitoringSummary = document.querySelector("#monitoringSummary");
const recentReadingsList = document.querySelector("#recentReadingsList");
const mapDetails = document.querySelector("#mapDetails");
const overviewSensorCount = document.querySelector("#overviewSensorCount");
const overviewCenterCount = document.querySelector("#overviewCenterCount");
const overviewMonitoringStatus = document.querySelector("#overviewMonitoringStatus");
let liveMap = null;
let liveMapLayers = [];
const waterGauges = document.querySelector("#waterGauges");
const sensorConfigForm = document.querySelector("#sensorConfigForm");
const sensorNameInput = document.querySelector("#sensorNameInput");
const sensorLocationInput = document.querySelector("#sensorLocationInput");
const sensorLatitudeInput = document.querySelector("#sensorLatitudeInput");
const sensorLongitudeInput = document.querySelector("#sensorLongitudeInput");
const sensorWarningInput = document.querySelector("#sensorWarningInput");
const sensorCriticalInput = document.querySelector("#sensorCriticalInput");
const sensorActiveInput = document.querySelector("#sensorActiveInput");
const deviceForm = document.querySelector("#deviceForm");
const deviceSensorNameInput = document.querySelector("#deviceSensorNameInput");
const deviceLocationInput = document.querySelector("#deviceLocationInput");
const deviceLatitudeInput = document.querySelector("#deviceLatitudeInput");
const deviceLongitudeInput = document.querySelector("#deviceLongitudeInput");
const deviceWarningInput = document.querySelector("#deviceWarningInput");
const deviceCriticalInput = document.querySelector("#deviceCriticalInput");
const devicesList = document.querySelector("#devicesList");
const editableForms = [residentForm, sensorConfigForm, deviceForm, routeForm, centerForm];
let currentPrimarySensorId = null;
let currentRouteFilter = "all";
let residentCache = [];
let socket = null;
let pollingIntervalId = null;
let liveRefreshTimer = null;

async function api(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  const payload = await response.json();
  return payload && payload.ok === true && Array.isArray(payload.data)
    ? payload.data
    : payload;
}

function levelState(sensor) {
  if (sensor.device_status === "OFFLINE") return "offline";
  if (sensor.water_level >= sensor.critical_level) return "critical";
  if (sensor.water_level >= sensor.warning_level) return "warning";
  return "safe";
}

function titleCase(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function renderSensors(sensors) {
  const activeSensors = sensors.filter((sensor) => sensor.is_active);
  sensorGrid.innerHTML = activeSensors
    .map((sensor) => {
      const state = levelState(sensor);
      return `
        <article class="sensor-card">
          <div class="badge ${state}">${state}</div>
          <h3>${sensor.name}</h3>
          <p class="muted">${sensor.location}</p>
          <p class="metric">${sensor.water_level.toFixed(2)} m</p>
          <p class="muted">Warning ${sensor.warning_level.toFixed(2)} m | Critical ${sensor.critical_level.toFixed(2)} m</p>
          <p class="muted">Last update ${new Date(sensor.recorded_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}</p>
        </article>
      `;
    })
    .join("");

  const highestState = activeSensors.reduce((current, sensor) => {
    const state = levelState(sensor);
    const rank = { offline: -1, safe: 0, warning: 1, critical: 2 };
    return rank[state] > rank[current] ? state : current;
  }, "offline");

  systemStatus.className = `status-pill ${highestState}`;
  systemStatus.textContent = `System ${titleCase(highestState)}`;
  overviewSensorCount.textContent = activeSensors.length;
  overviewMonitoringStatus.textContent = titleCase(highestState);
}

function renderActualSensor(sensors) {
  const sensor = sensors.find((item) => item.is_active) || sensors[0];
  if (!sensor) {
    actualSensorPanel.innerHTML = `<p class="muted">No live sensor connected yet.</p>`;
    return;
  }

  const state = levelState(sensor);
  currentPrimarySensorId = sensor.id;
  sensorNameInput.value = sensor.name;
  sensorLocationInput.value = sensor.location;
  sensorLatitudeInput.value = sensor.latitude;
  sensorLongitudeInput.value = sensor.longitude;
  sensorWarningInput.value = sensor.warning_level;
  sensorCriticalInput.value = sensor.critical_level;
  sensorActiveInput.checked = Boolean(sensor.is_active);
  actualSensorPanel.innerHTML = `
    <article class="actual-sensor-card">
      <div class="badge ${state}">${state}</div>
      <h3>${sensor.name}</h3>
      <p class="muted">${sensor.location}</p>
      <div class="actual-sensor-metrics">
        <div>
          <span>Current Level</span>
          <strong>${sensor.water_level.toFixed(2)} m</strong>
        </div>
        <div>
          <span>Warning</span>
          <strong>${sensor.warning_level.toFixed(2)} m</strong>
        </div>
        <div>
          <span>Critical</span>
          <strong>${sensor.critical_level.toFixed(2)} m</strong>
        </div>
      </div>
      <p class="muted">Last reading: ${new Date(sensor.recorded_at).toLocaleString()}</p>
      <p class="muted">Device status: ${sensor.device_status}</p>
    </article>
  `;
}

function renderGauges(sensors) {
  const activeSensors = sensors.filter((sensor) => sensor.is_active);
  if (!activeSensors.length) {
    waterGauges.innerHTML = `<p class="muted">No active sensor data available.</p>`;
    return;
  }

  waterGauges.innerHTML = activeSensors
    .map((sensor) => {
      const state = levelState(sensor);
      const maxLevel = Math.max(sensor.critical_level * 1.25, 0.1);
      const fillPercent = Math.min((sensor.water_level / maxLevel) * 100, 100);
      return `
        <article class="water-gauge">
          <h3>${sensor.name}</h3>
          <p class="muted">${sensor.location}</p>
          <div class="gauge-shell">
            <div class="gauge-column">
              <div class="gauge-fill ${state}" style="height: ${fillPercent}%"></div>
            </div>
            <div class="gauge-scale">
              <span>${maxLevel.toFixed(1)} m</span>
              <span>${sensor.critical_level.toFixed(1)} m critical</span>
              <span>${sensor.warning_level.toFixed(1)} m warning</span>
              <span>0.0 m</span>
            </div>
          </div>
          <div class="gauge-reading">
            <strong>${sensor.water_level.toFixed(2)} m</strong>
            <span class="badge ${state}">${state}</span>
          </div>
          <p class="muted">Updated ${new Date(sensor.recorded_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })}</p>
        </article>
      `;
    })
    .join("");
}

function renderAlerts(alerts, sensors) {
  const activeSensorIds = new Set(sensors.map((sensor) => sensor.id));
  const visibleAlerts = alerts.filter((alert) => activeSensorIds.has(alert.sensor_id));
  alertsList.innerHTML = visibleAlerts.length
    ? visibleAlerts
        .map(
          (alert) => `
            <article>
              <div class="badge ${alert.severity}">${alert.severity}</div>
              <h3>${alert.sensor_name}</h3>
              <p>${alert.message}</p>
            </article>
          `,
        )
        .join("")
    : `<p class="muted">No active alerts.</p>`;
}

function renderCenters(centers) {
  const totalCapacity = centers.reduce((sum, center) => sum + center.capacity, 0);
  const largestCenter = centers.reduce(
    (largest, center) => (!largest || center.capacity > largest.capacity ? center : largest),
    null,
  );
  centerSummary.innerHTML = `
    <article>
      <span>Total centers</span>
      <strong>${centers.length}</strong>
    </article>
    <article>
      <span>Total capacity</span>
      <strong>${totalCapacity}</strong>
    </article>
    <article>
      <span>Largest center</span>
      <strong>${largestCenter ? largestCenter.capacity : 0}</strong>
      <small>${largestCenter ? largestCenter.name : "None"}</small>
    </article>
  `;
  centersList.innerHTML = centers
    .map(
      (center) => `
        <article class="center-card">
          <h3>${center.name}</h3>
          <p>${center.address}</p>
          <div class="center-meta">
            <span>Capacity</span>
            <strong>${center.capacity} people</strong>
          </div>
          <div class="center-meta">
            <span>Coordinates</span>
            <strong>${center.latitude.toFixed(4)}, ${center.longitude.toFixed(4)}</strong>
          </div>
        </article>
      `,
    )
    .join("");
}

function populateRouteCenters(centers) {
  routeCenterInput.innerHTML = centers
    .map(
      (center) =>
        `<option value="${center.id}">${center.name} - ${center.address}</option>`,
    )
    .join("");
}

function populateResidentCenters(centers) {
  residentCenterInput.innerHTML = `
    <option value="">Unassigned</option>
    ${centers
      .map(
        (center) =>
          `<option value="${center.id}">${center.name} - ${center.address}</option>`,
      )
      .join("")}
  `;
}

function renderRouteSummary(routes) {
  const counts = {
    open: routes.filter((route) => route.status === "open").length,
    caution: routes.filter((route) => route.status === "caution").length,
    closed: routes.filter((route) => route.status === "closed").length,
  };
  routeSummary.innerHTML = `
    <article>
      <span>Total routes</span>
      <strong>${routes.length}</strong>
    </article>
    <article>
      <span>Open</span>
      <strong>${counts.open}</strong>
    </article>
    <article>
      <span>Caution</span>
      <strong>${counts.caution}</strong>
    </article>
    <article>
      <span>Closed</span>
      <strong>${counts.closed}</strong>
    </article>
  `;
}

function renderRoutes(routes) {
  const visibleRoutes =
    currentRouteFilter === "all"
      ? routes
      : routes.filter((route) => route.status === currentRouteFilter);
  routesList.innerHTML = visibleRoutes.length
    ? visibleRoutes
    .map(
      (route) => `
        <article class="route-card">
          <div class="route-card-head">
            <div>
              <div class="badge ${route.status === "closed" ? "critical" : route.status === "caution" ? "warning" : "safe"}">
                ${route.status}
              </div>
              <h3>${route.name}</h3>
            </div>
            <div class="route-path">
              <strong>${route.from_area}</strong>
              <span>to</span>
              <strong>${route.center_name}</strong>
            </div>
          </div>
          <div class="route-note">
            <span>Guidance</span>
            <p>${route.instructions}</p>
          </div>
          <div class="route-meta">
            <span>Destination</span>
            <strong>${route.center_name}</strong>
            <small>${route.center_address}</small>
          </div>
          <div class="route-meta">
            <span>Center Capacity</span>
            <strong>${route.center_capacity} people</strong>
          </div>
          <div class="route-actions">
            <button data-route="${route.id}" data-status="open">Open</button>
            <button data-route="${route.id}" data-status="caution">Caution</button>
            <button data-route="${route.id}" data-status="closed">Closed</button>
          </div>
        </article>
      `,
    )
    .join("")
    : `<p class="muted">No routes match this filter.</p>`;
}

function drawTrendChart(canvas, points, sensor) {
  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const width = rect.width || canvas.width;
  const height = rect.height || canvas.height;
  canvas.width = width * window.devicePixelRatio;
  canvas.height = height * window.devicePixelRatio;
  ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  ctx.clearRect(0, 0, width, height);

  const values = points.map((item) => item.water_level);
  const maxValue = Math.max(2.5, sensor.critical_level * 1.15, ...values);
  const padding = { top: 20, right: 20, bottom: 46, left: 42 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const colors = ["#0d5d73", "#c48312", "#16825d"];

  ctx.strokeStyle = "#dce4e8";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const y = padding.top + (plotHeight / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
  }

  ctx.fillStyle = "#617181";
  ctx.font = "12px Inter, Segoe UI, Arial";
  for (let i = 0; i <= 4; i += 1) {
    const value = maxValue - (maxValue / 4) * i;
    const y = padding.top + (plotHeight / 4) * i + 4;
    ctx.fillText(`${value.toFixed(1)}m`, 4, y);
  }

  function drawThreshold(value, color, label) {
    if (!value) return;
    const y = padding.top + plotHeight - (value / maxValue) * plotHeight;
    ctx.strokeStyle = color;
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = color;
    ctx.fillText(label, width - padding.right - 76, y - 8);
  }

  drawThreshold(sensor.warning_level, "#b79b2d", "Warning");
  drawThreshold(sensor.critical_level, "#b34a3d", "Critical");

  const color = colors[0];
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((point, pointIndex) => {
    const x =
      padding.left +
      (plotWidth / Math.max(points.length - 1, 1)) * pointIndex;
    const y =
      padding.top +
      plotHeight -
      (point.water_level / maxValue) * plotHeight;
    if (pointIndex === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  points.forEach((point, pointIndex) => {
    const x =
      padding.left +
      (plotWidth / Math.max(points.length - 1, 1)) * pointIndex;
    const y =
      padding.top +
      plotHeight -
      (point.water_level / maxValue) * plotHeight;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  const timeline = points;
  const labelIndexes =
    timeline.length > 4
      ? [0, Math.floor((timeline.length - 1) / 2), timeline.length - 1]
      : timeline.map((_, index) => index);

  ctx.fillStyle = "#5f7776";
  ctx.font = "12px Inter, Segoe UI, Arial";
  labelIndexes.forEach((index) => {
    const point = timeline[index];
    if (!point) return;
    const x =
      padding.left +
      (plotWidth / Math.max(timeline.length - 1, 1)) * index;
    const label = new Date(point.recorded_at).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    ctx.fillText(label, x - 18, height - 14);
  });
}

function renderTrend(history, sensors) {
  const visibleSensors = sensors.filter((sensor) => sensor.is_active);
  trendCharts.innerHTML = visibleSensors
    .map(
      (sensor) => `
        <article class="trend-card">
          <div>
            <h3>${sensor.name}</h3>
            <p class="muted">${sensor.location}</p>
          </div>
          <div class="trend-wrap">
            <canvas data-sensor-chart="${sensor.id}" width="900" height="280"></canvas>
          </div>
        </article>
      `,
    )
    .join("");

  visibleSensors.forEach((sensor) => {
    const canvas = trendCharts.querySelector(`[data-sensor-chart="${sensor.id}"]`);
    const points = history.filter((item) => item.sensor_id === sensor.id);
    drawTrendChart(canvas, points, sensor);
  });
}

function renderMonitoringSummary(sensors, history) {
  const sensor = sensors.find((item) => item.is_active) || sensors[0];
  const points = history.filter((item) => item.sensor_id === sensor?.id);
  const latest = points.at(-1);
  const previous = points.at(-2);
  let trend = "Stable";
  if (latest && previous) {
    const delta = latest.water_level - previous.water_level;
    if (delta > 0.01) trend = "Rising";
    if (delta < -0.01) trend = "Falling";
  }

  monitoringSummary.innerHTML = sensor
    ? `
      <article>
        <span>Current Level</span>
        <strong>${sensor.water_level.toFixed(2)} m</strong>
      </article>
      <article>
        <span>Trend</span>
        <strong>${trend}</strong>
      </article>
      <article>
        <span>Warning Level</span>
        <strong>${sensor.warning_level.toFixed(2)} m</strong>
      </article>
      <article>
        <span>Critical Level</span>
        <strong>${sensor.critical_level.toFixed(2)} m</strong>
      </article>
      <article>
        <span>Last Update</span>
        <strong>${new Date(sensor.recorded_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}</strong>
      </article>
    `
    : "";
}

function renderRecentReadings(history, sensors) {
  const sensor = sensors.find((item) => item.is_active) || sensors[0];
  const readings = history
    .filter((item) => item.sensor_id === sensor?.id)
    .slice(-6)
    .reverse();

  recentReadingsList.innerHTML = readings.length
    ? readings
        .map(
          (reading) => `
            <article class="reading-row">
              <strong>${reading.water_level.toFixed(2)} m</strong>
              <span>${new Date(reading.recorded_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}</span>
            </article>
          `,
        )
        .join("")
    : `<p class="muted">No recent readings yet.</p>`;
}

function renderMap(sensors, centers, routes) {
  const activeSensors = sensors.filter((sensor) => sensor.is_active);
  const visibleSensors = activeSensors.filter(
    (sensor) => !(sensor.latitude === 0 && sensor.longitude === 0),
  );
  const uniqueCenters = centers.filter(
    (center, index, list) =>
      list.findIndex(
        (item) =>
          item.name === center.name &&
          item.address === center.address &&
          item.latitude === center.latitude &&
          item.longitude === center.longitude,
      ) === index,
  );
  if (!window.L) return;

  if (!liveMap) {
    liveMap = L.map("evacuationMap");
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(liveMap);
  }

  liveMapLayers.forEach((layer) => layer.remove());
  liveMapLayers = [];
  const bounds = [];

  visibleSensors.forEach((sensor) => {
    const state = levelState(sensor);
    const color =
      state === "critical"
        ? "#b34a3d"
        : state === "warning"
          ? "#b79b2d"
          : "#4f7f53";
    const marker = L.circleMarker([sensor.latitude, sensor.longitude], {
      radius: 9,
      color,
      fillColor: color,
      fillOpacity: 1,
      weight: 2,
    })
      .bindPopup(
        `<strong>${sensor.name}</strong><br>${sensor.location}<br>${sensor.water_level.toFixed(2)} m`,
      )
      .addTo(liveMap);
    liveMapLayers.push(marker);
    bounds.push([sensor.latitude, sensor.longitude]);
  });

  uniqueCenters.forEach((center) => {
    const centerIcon = L.divIcon({
      className: "center-marker-shell",
      html: `<span class="center-marker"></span>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
    const marker = L.marker([center.latitude, center.longitude], {
      icon: centerIcon,
    })
      .bindPopup(
        `<strong>${center.name}</strong><br>${center.address}<br>Capacity ${center.capacity}`,
      )
      .addTo(liveMap);
    marker.bindTooltip(center.name, {
      permanent: true,
      direction: "top",
      offset: [0, -10],
    });
    liveMapLayers.push(marker);
    bounds.push([center.latitude, center.longitude]);
  });

  routes.forEach((route) => {
    const sensor = visibleSensors.find((item) => item.location === route.from_area);
    const center = uniqueCenters.find((item) => item.id === route.to_center_id);
    if (!sensor || !center) return;
    const color =
      route.status === "closed"
        ? "#b34a3d"
        : route.status === "caution"
          ? "#b79b2d"
          : "#4f7f53";
    const line = L.polyline(
      [
        [sensor.latitude, sensor.longitude],
        [center.latitude, center.longitude],
      ],
      { color, weight: 4, dashArray: "10 8" },
    ).addTo(liveMap);
    liveMapLayers.push(line);
  });

  if (bounds.length) {
    liveMap.fitBounds(bounds, { padding: [36, 36] });
  }

  mapDetails.innerHTML = `
    ${activeSensors
      .map(
        (sensor) => `
          <article>
            <div class="badge ${levelState(sensor)}">${levelState(sensor)}</div>
            <h3>${sensor.name}</h3>
            <p>${sensor.location}</p>
            <p class="muted">${
              sensor.latitude === 0 && sensor.longitude === 0
                ? "Location not configured yet"
                : `${sensor.water_level.toFixed(2)} m current level`
            }</p>
          </article>
        `,
      )
      .join("")}
    ${uniqueCenters
      .map(
        (center) => `
          <article>
            <div class="badge safe">Center</div>
            <h3>${center.name}</h3>
            <p>${center.address}</p>
            <p class="muted">Capacity ${center.capacity}</p>
          </article>
        `,
      )
      .join("")}
  `;
}

function renderResidents(residents) {
  residentCache = residents;
  const vulnerableResidents = residents.filter(
    (resident) =>
      resident.senior_count ||
      resident.child_count ||
      resident.pwd_count ||
      resident.pregnant_count,
  ).length;
  residentSummary.innerHTML = `
    <article>
      <span>Total residents</span>
      <strong>${residents.length}</strong>
    </article>
    <article>
      <span>Total household members</span>
      <strong>${residents.reduce((sum, resident) => sum + resident.household_size, 0)}</strong>
    </article>
    <article>
      <span>Vulnerable records</span>
      <strong>${vulnerableResidents}</strong>
    </article>
    <article>
      <span>Evacuated</span>
      <strong>${residents.filter((resident) => resident.evacuation_status === "evacuated").length}</strong>
    </article>
  `;
  renderFilteredResidents();
}

function renderFilteredResidents() {
  const search = residentSearchInput.value.trim().toLowerCase();
  const status = residentStatusFilter.value;
  const risk = residentRiskFilter.value;
  const visibleResidents = residentCache.filter((resident) => {
    const matchesSearch =
      !search ||
      [resident.full_name, resident.contact_number, resident.barangay, resident.address]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(search));
    const matchesStatus = status === "all" || resident.evacuation_status === status;
    const matchesRisk = risk === "all" || resident.risk_level === risk;
    return matchesSearch && matchesStatus && matchesRisk;
  });
  residentsList.innerHTML = visibleResidents.length
    ? visibleResidents
        .map(
          (resident) => `
            <article class="resident-card">
              <div class="resident-card-head">
                <div>
                  <div class="badge ${resident.risk_level === "high" ? "critical" : resident.risk_level}">
                    ${resident.risk_level === "high" ? "high risk" : resident.risk_level}
                  </div>
                  <h3>${resident.full_name}</h3>
                </div>
                <span class="resident-status">${resident.evacuation_status.replaceAll("_", " ")}</span>
              </div>
              <p>${resident.contact_number}</p>
              <p class="muted">${resident.barangay} | ${resident.address}</p>
              <div class="resident-meta-grid">
                <span>Household ${resident.household_size}</span>
                <span>Seniors ${resident.senior_count}</span>
                <span>Children ${resident.child_count}</span>
                <span>PWD ${resident.pwd_count}</span>
                <span>Pregnant ${resident.pregnant_count}</span>
              </div>
              <p class="muted">Center: ${resident.assigned_center_name || "Unassigned"}</p>
              ${resident.emergency_contact ? `<p class="muted">Emergency: ${resident.emergency_contact}</p>` : ""}
              <div class="route-actions">
                <button data-resident="${resident.id}" data-resident-status="contacted">Contacted</button>
                <button data-resident="${resident.id}" data-resident-status="evacuated">Evacuated</button>
                <button data-resident="${resident.id}" data-resident-status="needs_assistance">Needs Help</button>
              </div>
            </article>
          `,
        )
        .join("")
    : `<p class="muted">No residents added yet.</p>`;
}

function renderNotifications(notifications) {
  notificationsList.innerHTML = notifications.length
    ? notifications
        .map(
          (notification) => `
            <article>
              <div class="badge ${notification.delivery_status === "sent" ? "safe" : notification.delivery_status === "failed" ? "critical" : "warning"}">
                ${notification.delivery_status}
              </div>
              <h3>${notification.full_name}</h3>
              <p>${notification.contact_number}</p>
              <p class="muted">${notification.message}</p>
              <div class="route-actions">
                <button data-notification="${notification.id}" data-status="sent">Mark Sent</button>
                <button data-notification="${notification.id}" data-status="failed">Mark Failed</button>
              </div>
            </article>
          `,
        )
        .join("")
    : `<p class="muted">No notifications queued yet.</p>`;
}

function renderDevices(devices) {
  devicesList.innerHTML = devices.length
    ? devices
        .map(
          (device) => `
            <article class="device-card">
              <div class="device-card-head">
                <div>
                  <div class="badge ${device.status === "bound" ? "safe" : device.status === "inactive" ? "critical" : "warning"}">
                    ${device.status}
                  </div>
                  <h3>${device.sensor_name}</h3>
                </div>
                <code>${device.binding_code}</code>
              </div>
              <p>${device.location}</p>
              <p class="muted">Created ${new Date(device.created_at).toLocaleString()}</p>
              <div class="route-actions">
                <button data-delete-sensor="${device.sensor_id}" class="danger-button">Delete Sensor</button>
              </div>
            </article>
          `,
        )
        .join("")
    : `<p class="muted">No flood sensor devices created yet.</p>`;
}

async function loadDashboard() {
  const [overview, centers, routes, history, residents, notifications, devices] = await Promise.all([
    api("/api/overview"),
    api("/api/centers"),
    api("/api/routes"),
    api("/api/history"),
    api("/api/residents"),
    api("/api/notifications"),
    api("/api/devices"),
  ]);
  renderSensors(overview.sensors);
  renderActualSensor(overview.sensors);
  renderGauges(overview.sensors);
  renderAlerts(overview.alerts, overview.sensors);
  renderCenters(centers);
  populateRouteCenters(centers);
  populateResidentCenters(centers);
  overviewCenterCount.textContent = new Set(
    centers.map((center) => `${center.name}|${center.address}`),
  ).size;
  renderRouteSummary(routes);
  renderRoutes(routes);
  renderTrend(history, overview.sensors);
  renderMonitoringSummary(overview.sensors, history);
  renderRecentReadings(history, overview.sensors);
  renderMap(overview.sensors, centers, routes);
  renderResidents(residents);
  renderNotifications(notifications);
  renderDevices(devices);
}

function isEditingForm() {
  return editableForms.some((form) => form.contains(document.activeElement));
}

function hasUnsavedFormChanges() {
  return editableForms.some((form) => form.dataset.dirty === "true");
}

async function refreshDashboardIfIdle() {
  if (isEditingForm() || hasUnsavedFormChanges()) return;
  await loadDashboard();
}

function scheduleLiveRefresh() {
  window.clearTimeout(liveRefreshTimer);
  liveRefreshTimer = window.setTimeout(() => {
    refreshDashboardIfIdle().catch(() => {});
  }, 250);
}

function startPollingFallback() {
  if (pollingIntervalId) return;
  pollingIntervalId = window.setInterval(() => {
    refreshDashboardIfIdle().catch(() => {});
  }, 5000);
}

function stopPollingFallback() {
  if (!pollingIntervalId) return;
  window.clearInterval(pollingIntervalId);
  pollingIntervalId = null;
}

function startRealtimeUpdates() {
  if (!window.io || socket) return;
  socket = window.io({
    reconnection: true,
  });

  socket.on("connect", () => {
    stopPollingFallback();
    scheduleLiveRefresh();
  });
  socket.on("disconnect", () => {
    startPollingFallback();
  });
  socket.on("connect_error", () => {
    startPollingFallback();
  });

  ["new_reading", "device_updated", "alert_created", "device_status_changed"].forEach(
    (eventName) => {
      socket.on(eventName, scheduleLiveRefresh);
    },
  );
}

editableForms.forEach((form) => {
  form.addEventListener("input", () => {
    form.dataset.dirty = "true";
  });
  form.addEventListener("change", () => {
    form.dataset.dirty = "true";
  });
});

document.querySelector("#refreshButton").addEventListener("click", loadDashboard);

menuToggle.addEventListener("click", () => {
  const narrowScreen = window.matchMedia("(max-width: 900px)").matches;
  if (narrowScreen) {
    const open = sidebarNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
    return;
  }

  const collapsed = document.body.classList.toggle("sidebar-collapsed");
  menuToggle.setAttribute("aria-expanded", String(!collapsed));
});

function showView(view) {
  viewLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.view === view);
  });
  viewPanels.forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.viewPanel === view);
  });
  if (view === "map" && liveMap) {
    window.setTimeout(() => liveMap.invalidateSize(), 50);
  }
}

viewLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const view = link.dataset.view;
    history.replaceState(null, "", `#${view}`);
    showView(view);
    sidebarNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

logoutButton.addEventListener("click", async () => {
  await api("/api/logout", { method: "POST" });
  window.location.href = "/login.html";
});

routesList.addEventListener("click", async (event) => {
  if (!(event.target instanceof HTMLButtonElement)) return;
  const routeId = Number(event.target.dataset.route);
  const status = event.target.dataset.status;
  await api("/api/routes/status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ route_id: routeId, status }),
  });
  await loadDashboard();
});

routeFilters.addEventListener("click", async (event) => {
  if (!(event.target instanceof HTMLButtonElement)) return;
  currentRouteFilter = event.target.dataset.routeFilter;
  [...routeFilters.querySelectorAll("button")].forEach((button) => {
    button.classList.toggle("active", button === event.target);
  });
  const routes = await api("/api/routes");
  renderRoutes(routes);
});

notificationsList.addEventListener("click", async (event) => {
  if (!(event.target instanceof HTMLButtonElement)) return;
  const notificationId = Number(event.target.dataset.notification);
  const status = event.target.dataset.status;
  await api("/api/notifications/status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      notification_id: notificationId,
      status,
    }),
  });
  await loadDashboard();
});

residentsList.addEventListener("click", async (event) => {
  if (!(event.target instanceof HTMLButtonElement)) return;
  const residentId = Number(event.target.dataset.resident);
  const status = event.target.dataset.residentStatus;
  if (!residentId || !status) return;
  await api("/api/residents/status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resident_id: residentId, status }),
  });
  await loadDashboard();
});

residentSearchInput.addEventListener("input", renderFilteredResidents);
residentStatusFilter.addEventListener("change", renderFilteredResidents);
residentRiskFilter.addEventListener("change", renderFilteredResidents);

residentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await api("/api/residents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      full_name: residentNameInput.value,
      contact_number: residentContactInput.value,
      barangay: residentBarangayInput.value,
      address: residentAddressInput.value,
      household_size: Number(residentHouseholdInput.value),
      senior_count: Number(residentSeniorInput.value),
      child_count: Number(residentChildInput.value),
      pwd_count: Number(residentPwdInput.value),
      pregnant_count: Number(residentPregnantInput.value),
      risk_level: residentRiskInput.value,
      evacuation_status: residentEvacuationInput.value,
      assigned_center_id: residentCenterInput.value || null,
      emergency_contact: residentEmergencyInput.value,
    }),
  });
  residentForm.reset();
  residentHouseholdInput.value = "1";
  residentSeniorInput.value = "0";
  residentChildInput.value = "0";
  residentPwdInput.value = "0";
  residentPregnantInput.value = "0";
  residentRiskInput.value = "safe";
  residentEvacuationInput.value = "not_evacuated";
  residentForm.dataset.dirty = "false";
  await loadDashboard();
});

sensorConfigForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await api("/api/sensors", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sensor_id: currentPrimarySensorId,
      name: sensorNameInput.value,
      location: sensorLocationInput.value,
      latitude: Number(sensorLatitudeInput.value),
      longitude: Number(sensorLongitudeInput.value),
      warning_level: Number(sensorWarningInput.value),
      critical_level: Number(sensorCriticalInput.value),
      is_active: sensorActiveInput.checked,
    }),
  });
  sensorConfigForm.dataset.dirty = "false";
  await loadDashboard();
});

devicesList.addEventListener("click", async (event) => {
  if (!(event.target instanceof HTMLButtonElement)) return;
  const sensorId = Number(event.target.dataset.deleteSensor);
  if (!sensorId) return;
  const confirmed = window.confirm(
    "Delete this sensor? Sensors with linked devices or reading history cannot be deleted.",
  );
  if (!confirmed) return;
  try {
    await api("/api/sensors/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sensor_id: sensorId }),
    });
    await loadDashboard();
  } catch (error) {
    window.alert("This sensor cannot be deleted because it already has linked data. Deactivate it instead.");
  }
});

deviceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const created = await api("/api/devices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sensor_name: deviceSensorNameInput.value,
      location: deviceLocationInput.value,
      latitude: Number(deviceLatitudeInput.value),
      longitude: Number(deviceLongitudeInput.value),
      warning_level: Number(deviceWarningInput.value),
      critical_level: Number(deviceCriticalInput.value),
    }),
  });
  deviceForm.reset();
  deviceForm.dataset.dirty = "false";
  deviceWarningInput.value = "0.50";
  deviceCriticalInput.value = "1.00";
  await loadDashboard();
  window.alert(`Device created. Binding code: ${created.binding_code}`);
});

routeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await api("/api/routes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: routeNameInput.value,
      from_area: routeFromInput.value,
      to_center_id: Number(routeCenterInput.value),
      status: routeStatusInput.value,
      instructions: routeInstructionsInput.value,
    }),
  });
  routeForm.reset();
  routeForm.dataset.dirty = "false";
  await loadDashboard();
});

centerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await api("/api/centers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: centerNameInput.value,
      address: centerAddressInput.value,
      latitude: Number(centerLatitudeInput.value),
      longitude: Number(centerLongitudeInput.value),
      capacity: Number(centerCapacityInput.value),
    }),
  });
  centerForm.reset();
  centerForm.dataset.dirty = "false";
  await loadDashboard();
});

api("/api/session").then((session) => {
  if (!session.authenticated) {
    window.location.href = "/login.html";
    return;
  }
  const initialView = window.location.hash.replace("#", "") || "dashboard";
  const knownView = viewPanels.some((panel) => panel.dataset.viewPanel === initialView);
  showView(knownView ? initialView : "dashboard");
  loadDashboard();
  startRealtimeUpdates();
  startPollingFallback();
});

window.addEventListener("resize", () => {
  Promise.all([api("/api/history"), api("/api/overview")]).then(
    ([history, overview]) => renderTrend(history, overview.sensors),
  );
});
