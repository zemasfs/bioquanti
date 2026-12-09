#include <HX711.h>
HX711 balanca;
const byte PIN_DT = 3;
const byte PIN_SCK = 2;
const unsigned long INTERVALO_MS = 100;
unsigned long ultimo = 0;
void setup() {
  Serial.begin(115200);
  balanca.begin(PIN_DT, PIN_SCK);
  Serial.println("ms,raw");
}
void loop() {
  if (millis() - ultimo >= INTERVALO_MS && balanca.is_ready()) {
    ultimo = millis();
    long raw = balanca.read();
    Serial.print(ultimo);
    Serial.print(',');
    Serial.println(raw);
  }
}
