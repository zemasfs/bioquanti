// ============================================================
// PAINEL TDS
// Arduino Nano ATmega328P + sensor analogico TDS
// Saida serial para JSPlotly / Web Serial
// ADC em 10 bits
// 2026
// ============================================================

const int PINO_TDS = A0;

const unsigned long INTERVALO_MS = 250;
unsigned long ultimoEnvio = 0;

// Media local para reduzir ruido
const int N_AMOSTRAS = 16;

// Arduino Nano: ADC de 10 bits
// 0 a 1023
const int ADC_BITS = 10;
const float ADC_MAX = 1023.0;

// Tensao de referencia nominal
const float VREF = 5.00;


// ============================================================
// SETUP
// ============================================================

void setup() {

  Serial.begin(115200);

  pinMode(PINO_TDS, INPUT);

  analogReference(DEFAULT);

  delay(500);
}


// ============================================================
// LOOP
// ============================================================

void loop() {

  unsigned long agora = millis();

  if (agora - ultimoEnvio >= INTERVALO_MS) {

    ultimoEnvio = agora;

    unsigned long soma = 0;

    for (int i = 0; i < N_AMOSTRAS; i++) {

      int leitura = analogRead(PINO_TDS);

      soma += leitura;

      delay(2);
    }

    float adc = soma / (float)N_AMOSTRAS;

    // Conversao ADC -> tensao
    float tensao = adc * VREF / ADC_MAX;

    // Formato esperado pelo JSPlotly:
    // TDSRAW:512.0,V:2.5024

    Serial.print("TDSRAW:");
    Serial.print(adc, 1);

    Serial.print(",V:");
    Serial.println(tensao, 4);
  }
}
