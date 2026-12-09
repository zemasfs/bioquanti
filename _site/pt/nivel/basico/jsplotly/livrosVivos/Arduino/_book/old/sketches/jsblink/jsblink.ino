const byte PINO_LED = 8;
const unsigned long MEIO_PERIODO_MS = 500;
const unsigned long AMOSTRAGEM_MS = 20;

unsigned long ultimaTroca = 0;
unsigned long ultimaAmostra = 0;
bool estado = false;

void setup() {
  pinMode(PINO_LED, OUTPUT);
  digitalWrite(PINO_LED, LOW);
  Serial.begin(115200);
}

void loop() {
  unsigned long agora = millis();

  if (agora - ultimaTroca >= MEIO_PERIODO_MS) {
    ultimaTroca += MEIO_PERIODO_MS;
    estado = !estado;
    digitalWrite(PINO_LED, estado ? HIGH : LOW);
  }

  if (agora - ultimaAmostra >= AMOSTRAGEM_MS) {
    ultimaAmostra += AMOSTRAGEM_MS;
    Serial.print(agora);
    Serial.print(',');
    Serial.println(estado ? 1 : 0);
  }
}
