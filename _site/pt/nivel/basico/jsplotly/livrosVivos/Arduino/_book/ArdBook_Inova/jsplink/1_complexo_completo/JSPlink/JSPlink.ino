// ArdBook - JSPlink LAB - Arduino Nano ATmega328P
// D13: envelope digital; D9: PWM; A0: sensor optico opcional
// Serial 115200, comandos C,on,off,duty,jitter,noise,interval
const byte LED_PWM=9;
unsigned long onMs=500, offMs=500, sampleMs=50;
int duty=80, jitter=0, noise=0, pwm=0;
unsigned long edge=0, duration=0, lastSample=0, lastRise=0, period=0;
bool active=false, haveRise=false;
char buf[80]; byte pos=0; bool overflow=false;
unsigned long varied(unsigned long base){
  long delta=(long)base*jitter/100;
  return max(10L,(long)base+random(-delta,delta+1));
}
void setEdge(bool state,unsigned long now){
  active=state; edge=now;
  duration=varied(state?onMs:offMs);
  if(state){
    if(haveRise) period=now-lastRise;
    lastRise=now; haveRise=true;
    pwm=map(constrain(duty+random(-noise,noise+1),0,100),0,100,0,255);
  }else pwm=0;
  digitalWrite(LED_BUILTIN,state?HIGH:LOW);
  analogWrite(LED_PWM,pwm);
}
void command(){
  long a,b,c,d,e,f;
  if(sscanf(buf,"C,%ld,%ld,%ld,%ld,%ld,%ld",&a,&b,&c,&d,&e,&f)==6){
    onMs=constrain(a,20,5000); offMs=constrain(b,20,5000);
    duty=constrain(c,0,100); jitter=constrain(d,0,80);
    noise=constrain(e,0,100); sampleMs=constrain(f,20,1000);
    Serial.println(F("ACK"));
  }
}
void setup(){
  pinMode(LED_BUILTIN,OUTPUT); pinMode(LED_PWM,OUTPUT);
  Serial.begin(115200); randomSeed(analogRead(A1)^micros());
  setEdge(false,millis());
}
void loop(){
  while(Serial.available()){
    char c=Serial.read();
    if(c=='\n'){ if(!overflow){buf[pos]=0; command();} pos=0; overflow=false; }
    else if(c!='\r'){if(pos<sizeof(buf)-1)buf[pos++]=c;else overflow=true;}
  }
  unsigned long now=millis();
  if(now-edge>=duration)setEdge(!active,now);
  if(now-lastSample>=sampleMs){
    lastSample=now;
    Serial.print(now);Serial.print(',');Serial.print(active);Serial.print(',');
    Serial.print(pwm);Serial.print(',');Serial.print(period);Serial.print(',');
    Serial.println(analogRead(A0));
  }
}
