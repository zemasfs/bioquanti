// ArdBook - JSPlink v2 | Nano ATmega328P | D9 PWM, D13 envelope
// C,on_us,off_us,duty_pct,timing_pct,amplitude_pp ; S = stop
// E,t_us,on,pwm,period_us : eventos do comando fisico, nao medicao optica
const byte LED_PWM=9;
unsigned long onUs=500000,offUs=500000,edge=0,duration=0,lastRise=0,period=0;
int duty=30,timing=0,amplitude=0,pwm=0;
bool active=false,running=false,haveRise=false;
char buf[80]; byte pos=0; bool overflow=false;
void report(unsigned long now){
  Serial.print(F("E,"));Serial.print(now);Serial.print(',');Serial.print(active);Serial.print(',');Serial.print(pwm);Serial.print(',');Serial.println(period);
}
unsigned long varied(unsigned long base){
  long delta=(long)base*timing/100;
  return max(5000L,(long)base+random(-delta,delta+1));
}
void setEdge(bool state){
  active=state;duration=varied(state?onUs:offUs);
  if(state)pwm=(constrain(duty+random(-amplitude,amplitude+1),0,100)*255L+50)/100;
  else pwm=0;
  digitalWrite(LED_BUILTIN,state?HIGH:LOW);analogWrite(LED_PWM,pwm);
  edge=micros();
  if(state){if(haveRise)period=edge-lastRise;lastRise=edge;haveRise=true;}
  report(edge);
}
void stopLED(){running=false;active=false;pwm=0;period=0;haveRise=false;digitalWrite(LED_BUILTIN,LOW);analogWrite(LED_PWM,0);report(micros());}
void command(){
  long a,b,c,d,e;
  if(buf[0]=='S'&&buf[1]==0){stopLED();Serial.println(F("STOP"));return;}
  if(sscanf(buf,"C,%ld,%ld,%ld,%ld,%ld",&a,&b,&c,&d,&e)==5){
    onUs=constrain(a,5000L,5000000L);offUs=constrain(b,5000L,5000000L);
    duty=constrain(c,0L,100L);timing=constrain(d,0L,50L);amplitude=constrain(e,0L,50L);
    period=0;haveRise=false;running=true;setEdge(true);Serial.println(F("ACK"));
  }
}
void setup(){pinMode(LED_BUILTIN,OUTPUT);pinMode(LED_PWM,OUTPUT);Serial.begin(115200);randomSeed(analogRead(A1)^micros());digitalWrite(LED_BUILTIN,LOW);analogWrite(LED_PWM,0);}
void loop(){
  while(Serial.available()){
    char c=Serial.read();
    if(c=='\n'){if(!overflow){buf[pos]=0;command();}pos=0;overflow=false;}
    else if(c!='\r'){if(pos<sizeof(buf)-1)buf[pos++]=c;else overflow=true;}
  }
  if(running && (unsigned long)(micros()-edge)>=duration)setEdge(!active);
}
