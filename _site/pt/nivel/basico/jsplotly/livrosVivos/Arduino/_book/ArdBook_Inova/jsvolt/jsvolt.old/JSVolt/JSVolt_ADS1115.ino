// JSVolt - Nano + ADS1115 (biblioteca Adafruit ADS1X15)
#include <Wire.h>
#include <Adafruit_ADS1X15.h>
Adafruit_ADS1115 ads;
unsigned long anterior = 0;
void setup() {
  Serial.begin(115200);
  if (!ads.begin(0x48)) {
    Serial.println(F("ERRO: ADS1115 ausente"));
    while (true) delay(1000);
  }
  ads.setGain(GAIN_ONE); // +/-4.096 V, 125 uV/LSB
  ads.setDataRate(RATE_ADS1115_128SPS);
  Serial.println(F("t,adc,fonte"));
}
void loop() {
  unsigned long agora = millis();
  if (agora - anterior < 100) return;
  anterior = agora;
  int16_t adc = ads.readADC_SingleEnded(0);
  Serial.print(agora / 1000.0, 3);
  Serial.print(','); Serial.print(adc); Serial.println(F(",ADS"));
}
