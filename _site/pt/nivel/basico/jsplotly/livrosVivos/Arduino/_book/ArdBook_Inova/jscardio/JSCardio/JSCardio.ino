/* JSCardio - ArdBook - Nano ATmega328P + AD8232
   Uso exclusivo em bancada, sem conexão de eletrodos a pessoas.
   Serial: ms,adc,loPlus,loMinus,modo
   modo=0: AD8232; modo=1: simulador de bancada em software.
*/
const byte PIN_ECG = A0;
const byte PIN_LO_PLUS = 10;
const byte PIN_LO_MINUS = 11;
const bool SIMULACAO = false; // true: teste de software SEM eletrodos; false: leitura real do AD8232
const unsigned long PERIODO_US = 4000UL; // 250 amostras/segundo
unsigned long proximaAmostra = 0;

// Onda didatica sintética, NÃO é ECG clínico; amplitude numérica em unidades ADC.
int ondaSimulada(unsigned long ms) {
  const unsigned long fase = ms % 900UL; // ~66,7 batimentos/min
  int y = 340;
  // formas triangulares simples P-Q-R-S-T (somente para exercitar a cadeia de dados)
  struct Pulso {int centro; int largura; int amplitude;};
  const Pulso pulsos[] = {{135,50,16},{310,14,-45},{330,12,250},{354,18,-75},{560,110,42}};
  for (byte i=0; i<5; ++i) {
    int d = abs((int)fase - pulsos[i].centro);
    if (d < pulsos[i].largura) y += (long)pulsos[i].amplitude * (pulsos[i].largura - d) / pulsos[i].largura;
  }
  return constrain(y,0,1023);
}

void setup() {
  pinMode(PIN_LO_PLUS, INPUT);
  pinMode(PIN_LO_MINUS, INPUT);
  Serial.begin(115200);
  proximaAmostra = micros();
  Serial.println("# JSCardio; colunas: ms,adc,loPlus,loMinus,modo");
}

void loop() {
  unsigned long agora = micros();
  if ((long)(agora - proximaAmostra) < 0) return;
  proximaAmostra += PERIODO_US;
  unsigned long ms = millis();
  int valor = SIMULACAO ? ondaSimulada(ms) : analogRead(PIN_ECG);
  int loP = SIMULACAO ? 0 : digitalRead(PIN_LO_PLUS);
  int loM = SIMULACAO ? 0 : digitalRead(PIN_LO_MINUS);
  Serial.print(ms); Serial.print(',');
  Serial.print(valor); Serial.print(',');
  Serial.print(loP); Serial.print(',');
  Serial.print(loM); Serial.print(',');
  Serial.println(SIMULACAO ? 1 : 0);
}
