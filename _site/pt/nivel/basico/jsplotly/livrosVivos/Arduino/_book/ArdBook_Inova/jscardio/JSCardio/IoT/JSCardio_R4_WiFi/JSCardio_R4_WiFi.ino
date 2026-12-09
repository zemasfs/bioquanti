/* JSCardio IoT — Arduino UNO R4 WiFi / WiFiS3
   Somente sinal ECG ARTIFICIAL para testes de bancada; sem eletrodos em pessoas.
   HTTP local: GET /data?after=N -> CSV seq,ms,adc,loPlus,loMinus,modo
   NOTA: HTTP sem criptografia; use apenas em rede local confiável.
*/
#include <WiFiS3.h>
const char WIFI_SSID[] = "TP-Link_407E";
const char WIFI_PASS[] = "47853102";
const bool SIMULACAO = true; // recomendado; false apenas bancada SEM pessoa
const uint8_t PIN_ECG=A0, PIN_LO_PLUS=10, PIN_LO_MINUS=11;
const uint32_t PERIOD_US = 4000; // 250 amostras/segundo
WiFiServer server(80);
uint32_t nextSample=0, sequence=0;

struct Sample {uint32_t seq, ms; uint16_t adc; uint8_t lp, lm, mode;};
const uint16_t BUFFER_SIZE=512;
Sample buffer[BUFFER_SIZE];
uint16_t head=0, stored=0;

int simulatedECG(uint32_t ms) {
  int y=340;
  int phase=ms%900;
  const int centers[]={135,310,330,354,560};
  const int widths[]={50,14,12,18,110};
  const int amps[]={16,-45,250,-75,42};
  for(int i=0;i<5;i++) {
    int d=abs(phase-centers[i]);
    if(d<widths[i]) y += (long)amps[i]*(widths[i]-d)/widths[i];
  }
  return constrain(y,0,1023);
}

void sampleOnce() {
  uint32_t ms=millis();
  Sample &s=buffer[head];
  s.seq=++sequence;
  s.ms=ms;
  s.adc= SIMULACAO ? simulatedECG(ms) : analogRead(PIN_ECG);
  s.lp= SIMULACAO ? 0 : digitalRead(PIN_LO_PLUS);
  s.lm= SIMULACAO ? 0 : digitalRead(PIN_LO_MINUS);
  s.mode= SIMULACAO ? 1 : 0;
  head=(head+1)%BUFFER_SIZE;
  if(stored<BUFFER_SIZE) stored++;
}
void sendHeaders(WiFiClient &c, const char *ctype) {
  c.println("HTTP/1.1 200 OK");
  c.print("Content-Type: ");c.println(ctype);
  c.println("Access-Control-Allow-Origin: *");
  c.println("Access-Control-Allow-Methods: GET, OPTIONS");
  c.println("Access-Control-Allow-Headers: Content-Type");
  c.println("Access-Control-Allow-Private-Network: true");
  c.println("Cache-Control: no-store");
  c.println("Connection: close");c.println();
}
void handleClient() {
  WiFiClient c=server.available(); if(!c) return;
  c.setTimeout(35);
  String first=c.readStringUntil('\n');first.trim();
  // Drena cabecalhos rapidamente para conexao de curta duracao.
  while(c.connected() && c.available()) {
    String h=c.readStringUntil('\n'); h.trim(); if(!h.length())break;
  }
  if(first.startsWith("OPTIONS ")) {
    c.println("HTTP/1.1 204 No Content");
    c.println("Access-Control-Allow-Origin: *");
    c.println("Access-Control-Allow-Methods: GET, OPTIONS");
    c.println("Access-Control-Allow-Headers: Content-Type");
    c.println("Access-Control-Allow-Private-Network: true");
    c.println("Connection: close");c.println();
  } else if(first.startsWith("GET /data")) {
    uint32_t after=0;
    int idx=first.indexOf("after=");
    if(idx>=0) after=strtoul(first.c_str()+idx+6,nullptr,10);
    sendHeaders(c,"text/plain; charset=utf-8");
    c.println("# JSCardio R4; seq,ms,adc,loPlus,loMinus,modo");
    // No maximo 90 amostras por requisicao (360 ms de dados)
    uint16_t start=(head+BUFFER_SIZE-stored)%BUFFER_SIZE;
    uint16_t printed=0;
    for(uint16_t i=0;i<stored && printed<90;i++) {
      const Sample &s=buffer[(start+i)%BUFFER_SIZE];
      if(s.seq<=after) continue;
      c.print(s.seq);c.print(',');c.print(s.ms);c.print(',');
      c.print(s.adc);c.print(',');c.print(s.lp);c.print(',');
      c.print(s.lm);c.print(',');c.println(s.mode);
      printed++;
    }
  } else {
    sendHeaders(c,"text/plain; charset=utf-8");
    c.println("JSCardio UNO R4 WiFi OK");
    c.println("Use /data?after=0 para consultar as amostras.");
    c.println("Sem eletrodos em pessoas nesta montagem de teste.");
  }
  c.flush();c.stop();
}
void setup(){
  pinMode(PIN_LO_PLUS,INPUT);pinMode(PIN_LO_MINUS,INPUT);
  Serial.begin(115200);
  analogReadResolution(10); // preserva 0..1023 do Nano antigo
  if(WiFi.status()==WL_NO_MODULE){Serial.println("Modulo WiFi ausente");while(true)delay(1000);}
  Serial.print("Conectando ao WiFi");
  while(WiFi.begin(WIFI_SSID,WIFI_PASS)!=WL_CONNECTED){Serial.print('.');delay(1500);}
 Serial.println();
Serial.println("WiFi conectado!");
Serial.print("Status: ");
Serial.println(WiFi.status());

Serial.print("Firmware WiFi: ");
Serial.println(WiFi.firmwareVersion());

Serial.print("Sinal RSSI: ");
Serial.println(WiFi.RSSI());

Serial.println("Aguardando endereco IP...");

unsigned long inicio = millis();

while (WiFi.localIP() == IPAddress(0, 0, 0, 0)
       && millis() - inicio < 15000) {
  delay(500);
}

IPAddress ip = WiFi.localIP();

Serial.print("JSCardio IP: ");
Serial.println(ip);

if (ip == IPAddress(0, 0, 0, 0)) {
  Serial.println("ERRO: DHCP nao forneceu IP!");
  return;
}

server.begin();
Serial.println("Servidor JSCardio iniciado!");
  Serial.println("Abra http://IP_DO_R4/ no navegador da mesma rede.");
  nextSample=micros();
}
void loop(){
  uint32_t now=micros();
  if((int32_t)(now-nextSample)>=0){
    // Evita rajadas ao retornar de operacoes de WiFi mais lentas
    if((uint32_t)(now-nextSample)>PERIOD_US*4) nextSample=now;
    sampleOnce();nextSample+=PERIOD_US;
  }
  handleClient();
}
