// JSAmp - Nano clássico, INA219 e OLED SSD1306 I2C
#include <Wire.h>
#include <Adafruit_INA219.h>
#include <U8x8lib.h>

Adafruit_INA219 ina(0x40);
U8X8_SSD1306_128X64_NONAME_HW_I2C oled(U8X8_PIN_NONE);
const unsigned long INTERVALO = 200;
// Ajuste somente após calibração independente; padrão: identidade.
const float A = 1.0, B = 0.0; // B em mA
unsigned long anterior = 0;
bool temOLED = false;

bool presente(byte endereco) {
  Wire.beginTransmission(endereco);
  return Wire.endTransmission() == 0;
}
void linha(byte y, const char *rotulo, float valor, byte casas, const char *unidade) {
  char numero[16];
  oled.clearLine(y);
  oled.setCursor(0, y);
  oled.print(rotulo);
  oled.print(dtostrf(valor, 7, casas, numero));
  oled.print(unidade);
}
void setup() {
  Serial.begin(115200);
  Wire.begin();
  byte endereco = presente(0x3C) ? 0x3C : 0x3D;
  temOLED = presente(endereco);
  if (temOLED) {
    oled.setI2CAddress(endereco << 1);
    oled.begin();
    oled.setFont(u8x8_font_chroma48medium8_r);
    oled.drawString(0, 0, "JSAmp | ArdBook");
  }
  if (!ina.begin()) {
    Serial.println(F("ERRO: INA219 ausente"));
    if (temOLED) oled.drawString(0, 2, "ERRO INA219");
    while (true) delay(1000);
  }
  ina.setCalibration_16V_400mA();
  Serial.println(F("t,shunt_mV,raw_mA,bus_V,local_mA"));
}
void loop() {
  unsigned long agora = millis();
  if (agora - anterior < INTERVALO) return;
  anterior = agora;
  if (!presente(0x40)) {
    Serial.println(F("ERRO: INA219 desconectado"));
    if (temOLED) { oled.clear(); oled.drawString(0, 0, "ERRO INA219"); }
    return;
  }
  float shunt = ina.getShuntVoltage_mV();
  float bruto = ina.getCurrent_mA();
  float v = ina.getBusVoltage_V(); // VIN- em relação ao GND
  float i = A * bruto + B;
  Serial.print(agora / 1000.0, 3);
  Serial.print(','); Serial.print(shunt, 3);
  Serial.print(','); Serial.print(bruto, 3);
  Serial.print(','); Serial.print(v, 3);
  Serial.print(','); Serial.println(i, 3);
  if (temOLED) {
    oled.drawString(0, 0, "JSAmp | ArdBook");
    linha(2, "I ", i, 2, " mA");
    linha(4, "V ", v, 3, " V");
    linha(6, "P ", i*v, 2, " mW");
  }
}
