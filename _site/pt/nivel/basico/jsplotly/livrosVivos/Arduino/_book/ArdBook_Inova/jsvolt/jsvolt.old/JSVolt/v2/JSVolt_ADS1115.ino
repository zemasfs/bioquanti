// JSVolt - Nano + ADS1115 (biblioteca Adafruit ADS1X15)
#include <Wire.h>
#include <Adafruit_ADS1X15.h>
Adafruit_ADS1115 ads;
// Altere apenas GANHO; computeVolts fornece o fator correspondente.
const adsGain_t GANHO = GAIN_ONE;
unsigned long anterior = 0;
void setup() {
  Serial.begin(115200);
  if (!ads.begin(0x48)) {
    Serial.println(F("ERRO: ADS1115 ausente"));
    while (true) delay(1000);
  }
  ads.setGain(GANHO);
  ads.setDataRate(RATE_ADS1115_128SPS);
  Serial.println(F("t,adc,fonte,fsr"));
}
void loop() {
  unsigned long agora = millis();
  if (agora - anterior < 100) return;
  anterior = agora;
  int16_t adc = ads.readADC_SingleEnded(0);
  Serial.print(agora / 1000.0, 3);
  Serial.print(','); Serial.print(adc); Serial.print(F(",ADS,"));
  Serial.println(ads.computeVolts(16384) * 2.0f, 3);
}
