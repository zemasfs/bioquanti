const int trigPin = 9;
const int echoPin = 10;

void setup() {
  Serial.begin(115200);

  pinMode(trigPin, OUTPUT);
  pinMode(echoPin, INPUT);

  digitalWrite(trigPin, LOW);
}

void loop() {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);

  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);

  digitalWrite(trigPin, LOW);

  unsigned long duracao = pulseIn(echoPin, HIGH, 30000);

  if (duracao > 0) {
    float distancia = duracao * 0.0343 / 2.0;

    Serial.print("Echo: ");
    Serial.print(duracao);
    Serial.print(" us   Distancia: ");
    Serial.print(distancia, 1);
    Serial.println(" cm");
  } else {
    Serial.println("Sem eco");
  }

  delay(200);
}
