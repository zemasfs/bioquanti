#include <Wire.h>
#include "MAX30105.h"
MAX30105 sensor;
const uint32_t INTERVALO_MS = 20;
uint32_t ultimo = 0;
void setup() {
  Serial.begin(115200);
  Wire.begin();
  if (!sensor.begin(Wire, I2C_SPEED_FAST)) {
    Serial.println("ERRO: MAX30102 nao encontrado");
    while (true) delay(1000);
  }
  sensor.setup(0x1F, 4, 2, 100, 411, 4096);
  sensor.setPulseAmplitudeGreen(0);
  Serial.println("ms,ir,red");
}
void loop() {
  sensor.check();
  if (millis() - ultimo >= INTERVALO_MS && sensor.available()) {
    ultimo = millis();
    uint32_t ir = sensor.getIR();
    uint32_t red = sensor.getRed();
    sensor.nextSample();
    Serial.print(ultimo); Serial.print(',');
    Serial.print(ir); Serial.print(','); Serial.println(red);
  }
}
