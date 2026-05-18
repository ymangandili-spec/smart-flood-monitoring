const residentHeadline = document.querySelector("#residentHeadline");
const residentLead = document.querySelector("#residentLead");
const residentQuickStats = document.querySelector("#residentQuickStats");
const residentAlerts = document.querySelector("#residentAlerts");
const residentRoutes = document.querySelector("#residentRoutes");
const residentLevels = document.querySelector("#residentLevels");
const residentViewLinks = [...document.querySelectorAll("[data-resident-view]")];
const residentViews = [...document.querySelectorAll(".resident-view")];
let residentMap = null;
let residentLayers = [];
let residentSocket = null;
let residentPollingIntervalId = null;
let residentRefreshTimer = null;

async function publicApi(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  const payload = await response.json();
  return payload && payload.ok === true && Array.isArray(payload.data)
    ? payload.data
    : payload;
}

function residentLevelState(sensor) {
  if (sensor.device_status === "OFFLINE") return "offline";
  if (sensor.water_level >= sensor.critical_level) return "critical";
  if (sensor.water_level >= sensor.warning_level) return "warning";
  return "safe";
}

function renderResidentOverview(sensors, centers) {
  const activeSensors = sensors.filter((sensor) => sensor.is_active);
  const highestState = activeSensors.reduce((current, sensor) => {
    const rank = { offline: -1, safe: 0, warning: 1, critical: 2 };
    const next = residentLevelState(sensor);
    return rank[next] > rank[current] ? next : current;
  }, "offline");
  const headlineMap = {
    offline: "Live sensor connection is currently offline.",
    safe: "Current flood condition is safe.",
    warning: "Flood warning is active.",
    critical: "Critical flood condition detected.",
  };
  residentHeadline.textContent = headlineMap[highestState];
  residentLead.textContent =
    highestState === "offline"
      ? "The last known readings remain visible while the system waits for a new sensor update."
      : highestState === "safe"
      ? "Continue monitoring official updates and keep your household prepared."
      : "Review alerts, follow official evacuation guidance, and move early if instructed.";
  residentQuickStats.innerHTML = `
    <article>
      <span>${activeSensors.length}</span>
      <p>Live sensors</p>
    </article>
    <article>
      <span>${centers.length}</span>
      <p>Centers</p>
    </article>
    <article>
      <span>${highestState}</span>
      <p>Status</p>
    </article>
  `;
  document.body.dataset.residentStatus = highestState;
}

function renderResidentAlerts(alerts) {
  residentAlerts.innerHTML = alerts.length
    ? alerts
        .map(
          (alert) => `
            <article class="resident-alert-card">
              <div class="badge ${alert.severity}">${alert.severity}</div>
              <h3>${alert.sensor_name}</h3>
              <p>${alert.message}</p>
              <a href="#routes">View route guidance</a>
            </article>
          `,
        )
        .join("")
    : `<p class="muted">No active alerts right now.</p>`;
}

function renderResidentRoutes(routes) {
  residentRoutes.innerHTML = routes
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
            <span>Destination center</span>
            <strong>${route.center_name}</strong>
            <small>${route.center_address}</small>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderResidentLevels(sensors) {
  const activeSensors = sensors.filter((sensor) => sensor.is_active);
  residentLevels.innerHTML = activeSensors
    .map((sensor) => {
      const state = residentLevelState(sensor);
      return `
        <article class="resident-level-card">
          <div class="badge ${state}">${state}</div>
          <h3>${sensor.name}</h3>
          <p>${sensor.location}</p>
          <strong class="resident-level-value">${sensor.water_level.toFixed(2)} m</strong>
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
}

function renderResidentMap(centers) {
  if (!window.L) return;
  if (!residentMap) {
    residentMap = L.map("residentMap");
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(residentMap);
  }
  residentLayers.forEach((layer) => layer.remove());
  residentLayers = [];
  const bounds = [];
  centers.forEach((center) => {
    const marker = L.marker([center.latitude, center.longitude])
      .bindPopup(`<strong>${center.name}</strong><br>${center.address}`)
      .addTo(residentMap);
    residentLayers.push(marker);
    bounds.push([center.latitude, center.longitude]);
  });
  if (bounds.length) residentMap.fitBounds(bounds, { padding: [32, 32] });
}

function showResidentView(view) {
  residentViewLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.residentView === view);
  });
  residentViews.forEach((panel) => {
    panel.classList.toggle("resident-view-active", panel.id === view);
  });
  if (view === "routes" && residentMap) {
    window.setTimeout(() => residentMap.invalidateSize(), 50);
  }
}

async function loadResidentPortal() {
  const [overview, alerts, routes, centers] = await Promise.all([
    publicApi("/api/public/overview"),
    publicApi("/api/public/alerts"),
    publicApi("/api/public/routes"),
    publicApi("/api/public/centers"),
  ]);
  renderResidentOverview(overview.sensors, centers);
  renderResidentAlerts(alerts);
  renderResidentRoutes(routes);
  renderResidentLevels(overview.sensors);
  renderResidentMap(centers);
}

loadResidentPortal();

function scheduleResidentRefresh() {
  window.clearTimeout(residentRefreshTimer);
  residentRefreshTimer = window.setTimeout(() => {
    loadResidentPortal().catch(() => {});
  }, 250);
}

function startResidentPollingFallback() {
  if (residentPollingIntervalId) return;
  residentPollingIntervalId = window.setInterval(() => {
    loadResidentPortal().catch(() => {});
  }, 5000);
}

function stopResidentPollingFallback() {
  if (!residentPollingIntervalId) return;
  window.clearInterval(residentPollingIntervalId);
  residentPollingIntervalId = null;
}

function startResidentRealtimeUpdates() {
  if (!window.io || residentSocket) return;
  residentSocket = window.io({
    reconnection: true,
  });
  residentSocket.on("connect", () => {
    stopResidentPollingFallback();
    scheduleResidentRefresh();
  });
  residentSocket.on("disconnect", startResidentPollingFallback);
  residentSocket.on("connect_error", startResidentPollingFallback);
  ["new_reading", "alert_created", "device_status_changed"].forEach((eventName) => {
    residentSocket.on(eventName, scheduleResidentRefresh);
  });
}

startResidentRealtimeUpdates();
startResidentPollingFallback();

document.querySelectorAll("[data-resident-view]").forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    const view = link.dataset.residentView;
    history.replaceState(null, "", `#${view}`);
    showResidentView(view);
  });
});

const initialResidentView = window.location.hash.replace("#", "") || "home";
showResidentView(
  residentViews.some((view) => view.id === initialResidentView)
    ? initialResidentView
    : "home",
);

window.addEventListener("hashchange", () => {
  const nextView = window.location.hash.replace("#", "") || "home";
  showResidentView(
    residentViews.some((view) => view.id === nextView) ? nextView : "home",
  );
});
