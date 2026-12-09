/* JSCardio IoT v1.4 — Arduino UNO R4 WiFi / WiFiS3
   Geracao ECG artificial: sem eletrodos no corpo.
   GET /data?after=N -> CSV: seq,ms,adc,loPlus,loMinus,modo
   CSV em lotes de ate 160 pontos; preserva sequencia e indica lacunas.
   AVISO: servidor HTTP para REDE LOCAL confiavel, sem criptografia.
*/
#include <WiFiS3.h>

const char WIFI_SSID[] = "TP-Link_407E";
const char WIFI_PASS[] = "47853102";
const bool SIMULACAO = false;
const uint8_t PIN_ECG=A0, PIN_LO_PLUS=10, PIN_LO_MINUS=11;
const uint32_t PERIODO_US=4000UL; // alvo: 250 Hz
const uint16_t BUFFER_SIZE=768;  // memoria UNO R4 WiFi: 32 KB SRAM
const uint16_t LOTE_MAX=160;

struct Sample {uint32_t seq,ms;uint16_t adc;uint8_t lp,lm,mode;};
Sample ring[BUFFER_SIZE];
uint16_t head=0,stored=0;
uint32_t nextSample=0,sequence=0,slotsLost=0;
WiFiServer server(80);

int simulatedECG(uint32_t ms) {
  int y=340;
  int phase=ms%900;
  const int centers[]={135,310,330,354,560};
  const int widths[]={50,14,12,18,110};
  const int amps[]={16,-45,250,-75,42};
  for(int i=0;i<5;i++){
    int d=abs(phase-centers[i]);
    if(d<widths[i]) y+=(long)amps[i]*(widths[i]-d)/widths[i];
  }
  return constrain(y,0,1023);
}

// Chamar tambem durante o atendimento HTTP, para reduzir atrasos da amostragem.
// Nao inventamos pontos perdidos: pulamos numeros de sequencia quando ha atraso.
void serviceSampler() {
  uint32_t now=micros();
  if((int32_t)(now-nextSample)<0)return;
  uint32_t atrasado=(uint32_t)(now-nextSample);
  if(atrasado>=PERIODO_US){
    uint32_t perdidos=atrasado/PERIODO_US;
    sequence+=perdidos;
    slotsLost+=perdidos;
    nextSample+=(perdidos*PERIODO_US);
  }
  Sample &s=ring[head];
  s.seq=++sequence;
  s.ms=millis(); // tempo REAL da medida, nao tempo idealizado
  s.adc=SIMULACAO?simulatedECG(s.ms):analogRead(PIN_ECG);
  s.lp=SIMULACAO?0:digitalRead(PIN_LO_PLUS);
  s.lm=SIMULACAO?0:digitalRead(PIN_LO_MINUS);
  s.mode=SIMULACAO?1:0;
  head=(head+1)%BUFFER_SIZE;
  if(stored<BUFFER_SIZE)stored++;
  nextSample+=PERIODO_US;
}

void corsHeaders(WiFiClient &c, int status, bool csv) {
  c.println(status==204?"HTTP/1.1 204 No Content":"HTTP/1.1 200 OK");
  if(status!=204)c.println(csv?"Content-Type: text/plain; charset=utf-8":"Content-Type: text/plain; charset=utf-8");
  c.println("Access-Control-Allow-Origin: *");
  c.println("Access-Control-Allow-Methods: GET, OPTIONS");
  c.println("Access-Control-Allow-Headers: Content-Type");
  c.println("Access-Control-Allow-Private-Network: true");
  c.println("Cache-Control: no-store");
  c.println("Connection: close");
  c.println();
}
void handleClient() {
  WiFiClient c=server.available();
  if(!c)return;
  c.setTimeout(60);
  // Primeira linha pode ainda nao ter chegado.
  uint32_t inicio=millis();
  while(c.connected() && !c.available() && millis()-inicio<100){serviceSampler();delay(1);}
  String first=c.readStringUntil('\n');first.trim();
  // Consumir os cabecalhos sem aguardar indefinidamente.
  uint32_t until=millis()+120;
  while(c.connected() && (int32_t)(millis()-until)<0){
    serviceSampler();
    if(!c.available()){delay(1);continue;}
    String line=c.readStringUntil('\n');line.trim();
    if(line.length()==0)break;
  }
  if(first.startsWith("OPTIONS ")){
    corsHeaders(c,204,false);
  } else if(first.startsWith("GET /data")){
    uint32_t after=0;
    int idx=first.indexOf("after=");
    if(idx>=0)after=strtoul(first.c_str()+idx+6,nullptr,10);
    serviceSampler();
    // Snapshot do buffer: indices e numero de registros existentes.
    uint16_t start=(head+BUFFER_SIZE-stored)%BUFFER_SIZE;
    uint16_t count=stored;
    corsHeaders(c,200,true);
    c.println("# JSCardio v1.4; seq,ms,adc,loPlus,loMinus,modo");
    c.print("# lotemax=");c.print(LOTE_MAX);
    c.print("; slots_perdidos=");c.println(slotsLost);
    uint16_t sent=0;
    for(uint16_t i=0;i<count && sent<LOTE_MAX;i++){
      const Sample s=ring[(start+i)%BUFFER_SIZE]; // copia para evitar referencias mutaveis
      if(s.seq<=after)continue;
      c.print(s.seq);c.print(',');c.print(s.ms);c.print(',');
      c.print(s.adc);c.print(',');c.print(s.lp);c.print(',');
      c.print(s.lm);c.print(',');c.println(s.mode);
      sent++;
      // O WiFi pode bloquear internamente; o contador revelara as lacunas reais.
      serviceSampler();
      if(!c.connected())break;
    }
  } else {
    corsHeaders(c,200,false);
    c.println("JSCardio UNO R4 WiFi v1.4 OK");
    c.println("Use /data?after=0 (CSV em lotes de 160 linhas)");
  }
  c.flush();c.stop();
}
void setup(){
  pinMode(PIN_LO_PLUS,INPUT);pinMode(PIN_LO_MINUS,INPUT);
  Serial.begin(115200);
  analogReadResolution(10);
  delay(1200);
  Serial.println("JSCardio IoT v1.4 - 250 Hz alvo");
  if(WiFi.status()==WL_NO_MODULE){Serial.println("ERRO: modulo WiFi ausente");while(true)delay(1000);}
  Serial.print("Conectando ao WiFi");
  while(WiFi.begin(WIFI_SSID,WIFI_PASS)!=WL_CONNECTED){Serial.print('.');delay(1500);}
  uint32_t inicio=millis();
  while(WiFi.localIP()==IPAddress(0,0,0,0) && millis()-inicio<15000)delay(200);
  if(WiFi.localIP()==IPAddress(0,0,0,0)){
    Serial.println("ERRO: WiFi sem IP. Reinicie e confira o roteador.");
    while(true)delay(1000);
  }
  Serial.println();Serial.print("JSCardio IP: ");Serial.println(WiFi.localIP());
  Serial.println("Servidor HTTP /data?after=N iniciado");
  nextSample=micros();
  server.begin();
}
void loop(){
  serviceSampler();
  handleClient();
}
