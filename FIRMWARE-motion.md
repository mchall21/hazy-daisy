# Cardputer-Adv motion streaming (BMI270 → BLE)

The web games (Theremin + Let's Dance) listen for a new line over the same
Nordic UART characteristic the keyboard already uses:

```json
{"cmd":"motion","ax":0.01,"ay":0.02,"az":0.98}
```

`ax/ay/az` are the accelerometer reading in **g** (gravity units). The browser
derives tilt-up (pitch) and tilt-side (roll) from the gravity vector, so you do
**not** need to do any math on the device — just stream raw accel a few times a
second. (You may instead send pre-normalized `{"cmd":"motion","tiltUp":-1..1,
"tiltSide":-1..1}` if you prefer; the web side accepts either.)

## Arduino snippet

The Cardputer-Adv has the BMI270 on the internal I²C bus. Using M5Unified
(which already wraps the IMU), add this alongside your existing BLE TX code.

```cpp
#include <M5Unified.h>

// You already have something like this from the keyboard app:
extern BLECharacteristic* txCharacteristic;   // the NUS TX characteristic
static uint32_t lastMotionMs = 0;

void setupMotion() {
  auto cfg = M5.config();
  M5.begin(cfg);
  M5.Imu.begin();            // initializes the BMI270
}

void sendMotion() {
  // ~15 Hz is plenty for a theremin and keeps BLE traffic light.
  uint32_t now = millis();
  if (now - lastMotionMs < 66) return;
  lastMotionMs = now;

  float ax, ay, az;
  if (!M5.Imu.getAccel(&ax, &ay, &az)) return;

  char buf[80];
  // 2 decimals is enough resolution and keeps the packet small.
  int n = snprintf(buf, sizeof(buf),
      "{\"cmd\":\"motion\",\"ax\":%.2f,\"ay\":%.2f,\"az\":%.2f}\n",
      ax, ay, az);

  if (txCharacteristic) {
    txCharacteristic->setValue((uint8_t*)buf, n);
    txCharacteristic->notify();
  }
}

void loop() {
  M5.update();
  // ... your existing keyboard scan / key sending ...
  sendMotion();
}
```

### Notes
- Keep sending the keyboard `{"cmd":"key",...}` lines as before — the web link
  handles both message types on the same characteristic.
- The web side already clamps and smooths, so jitter is fine.
- If the device is held screen-up and flat, `az ≈ 1`, `ax ≈ ay ≈ 0` → the
  theremin sits mid-range. Tilt the **top edge up** to raise pitch; tilt
  **left/right** to swell volume / pick a dance arrow.
- No firmware change is required just to *try* the games — touch/drag (and a
  phone/tablet's own tilt sensor) already work in the browser today. The
  firmware change is what makes the **Cardputer** itself control them.
```
