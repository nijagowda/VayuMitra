#include <Wire.h>
#include <WiFi.h>
#include <esp_now.h>
#include <ArduinoJson.h>
#include <BME280I2C.h>

#define MPU 0x68
#define RECEIVER_MAC {0x84, 0xCC, 0xA8, 0x5C, 0x23, 0xC8}

TwoWire I2C_MPU = TwoWire(1);

BME280I2C::Settings settings(
  BME280::OSR_X1, BME280::OSR_X1, BME280::OSR_X1,
  BME280::Mode_Normal,
  BME280::StandbyTime_1000ms,
  BME280::Filter_Off,
  BME280::SpiEnable_False,
  BME280I2C::I2CAddr_0x76
);

BME280I2C bmp(settings);

typedef struct {
  char team[10];
  int pkt;
  float temp, pres, alt, pitch, roll;
  int aqi;
} SensorData;

SensorData data;
esp_now_peer_info_t peerInfo;
int pktCount = 0;

void onDataSent(const wifi_tx_info_t *info, esp_now_send_status_t status) {
  Serial.printf("Send: %s\n", status == ESP_NOW_SEND_SUCCESS ? "OK" : "FAIL");
}

void setup() {
  Serial.begin(115200);
  delay(2000);

  // BMP280 on D18/D19
  digitalWrite(18, HIGH); digitalWrite(19, HIGH);
  pinMode(18, INPUT_PULLUP); pinMode(19, INPUT_PULLUP);
  Wire.begin(18, 19);
  delay(500);
  while(!bmp.begin()) { Serial.println("BMP280 not found!"); delay(1000); }
  Serial.println("BMP280 OK!");

  // MPU-6050 on D21/D22
  digitalWrite(21, HIGH); digitalWrite(22, HIGH);
  pinMode(21, INPUT_PULLUP); pinMode(22, INPUT_PULLUP);
  I2C_MPU.begin(21, 22);
  I2C_MPU.beginTransmission(MPU);
  I2C_MPU.write(0x6B); I2C_MPU.write(0x00);
  I2C_MPU.endTransmission();
  Serial.println("MPU-6050 OK!");

  // WiFi + ESP-NOW
  WiFi.mode(WIFI_STA);
  esp_now_init();
  esp_now_register_send_cb(onDataSent);
  uint8_t receiverMac[] = RECEIVER_MAC;
  memcpy(peerInfo.peer_addr, receiverMac, 6);
  peerInfo.channel = 0; peerInfo.encrypt = false;
  esp_now_add_peer(&peerInfo);
  Serial.println("ESP-NOW ready!");
}

void loop() {
  float temp(NAN), hum(NAN), pres(NAN);
  bmp.read(pres, temp, hum, BME280::TempUnit_Celsius, BME280::PresUnit_hPa);
  float alt = 44330.0 * (1.0 - pow(pres / 1013.25, 0.1903));

  I2C_MPU.beginTransmission(MPU);
  I2C_MPU.write(0x3B);
  I2C_MPU.endTransmission(false);
  I2C_MPU.requestFrom(MPU, 14, true);
  int16_t ax = I2C_MPU.read() << 8 | I2C_MPU.read();
  int16_t ay = I2C_MPU.read() << 8 | I2C_MPU.read();
  int16_t az = I2C_MPU.read() << 8 | I2C_MPU.read();
  I2C_MPU.read(); I2C_MPU.read();
  I2C_MPU.read() << 8 | I2C_MPU.read();
  I2C_MPU.read() << 8 | I2C_MPU.read();
  I2C_MPU.read() << 8 | I2C_MPU.read();

  strcpy(data.team, "EEHOO");
  data.pkt = ++pktCount;
  data.temp = temp; data.pres = pres; data.alt = alt;
  data.pitch = atan2(ay, az) * 180.0 / PI;
  data.roll  = atan2(ax, az) * 180.0 / PI;
  data.aqi   = analogRead(34);

  uint8_t receiverMac[] = RECEIVER_MAC;
  esp_now_send(receiverMac, (uint8_t*)&data, sizeof(data));

  Serial.printf("Pkt:%d Temp:%.1f Alt:%.1f AQI:%d\n",
    pktCount, temp, alt, data.aqi);
  delay(1000);
}
