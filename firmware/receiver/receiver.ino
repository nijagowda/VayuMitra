#include <WiFi.h>
#include <esp_now.h>

typedef struct {
  char team[10];
  int pkt;
  float temp, pres, alt, pitch, roll;
  int aqi;
} SensorData;

SensorData data;

void onDataRecv(const esp_now_recv_info_t *info, const uint8_t *incomingData, int len) {
  memcpy(&data, incomingData, sizeof(data));
  Serial.println("==================");
  Serial.printf("Pkt:   %d\n",       data.pkt);
  Serial.printf("Temp:  %.2f C\n",   data.temp);
  Serial.printf("Pres:  %.2f hPa\n", data.pres);
  Serial.printf("Alt:   %.2f m\n",   data.alt);
  Serial.printf("Pitch: %.2f deg\n", data.pitch);
  Serial.printf("Roll:  %.2f deg\n", data.roll);
  Serial.printf("AQI:   %d\n",       data.aqi);
}

void setup() {
  Serial.begin(115200);
  delay(2000);
  WiFi.mode(WIFI_STA);
  esp_now_init();
  esp_now_register_recv_cb(onDataRecv);
  Serial.println("Receiver ready! Waiting for data...");
}

void loop() {}
