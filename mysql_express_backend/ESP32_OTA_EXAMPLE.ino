#include <HTTPClient.h>
#include <HTTPUpdate.h>

#define FIRMWARE_VERSION "1.0.0"
#define DEVICE_TYPE "esp32-flood-sensor"

String firmwareApiBase = "https://your-domain.example/api/firmware/latest";
String otaToken = "replace-with-device-ota-token";

void checkForFirmwareUpdate() {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  String url = firmwareApiBase;
  url += "?device_type=" DEVICE_TYPE;
  url += "&current_version=" FIRMWARE_VERSION;
  http.begin(url);
  http.addHeader("x-device-token", otaToken);
  int code = http.GET();
  if (code != 200) {
    http.end();
    return;
  }

  String payload = http.getString();
  http.end();

  // Parse the JSON with ArduinoJson in production and read:
  // data.update_available
  // data.download_url
  // data.checksum_sha256
  //
  // Then use ESPhttpUpdate.update(...) with HTTPS certificate validation.
  // Keep rollback enabled in the partition table and only mark the image valid
  // after the device boots and completes a health check.
}
