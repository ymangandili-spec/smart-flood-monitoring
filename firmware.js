const firmwareForm = document.querySelector("#firmwareForm");
const firmwareList = document.querySelector("#firmwareList");

async function firmwareApi(path, options) {
  const response = await fetch(path, options);
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

async function loadFirmware() {
  const payload = await firmwareApi("/api/firmware");
  firmwareList.innerHTML = payload.data.length
    ? payload.data
        .map(
          (item) => `
            <article class="device-card">
              <div class="device-card-head">
                <div>
                  <div class="badge ${item.is_active ? "safe" : "offline"}">
                    ${item.is_active ? "active" : "inactive"}
                  </div>
                  <h3>Version ${item.version}</h3>
                </div>
                <code>${item.device_type}</code>
              </div>
              <p>${item.original_name}</p>
              <p class="muted">SHA-256 ${item.checksum_sha256}</p>
              <p class="muted">Published ${new Date(item.created_at).toLocaleString()}</p>
            </article>
          `,
        )
        .join("")
    : `<p class="muted">No firmware uploaded yet.</p>`;
}

firmwareForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = new FormData();
  body.append("version", document.querySelector("#firmwareVersion").value);
  body.append("device_type", document.querySelector("#firmwareDeviceType").value);
  body.append("release_notes", document.querySelector("#firmwareNotes").value);
  body.append("firmware", document.querySelector("#firmwareFile").files[0]);
  await firmwareApi("/api/firmware", { method: "POST", body });
  firmwareForm.reset();
  document.querySelector("#firmwareDeviceType").value = "esp32-flood-sensor";
  await loadFirmware();
});

loadFirmware();
