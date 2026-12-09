#include <Servo.h>
Servo motor;
const byte PIN_SERVO = 9;
int angulo = 90;
void setup() {
  Serial.begin(115200);
  motor.attach(PIN_SERVO);
  motor.write(angulo);
  Serial.println("ms,angulo_deg");
  Serial.print(millis()); Serial.print(','); Serial.println(angulo);
}
void loop() {
  if (Serial.available()) {
    String linha = Serial.readStringUntil('\n');
    linha.trim();
    if (linha.length() == 0) return;
    if (linha.startsWith("S,")) linha.remove(0, 2);
    for (unsigned int i=0; i<linha.length(); i++) {
      if (!isDigit(linha[i])) return;
    }
    int novo = linha.toInt();
    if (novo < 0 || novo > 180) return;
    angulo = novo;
    motor.write(angulo);
    Serial.print(millis()); Serial.print(','); Serial.println(angulo);
  }
}
