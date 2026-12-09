#include <Wire.h>
#include <BH1750.h> // Biblioteca BH1750, Christopher Laws
BH1750 luxmetro;
const unsigned long PERIODO_MS = 250;
unsigned long anterior = 0;
void setup() {
  Serial.begin(115200);
  Wire.begin();
  if (!luxmetro.begin(BH1750::CONTINUOUS_HIGH_RES_MODE_2, 0x23, &Wire)) {
    Serial.println("ERRO: BH1750 nao encontrado");
    while (true) delay(1000);
  }
  Serial.println("ms,lux");
}
void loop() {
  unsigned long agora = millis();
  if (agora - anterior >= PERIODO_MS) {
    anterior = agora;
    if (luxmetro.measurementReady()) {
      float lux = luxmetro.readLightLevel();
      if (lux >= 0) {
        Serial.print(agora);
        Serial.print(',');
        Serial.println(lux, 3);
      }
    }
  }
}
