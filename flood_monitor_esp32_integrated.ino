#define BLYNK_TEMPLATE_ID "Flood Monitoring"
#define BLYNK_TEMPLATE_NAME "FloodMonitor"
#define BLYNK_AUTH_TOKEN "REPLACE_WITH_YOUR_BLYNK_TOKEN"

#include <WiFi.h>
#include <WiFiManager.h>
#include <Preferences.h>
#include <BlynkSimpleEsp32.h>
#include <HTTPClient.h>

#define TRIG_PIN 5
#define ECHO_PIN 18
#define GREEN_LED 25
#define YELLOW_LED 26
#define RED_LED 27
#define BUZZER 23

Preferences prefs;

char sensorHeightInput[10] = "150";
char warningInput[10] = "100";
char dangerInput[10] = "50";
char serverUrlInput[100] = "http://192.168.1.18:3000/api/readings";
char bindingCodeInput[16] = "FS-0001";
char deviceTokenInput[80] = "";

float sensorHeight = 150;
float warningDistance = 100;
float dangerDistance = 50;
String serverUrl = "http://192.168.1.18:3000/api/readings";
String bindingCode = "FS-0001";
String deviceToken = "";

long duration;
float distance;
float waterDepth;

bool dangerSent = false;
unsigned long lastWebSend = 0;
const unsigned long WEB_SEND_INTERVAL = 10000;

void warningBeep() {
  digitalWrite(BUZZER, HIGH);
  delay(200);
  digitalWrite(BUZZER, LOW);
  delay(800);
}

void dangerBeep() {
  digitalWrite(BUZZER, HIGH);
  delay(200);
  digitalWrite(BUZZER, LOW);
  delay(200);
}

float readDistance() {
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);

  duration = pulseIn(ECHO_PIN, HIGH, 30000);
  if (duration == 0) {
    return -1;
  }
  return duration * 0.034 / 2;
}

String currentStatusLabel() {
  if (distance > warningDistance) {
    return "SAFE";
  }
  if (distance <= warningDistance && distance > dangerDistance) {
    return "WARNING";
  }
  return "DANGER";
}

void sendToWebSystem(float waterDepthCm) {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  unsigned long now = millis();
  if (now - lastWebSend < WEB_SEND_INTERVAL) {
    return;
  }
  lastWebSend = now;

  HTTPClient http;
  http.begin(serverUrl);
  http.addHeader("Content-Type", "application/json");
  if (deviceToken.length() > 0) {
    http.addHeader("x-device-token", deviceToken);
  }

  float waterDepthMeters = waterDepthCm / 100.0;

  String payload = "{";
  payload += "\"binding_code\":\"";
  payload += bindingCode;
  payload += "\",";
  payload += "\"distance_cm\":";
  payload += String(distance, 2);
  payload += ",";
  payload += "\"water_depth_cm\":";
  payload += String(waterDepthCm, 2);
  payload += ",";
  payload += "\"water_level\":";
  payload += String(waterDepthMeters, 2);
  payload += ",";
  payload += "\"status\":\"";
  payload += currentStatusLabel();
  payload += "\"";
  payload += "}";

  int httpCode = http.POST(payload);
  Serial.print("Web POST code: ");
  Serial.println(httpCode);
  if (httpCode < 0) {
    Serial.print("HTTP error: ");
    Serial.println(http.errorToString(httpCode));
  }
  http.end();
}

void setupPortal() {
  prefs.begin("flood", false);

  String savedHeight = prefs.getString("height", "150");
  String savedWarning = prefs.getString("warning", "100");
  String savedDanger = prefs.getString("danger", "50");
  String savedServerUrl = prefs.getString("server_url", "http://192.168.1.18:3000/api/readings");
  String savedBindingCode = prefs.getString("binding_code", "FS-0001");
  String savedDeviceToken = prefs.getString("device_token", "");

  savedHeight.toCharArray(sensorHeightInput, 10);
  savedWarning.toCharArray(warningInput, 10);
  savedDanger.toCharArray(dangerInput, 10);
  savedServerUrl.toCharArray(serverUrlInput, 100);
  savedBindingCode.toCharArray(bindingCodeInput, 16);
  savedDeviceToken.toCharArray(deviceTokenInput, 80);

  WiFiManager wm;

  WiFiManagerParameter custom_height("height", "Sensor Height in cm", sensorHeightInput, 10);
  WiFiManagerParameter custom_warning("warning", "Warning Distance in cm", warningInput, 10);
  WiFiManagerParameter custom_danger("danger", "Danger Distance in cm", dangerInput, 10);
  WiFiManagerParameter custom_server_url("server_url", "Server URL", serverUrlInput, 100);
  WiFiManagerParameter custom_binding_code("binding_code", "Device Binding Code", bindingCodeInput, 16);
  WiFiManagerParameter custom_device_token("device_token", "Device API Token", deviceTokenInput, 80);

  wm.addParameter(&custom_height);
  wm.addParameter(&custom_warning);
  wm.addParameter(&custom_danger);
  wm.addParameter(&custom_server_url);
  wm.addParameter(&custom_binding_code);
  wm.addParameter(&custom_device_token);

  bool connected = wm.autoConnect("FloodMonitor_Setup");
  if (!connected) {
    ESP.restart();
  }

  prefs.putString("height", custom_height.getValue());
  prefs.putString("warning", custom_warning.getValue());
  prefs.putString("danger", custom_danger.getValue());
  prefs.putString("server_url", custom_server_url.getValue());
  prefs.putString("binding_code", custom_binding_code.getValue());
  prefs.putString("device_token", custom_device_token.getValue());

  sensorHeight = String(custom_height.getValue()).toFloat();
  warningDistance = String(custom_warning.getValue()).toFloat();
  dangerDistance = String(custom_danger.getValue()).toFloat();
  serverUrl = String(custom_server_url.getValue());
  bindingCode = String(custom_binding_code.getValue());
  deviceToken = String(custom_device_token.getValue());

  Serial.println("Setup Saved!");
}

void setup() {
  Serial.begin(115200);
  delay(1000);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  pinMode(GREEN_LED, OUTPUT);
  pinMode(YELLOW_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);

  setupPortal();

  Blynk.config(BLYNK_AUTH_TOKEN);
  Blynk.connect();

  Serial.println("FULL SMART FLOOD SYSTEM STARTED");
  Serial.print("IP Address: ");
  Serial.println(WiFi.localIP());
  Serial.print("Sensor Height: ");
  Serial.println(sensorHeight);
  Serial.print("Warning Distance: ");
  Serial.println(warningDistance);
  Serial.print("Danger Distance: ");
  Serial.println(dangerDistance);
  Serial.print("Server URL: ");
  Serial.println(serverUrl);
  Serial.print("Binding Code: ");
  Serial.println(bindingCode);
  Serial.print("Device Token Set: ");
  Serial.println(deviceToken.length() > 0 ? "YES" : "NO");
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi lost. Reconnecting...");
    WiFi.reconnect();
    delay(3000);
  }

  Blynk.run();
  distance = readDistance();

  if (distance < 0) {
    Serial.println("Sensor Error");
    Blynk.virtualWrite(V1, "SENSOR ERROR");
    delay(1000);
    return;
  }

  waterDepth = sensorHeight - distance;
  if (waterDepth < 0) {
    waterDepth = 0;
  }

  Serial.print("Distance: ");
  Serial.print(distance);
  Serial.println(" cm");
  Serial.print("Water Depth: ");
  Serial.print(waterDepth);
  Serial.println(" cm");

  Blynk.virtualWrite(V0, distance);
  Blynk.virtualWrite(V4, waterDepth);
  Blynk.virtualWrite(V3, "ONLINE");

  sendToWebSystem(waterDepth);

  if (distance > warningDistance) {
    dangerSent = false;
    digitalWrite(GREEN_LED, HIGH);
    digitalWrite(YELLOW_LED, LOW);
    digitalWrite(RED_LED, LOW);
    digitalWrite(BUZZER, LOW);
    Blynk.virtualWrite(V1, "SAFE");
    Blynk.virtualWrite(V5, 255);
    Blynk.virtualWrite(V6, 0);
    Blynk.virtualWrite(V2, 0);
    Serial.println("STATUS: SAFE");
  } else if (distance <= warningDistance && distance > dangerDistance) {
    digitalWrite(GREEN_LED, LOW);
    digitalWrite(YELLOW_LED, HIGH);
    digitalWrite(RED_LED, LOW);
    warningBeep();
    Blynk.virtualWrite(V1, "WARNING");
    Blynk.virtualWrite(V5, 0);
    Blynk.virtualWrite(V6, 0);
    Blynk.virtualWrite(V2, 128);
    Serial.println("STATUS: WARNING");
  } else {
    digitalWrite(GREEN_LED, LOW);
    digitalWrite(YELLOW_LED, LOW);
    digitalWrite(RED_LED, HIGH);
    dangerBeep();
    Blynk.virtualWrite(V1, "DANGER FLOOD");
    Blynk.virtualWrite(V2, 255);
    Serial.println("STATUS: DANGER");
    if (!dangerSent) {
      Blynk.logEvent("flood_alert", "Critical flood level detected!");
      dangerSent = true;
    }
  }

  Serial.println("----------------------");
  delay(1000);
}
