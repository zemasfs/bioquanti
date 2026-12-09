// ArdBook | JSCond | Arduino Nano ATmega328P
const byte PINO_TDS = A0;
const byte N_AMOSTRAS = 16;
const unsigned long INTERVALO_MS = 250;
const float ADC_MAX = 1023.0;
const float VREF = 5.00;
unsigned long ultimoEnvio = 0;

void setup() {
  Serial.begin(115200);
  pinMode(PINO_TDS, INPUT);
}

void loop() {
  unsigned long agora = millis();
  if (agora - ultimoEnvio < INTERVALO_MS) return;
  ultimoEnvio = agora;

  unsigned long soma = 0;
  for (byte i = 0; i < N_AMOSTRAS; i++) {
    soma += analogRead(PINO_TDS);
  }
  float adc = soma / float(N_AMOSTRAS);
  float volts = adc * VREF / ADC_MAX;
  Serial.print(F("TDSRAW:"));
  Serial.print(adc, 1);
  Serial.print(F(",V:"));
  Serial.println(volts, 4);
}
