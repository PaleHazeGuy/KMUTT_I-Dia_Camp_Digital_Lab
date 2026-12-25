import type { PartDefinition } from '../types'

const ground = { name: 'GND', about: 'Ground, the − side. Current comes back here. All GND pins are joined.' }

const digital = (pin: number) => ({
  name: `Digital Pin ${pin}`,
  about: 'Your code can turn it on and off, or read a button.',
})

/** The pins with a ~ on the board. */
const dimmable = (pin: number) => ({
  name: `Digital Pin ~${pin}`,
  about: 'Your code can turn it on and off. The ~ means it can also dim an LED.',
})

const analog = (pin: number) => ({
  name: `Analog Pin A${pin}`,
  about: 'Your code can measure voltage here, from 0 to 5 V.',
})

const blink = `// Runs once, when the Arduino starts
void setup() {
  pinMode(13, OUTPUT);
}

// Runs again and again
void loop() {
  digitalWrite(13, HIGH);  // On
  delay(1000);             // 1 second
  digitalWrite(13, LOW);   // Off
  delay(1000);
}
`

const thaiGround = { name: 'GND', about: 'กราวด์ คือฝั่ง − กระแสไฟไหลกลับมาที่นี่ ขา GND ทุกขาต่อถึงกัน' }

const thaiDigital = (pin: number) => ({
  name: `ขาดิจิทัล ${pin}`,
  about: 'ใช้โค้ดสั่งเปิดปิด หรืออ่านค่าจากปุ่มได้',
})

const thaiDimmable = (pin: number) => ({
  name: `ขาดิจิทัล ~${pin}`,
  about: 'ใช้โค้ดสั่งเปิดปิดได้ เครื่องหมาย ~ แปลว่าหรี่ไฟ LED ได้ด้วย',
})

const thaiAnalog = (pin: number) => ({
  name: `ขาแอนะล็อก A${pin}`,
  about: 'ใช้โค้ดวัดแรงดันตรงนี้ได้ ตั้งแต่ 0 ถึง 5 V',
})

const thaiBlink = `// ทำครั้งเดียวตอน Arduino เริ่มทำงาน
void setup() {
  pinMode(13, OUTPUT);
}

// ทำซ้ำไปเรื่อย ๆ
void loop() {
  digitalWrite(13, HIGH);  // เปิดไฟ
  delay(1000);             // รอ 1 วินาที
  digitalWrite(13, LOW);   // ปิดไฟ
  delay(1000);
}
`

export const text: PartDefinition['text'] = {
  en: {
    name: 'Arduino Uno',
    alsoCalled: 'board microcontroller',
    sketch: blink,
    pins: {
      '5V': { name: '5V', about: 'Gives 5 volts to your circuit. Never join it straight to GND.' },
      '3V3': { name: '3.3V', about: 'Gives 3.3 volts to your circuit. Never join it straight to GND.' },
      'GND-P1': ground,
      'GND-P2': ground,
      'GND-D': ground,
      VIN: { name: 'VIN', about: 'Power for the board can go in here, 7 to 12 V. Not used in this lab.' },
      IOREF: { name: 'IOREF', about: 'Tells add-on boards which voltage the pins use. It is 5 V here.' },
      RESET: { name: 'RESET', about: 'Joining this to GND starts your code again. Not used in this lab.' },
      NC: { name: 'Not Connected', about: 'This hole does nothing.' },
      AREF: { name: 'AREF', about: 'Sets the highest voltage for the analog pins. Not used in this lab.' },
      SDA: { name: 'SDA', about: 'Data line for screens and sensors. Same as A4 on a real board.' },
      SCL: { name: 'SCL', about: 'Clock line for screens and sensors. Same as A5 on a real board.' },
      D0: { name: 'Digital Pin 0 (RX)', about: 'Used to talk to the computer, so better leave it free.' },
      D1: { name: 'Digital Pin 1 (TX)', about: 'Used to talk to the computer, so better leave it free.' },
      D2: digital(2),
      D3: dimmable(3),
      D4: digital(4),
      D5: dimmable(5),
      D6: dimmable(6),
      D7: digital(7),
      D8: digital(8),
      D9: dimmable(9),
      D10: dimmable(10),
      D11: dimmable(11),
      D12: digital(12),
      D13: { name: 'Digital Pin 13', about: 'Your code can turn it on and off. The small L light on the board follows it.' },
      A0: analog(0),
      A1: analog(1),
      A2: analog(2),
      A3: analog(3),
      A4: analog(4),
      A5: analog(5),
    },
  },
  th: {
    name: 'Arduino Uno',
    alsoCalled: 'บอร์ด อาดุยโน่ ไมโครคอนโทรลเลอร์',
    sketch: thaiBlink,
    pins: {
      '5V': { name: '5V', about: 'จ่ายไฟ 5 โวลต์ให้วงจร ห้ามต่อตรงเข้า GND' },
      '3V3': { name: '3.3V', about: 'จ่ายไฟ 3.3 โวลต์ให้วงจร ห้ามต่อตรงเข้า GND' },
      'GND-P1': thaiGround,
      'GND-P2': thaiGround,
      'GND-D': thaiGround,
      VIN: { name: 'VIN', about: 'ช่องรับไฟเลี้ยงบอร์ด 7 ถึง 12 V แล็บนี้ไม่ได้ใช้' },
      IOREF: { name: 'IOREF', about: 'บอกบอร์ดเสริมว่าขาต่าง ๆ ใช้แรงดันเท่าไร ที่นี่คือ 5 V' },
      RESET: { name: 'RESET', about: 'ต่อเข้า GND แล้วโค้ดจะเริ่มใหม่ แล็บนี้ไม่ได้ใช้' },
      NC: { name: 'ไม่ได้ต่อ (NC)', about: 'รูนี้ไม่ได้ทำอะไร' },
      AREF: { name: 'AREF', about: 'กำหนดแรงดันสูงสุดของขาแอนะล็อก แล็บนี้ไม่ได้ใช้' },
      SDA: { name: 'SDA', about: 'สายข้อมูลสำหรับจอและเซนเซอร์ บนบอร์ดจริงคือขาเดียวกับ A4' },
      SCL: { name: 'SCL', about: 'สายนาฬิกาสำหรับจอและเซนเซอร์ บนบอร์ดจริงคือขาเดียวกับ A5' },
      D0: { name: 'ขาดิจิทัล 0 (RX)', about: 'ใช้คุยกับคอมพิวเตอร์ เว้นว่างไว้ดีกว่า' },
      D1: { name: 'ขาดิจิทัล 1 (TX)', about: 'ใช้คุยกับคอมพิวเตอร์ เว้นว่างไว้ดีกว่า' },
      D2: thaiDigital(2),
      D3: thaiDimmable(3),
      D4: thaiDigital(4),
      D5: thaiDimmable(5),
      D6: thaiDimmable(6),
      D7: thaiDigital(7),
      D8: thaiDigital(8),
      D9: thaiDimmable(9),
      D10: thaiDimmable(10),
      D11: thaiDimmable(11),
      D12: thaiDigital(12),
      D13: { name: 'ขาดิจิทัล 13', about: 'สั่งเปิดปิดด้วยโค้ดได้ ไฟ L ดวงเล็กบนบอร์ดจะติดตามขานี้' },
      A0: thaiAnalog(0),
      A1: thaiAnalog(1),
      A2: thaiAnalog(2),
      A3: thaiAnalog(3),
      A4: thaiAnalog(4),
      A5: thaiAnalog(5),
    },
  },
}
