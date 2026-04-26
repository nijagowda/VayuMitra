# VayuMitra 🛰️
### Altitude-Based Air Quality Profiling CanSAT
**Team Eehoo | KLE Institute of Technology, Hubballi | IEEE AESS KLEIT CanSAT Competition 2025-26**

---

## Mission

VayuMitra is a CanSAT (satellite in a soda can) that measures air quality at different altitudes during a helium balloon flight. It detects **thermal inversion layers** that trap pollution near the ground in tier-2 Karnataka cities like Hubballi-Dharwad — data that no ground-level AQI station can provide.

---

## Team

| Name | USN | Role |
|------|-----|------|
| Nijagowda Patil | 2KE24EC082 | Team Lead / Firmware & Integration |
| Md Aiyan Inamdar | 2KE24EC077 | Hardware / Circuit Design / Sensors |
| Md Saifali Abbunavar | 2KE24EC078 | Ground Station / Dashboard |

**Faculty Advisor:** Dr. Puneeth Thotad, EC Department, KLEIT Hubballi

---

## Hardware

| Component | Purpose | Notes |
|-----------|---------|-------|
| ESP32 WROOM-32 (main) | MCU + WiFi AP + sensors | 240MHz dual core |
| ESP32 WROOM-32 (receiver) | Ground station relay | ESP-NOW receiver |
| BMP280 | Pressure / Temperature / Altitude | Chip ID 0x58 — I2C 0x76 |
| MPU-6050 (clone) | Pitch / Roll orientation | WHO_AM_I=0x70 — raw register mode |
| MQ-135 | AQI / Air quality analog | Heater needs 5V |
| LiPo battery | Power | Via TP4056 protection module |

---

## Pin Connections

### BMP280
| BMP280 Pin | ESP32 Pin | Notes |
|-----------|-----------|-------|
| VCC | 3.3V | |
| GND | GND | |
| SDA | D18 | Internal pull-up enabled |
| SCL | D19 | Internal pull-up enabled |
| SDO | GND | Forces I2C address 0x76 |
| CSB | 3.3V | Selects I2C mode |

### MPU-6050
| MPU-6050 Pin | ESP32 Pin | Notes |
|-------------|-----------|-------|
| VCC | 3.3V | |
| GND | GND | |
| SDA | D21 | Internal pull-up enabled |
| SCL | D22 | Internal pull-up enabled |
| AD0 | GND | Forces I2C address 0x68 |
| INT | — | Not connected |

### MQ-135
| MQ-135 Pin | ESP32 Pin | Notes |
|-----------|-----------|-------|
| VCC | VIN (5V) | Heater needs 5V not 3.3V |
| GND | GND | |
| AO | D34 | ADC1_CH6 — WiFi safe |
| DO | — | Not connected |

> **Note:** No external pull-up resistors used. ESP32 internal pull-ups enabled via `pinMode(pin, INPUT_PULLUP)` on all I2C pins.

---

## Libraries

Install these in Arduino IDE via **Tools → Manage Libraries:**

| Library | Search Term | Author |
|---------|------------|--------|
| BME280 | `BME280` | Tyler Glenn |
| ArduinoJson | `ArduinoJson` | Benoit Blanchon |

**Board:** ESP32 Dev Module
**Board URL:**
```
https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json
```

---

## WiFi Setup

ESP32 runs as a **WiFi Access Point:**
- SSID: `CanSAT_Eehoo`
- Password: `eehoo2026`
- Data URL: `http://192.168.4.1/data`

### JSON Packet Format
```json
{
  "team": "EEHOO",
  "pkt": 1,
  "temp": 28.5,
  "pres": 1011.2,
  "alt": 18.4,
  "pitch": -1.2,
  "roll": 0.5,
  "aqi": 1728
}
```

---

## ESP-NOW Communication

Second ESP32 MAC address: `84:CC:A8:5C:23:C8`

```
Main ESP32 (sensors) → ESP-NOW → Receiver ESP32 → Serial / WiFi → Laptop Dashboard
```

---

## Code Structure

```
VayuMitra/
├── firmware/
│   ├── sender/          ← Main ESP32 (sensors + WiFi + ESP-NOW sender)
│   │   └── sender.ino
│   └── receiver/        ← Second ESP32 (ESP-NOW receiver)
│       └── receiver.ino
├── dashboard/           ← React ground station dashboard
│   └── src/
└── README.md
```

---

## Sender Code (Main ESP32)

```cpp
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
```

---

## Receiver Code (Second ESP32)

```cpp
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
```

---

## Dashboard

React + Recharts ground station. Fetches `http://192.168.4.1/data` every 1 second.

**Features:**
- Live temperature, pressure, humidity, altitude cards
- AQI colour-coded gauge (green/yellow/red)
- Altitude vs AQI live chart
- Pitch/Roll orientation display
- Packet counter + connection status
- CSV export
- Thermal inversion auto-detection

---

## CanSAT Physical Specs

| Parameter | Value | Limit |
|-----------|-------|-------|
| Outer Diameter | 64 mm | ≤ 66 mm |
| Height | 112 mm | ≤ 115 mm |
| Wall Thickness | 2.0 mm | ≥ 1 mm |
| Total Mass | ≤ 290 g | ≤ 350 g |
| Material | PLA (3D printed) | — |
| Rope attachment | 8mm ID top loop | Required |

---

## Known Issues & Decisions

- BMP280 sold as BME280 — confirmed via chip ID register (0x58 = BMP280, no humidity)
- MPU-6050 is a clone chip (WHO_AM_I = 0x70) — driven via raw I2C registers, library doesn't work
- Two separate I2C buses used (Wire + TwoWire(1)) to avoid address conflicts
- No external pull-up resistors — using ESP32 internal pull-ups
- MQ-135 needs 2 min warmup after power-on for stable readings

---

## License

MIT License — free to use with attribution.

---

*VayuMitra — Making the Invisible Visible* 🌬️
