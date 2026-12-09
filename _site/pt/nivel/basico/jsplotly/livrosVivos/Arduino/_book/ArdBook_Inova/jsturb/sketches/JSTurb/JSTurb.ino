const byte PINO = A0;
const byte N = 32;
const unsigned long INTERVALO = 250;
unsigned long anterior = 0;
void setup() {
  Serial.begin(115200);
  analogReference(DEFAULT);
  Serial.println("t,adc");
}
void loop() {
  unsigned long agora = millis();
  if (agora - anterior < INTERVALO) return;
  anterior = agora;
  unsigned long soma = 0;
  for (byte i=0; i<N; i++) { soma += analogRead(PINO); delay(2); }
  Serial.print(agora / 1000.0, 3);
  Serial.print(',');
  Serial.println(soma / float(N), 3);
}
