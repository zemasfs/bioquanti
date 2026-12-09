// ============================================================
// ArdBook — JSMotion v1 | Arduino Nano + MPU6050 (GY-521)
// Comunicação: I2C; saída CSV por Serial a 115200 baud
// Saída: ms,ax_g,ay_g,az_g,roll_deg,pitch_deg
// ============================================================
#include <Wire.h>
#include <math.h>

const uint8_t MPU = 0x68;       // AD0 em nível baixo
const unsigned long INTERVALO_MS = 100;
unsigned long ultimaLeitura = 0;

bool escreverRegistrador(uint8_t reg, uint8_t valor) {
  Wire.beginTransmission(MPU);
  Wire.write(reg);
  Wire.write(valor);
  return Wire.endTransmission() == 0;
}

bool lerAcelerometro(int16_t &x, int16_t &y, int16_t &z) {
  Wire.beginTransmission(MPU);
  Wire.write(0x3B);            // ACCEL_XOUT_H
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU, (uint8_t)6, (uint8_t)true) != 6) return false;
  x = (int16_t)((Wire.read() << 8) | Wire.read());
  y = (int16_t)((Wire.read() << 8) | Wire.read());
  z = (int16_t)((Wire.read() << 8) | Wire.read());
  return true;
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  // Atenção: conferir os níveis elétricos de SDA/SCL do módulo.
  delay(100);
  if (!escreverRegistrador(0x6B, 0x00)) { // sai do modo sleep
    Serial.println("ERRO: MPU6050 nao encontrado (endereco 0x68)");
    while (true) delay(1000);
  }
  if (!escreverRegistrador(0x1C, 0x00)) { // acel. +/-2 g
    Serial.println("ERRO: configuracao do acelerometro");
    while (true) delay(1000);
  }
  Serial.println("ms,ax_g,ay_g,az_g,roll_deg,pitch_deg");
}

void loop() {
  unsigned long agora = millis();
  if (agora - ultimaLeitura < INTERVALO_MS) return;
  ultimaLeitura = agora;

  int16_t rx, ry, rz;
  if (!lerAcelerometro(rx, ry, rz)) {
    Serial.println("ERRO: falha de leitura I2C");
    return;
  }
  const float ax = rx / 16384.0f;
  const float ay = ry / 16384.0f;
  const float az = rz / 16384.0f;
  const float roll = atan2(ay, sqrt(ax * ax + az * az)) * 180.0f / PI;
  const float pitch = atan2(-ax, sqrt(ay * ay + az * az)) * 180.0f / PI;

  Serial.print(agora);  Serial.print(',');
  Serial.print(ax, 3);  Serial.print(',');
  Serial.print(ay, 3);  Serial.print(',');
  Serial.print(az, 3);  Serial.print(',');
  Serial.print(roll, 1); Serial.print(',');
  Serial.println(pitch, 1);
}
