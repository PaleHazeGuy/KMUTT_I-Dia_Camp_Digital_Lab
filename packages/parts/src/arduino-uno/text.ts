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

export const text: PartDefinition['text'] = {
  en: {
    name: 'Arduino Uno',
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
}
