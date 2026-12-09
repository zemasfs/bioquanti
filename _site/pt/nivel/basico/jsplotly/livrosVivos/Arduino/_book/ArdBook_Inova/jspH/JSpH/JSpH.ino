// ====================================================
// JSpH - ArdBook / Bioquanti
// ESP32 + PH-4502C
// Aquisicao analogica e servidor Wi-Fi
// Versao experimental 1.0
// ====================================================

#include <WiFi.h>
#include <WebServer.h>

// Configuracao instrumental
const int PINO_PH = 34;
const int N_AMOSTRAS = 32;
const float FATOR_DIVISOR = 2.0;

const unsigned long INTERVALO_MS = 250;
unsigned long ultimoEnvio = 0;

// Variaveis de aquisicao
float adc = 0;
float vADC = 0;
float vPO = 0;
float tempo = 0;

// Configuracao Wi-Fi
const char* ssid = "JSpH-ArdBook";
const char* senha = "ardbook123";

WebServer server(80);


// ====================================================
// AQUISICAO
// ====================================================

void adquirir() {

  uint32_t somaADC = 0;
  uint32_t somaMV = 0;

  for (int i = 0; i < N_AMOSTRAS; i++) {

    somaADC += analogRead(PINO_PH);
    somaMV += analogReadMilliVolts(PINO_PH);

    delay(2);
  }

  adc = somaADC / (float) N_AMOSTRAS;

  vADC = somaMV / (1000.0 * N_AMOSTRAS);

  vPO = FATOR_DIVISOR * vADC;

  tempo = millis() / 1000.0;
}


// ====================================================
// ENDPOINT DE DADOS
// ====================================================

void enviarDados() {

  String json = "{";

  json += "\"t\":" + String(tempo, 3);
  json += ",\"adc\":" + String(adc, 2);
  json += ",\"vADC\":" + String(vADC, 4);
  json += ",\"vPO\":" + String(vPO, 4);

  json += "}";

  server.sendHeader("Cache-Control", "no-store");
  server.sendHeader("Access-Control-Allow-Origin", "*");

  server.send(200, "application/json", json);
}


// ====================================================
// PAGINA INICIAL DE TESTE
// ====================================================

void paginaInicial() {

  server.send(200, "text/html", R"HTML(

<!DOCTYPE html>
<html lang="pt-BR">
<head>

<meta charset="utf-8">
<meta name="viewport"
      content="width=device-width, initial-scale=1">

<title>JSpH - ArdBook</title>

<style>

body {
  font-family: Arial, sans-serif;
  background: #edf1f4;
  color: #334155;
  text-align: center;
  padding: 20px;
}

.painel {
  background: white;
  border: 1px solid #cbd5e1;
  border-radius: 14px;
  padding: 25px;
  max-width: 450px;
  margin: auto;
}

.valor {
  font-size: 38px;
  color: #087f8c;
  font-weight: bold;
}

</style>
</head>

<body>

<div class="painel">

  <h1>JSpH</h1>
  <p>ArdBook - Bioquanti</p>

  <p id="status">Conectando...</p>

  <hr>

  <p>ADC bruto</p>
  <div class="valor" id="adc">---</div>

  <p>Tensão no ESP32 (V)</p>
  <div class="valor" id="vadc">---</div>

  <p>Tensão do módulo (V)</p>
  <div class="valor" id="vpo">---</div>

  <p>Tempo (s): <span id="tempo">---</span></p>

</div>

<script>

async function atualizar() {

  try {

    const resposta = await fetch('/data');

    if (!resposta.ok) {
      throw new Error('Falha HTTP');
    }

    const d = await resposta.json();

    document.getElementById('adc').textContent =
      d.adc.toFixed(1);

    document.getElementById('vadc').textContent =
      d.vADC.toFixed(4);

    document.getElementById('vpo').textContent =
      d.vPO.toFixed(4);

    document.getElementById('tempo').textContent =
      d.t.toFixed(1);

    document.getElementById('status').textContent =
      '🟢 Wi-Fi conectado';

  } catch (erro) {

    document.getElementById('status').textContent =
      '🔴 Sem comunicação';

  } finally {

    setTimeout(atualizar, 500);

  }
}

atualizar();

</script>

</body>
</html>

)HTML");

}


// ====================================================
// SETUP
// ====================================================

void setup() {

  Serial.begin(115200);

  analogReadResolution(12);

  analogSetPinAttenuation(PINO_PH, ADC_11db);

  WiFi.mode(WIFI_AP);
  WiFi.softAP(ssid, senha);

  Serial.println();
  Serial.println("JSpH - ArdBook");
  Serial.print("IP: ");
  Serial.println(WiFi.softAPIP());

  adquirir();

  server.on("/", paginaInicial);
  server.on("/data", enviarDados);

  server.begin();

  Serial.println("Servidor iniciado!");
  Serial.println("t,adc,vADC,vPO");
}


// ====================================================
// LOOP
// ====================================================

void loop() {

  server.handleClient();

  if (millis() - ultimoEnvio >= INTERVALO_MS) {

    ultimoEnvio = millis();

    adquirir();

    Serial.printf(
      "%.3f,%.2f,%.4f,%.4f\n",
      tempo, adc, vADC, vPO
    );
  }
}
