// JSVolt - Arduino Nano ATmega328P, entrada A0, USB 115200
const unsigned long INTERVALO = 100;
unsigned long anterior = 0;
void setup() {
  analogReference(DEFAULT);
  Serial.begin(115200);
  Serial.println(F("t,adc,fonte"));
}
void loop() {
  unsigned long agora = millis();
  if (agora - anterior < INTERVALO) return;
  anterior = agora;
  int adc = analogRead(A0);
  Serial.print(agora / 1000.0, 3);
  Serial.print(','); Serial.print(adc); Serial.println(F(",NANO"));
}
