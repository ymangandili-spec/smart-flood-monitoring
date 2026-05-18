#define BLYNK_TEMPLATE_ID "Flood Monitoring"
#define BLYNK_TEMPLATE_NAME "FloodMonitor"
#define BLYNK_AUTH_TOKEN "REPLACE_WITH_YOUR_BLYNK_TOKEN"

#include <WiFi.h>
#include <WiFiManager.h>
#include <Preferences.h>
#include <BlynkSimpleEsp32.h>
#include <HTTPClient.h>

// Change this to the IPv4 address of the computer running the web system.
// Example: "http://192.168.1.10:8000/api/readings"
const char* SERVER_URL = "http://YOUR_COMPUTER_IP:8000/api/readings";
const int SENSOR_ID = 1;

// Pins
#define TRIG_PIN 5
#define ECHO_PIN 18
#define GREEN_LED 25
#define YELLOW_LED 26
#define RED_LED 27
#define BUZZER 23

Preferences prefs;

// Default setup values
char sensorHeightInput[10] = "150";
char warningInput[10] = "100";
char dangerInput[10] = "50";

// Final values
float sensorHeight = 150;
float warningDistance = 100;
float dangerDistance = 50;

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
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");

  float waterDepthMeters = waterDepthCm / 100.0;

  String payload = "{";
  payload += "\"sensor_id\":";
  payload += SENSOR_ID;
  payload += ",";
  payload += "\"water_level\":";
  payload += String(waterDepthMeters, 2);
  payload += "}";

  int httpCode = http.POST(payload);

  Serial.print("Web POST code: ");
  Serial.println(httpCode);

  http.end();
}

void setupPortal() {
  prefs.begin("flood", false);

  String savedHeight = prefs.getString("height", "150");
  String savedWarning = prefs.getString("warning", "100");
  String savedDanger = prefs.getString("danger", "50");

  savedHeight.toCharArray(sensorHeightInput, 10);
  savedWarning.toCharArray(warningInput, 10);
  savedDanger.toCharArray(dangerInput, 10);

  WiFiManager wm;

  WiFiManagerParameter custom_height(
    "height",
    "Sensor Height in cm",
    sensorHeightInput,
    10
  );

  WiFiManagerParameter custom_warning(
    "warning",
    "Warning Distance in cm",
    warningInput,
    10
  );

  WiFiManagerParameter custom_danger(
    "danger",
    "Danger Distance in cm",
    dangerInput,
    10
  );

  wm.addParameter(&custom_height);
  wm.addParameter(&custom_warning);
  wm.addParameter(&custom_danger);

  bool connected = wm.autoConnect("FloodMonitor_Setup");

  if (!connected) {
    ESP.restart();
  }

  prefs.putString("height", custom_height.getValue());
  prefs.putString("warning", custom_warning.getValue());
  prefs.putString("danger", custom_danger.getValue());

  sensorHeight = String(custom_height.getValue()).toFloat();
  warningDistance = String(custom_warning.getValue()).toFloat();
  dangerDistance = String(custom_danger.getValue()).toFloat();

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
  }

  else if (distance <= warningDistance && distance > dangerDistance) {
    digitalWrite(GREEN_LED, LOW);
    digitalWrite(YELLOW_LED, HIGH);
    digitalWrite(RED_LED, LOW);

    warningBeep();

    Blynk.virtualWrite(V1, "WARNING");
    Blynk.virtualWrite(V5, 0);
    Blynk.virtualWrite(V6, 0);
    Blynk.virtualWrite(V2, 128);

    Serial.println("STATUS: WARNING");
  }

  else {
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
