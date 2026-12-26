import type { ProblemCode } from '@digital-lab/simulator'
import type { UploadProblemCode } from '@digital-lab/uploader'

type UploadProblemText = Record<UploadProblemCode, string>

/** Every problem in plain words: what is wrong and how to fix it. */
type ProblemText = Record<ProblemCode, (name: string, hint?: string) => string>

interface FunctionText {
  args: string
  about: string
  /** By argument: good values to pick from, each with a few words about it. */
  choices?: Record<string, Record<string, string>>
}

const pins = (numbers: number[]) => Object.fromEntries(numbers.map((pin) => [pin, `Pin ${pin}`]))
const digitalPins = { ...pins([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]), 13: 'Pin 13, with the L light' }
const analogPins = Object.fromEntries([0, 1, 2, 3, 4, 5].map((pin) => [`A${pin}`, `Analog pin ${pin}`]))

const meant = (hint?: string) => (hint ? ` Did you mean ${hint}?` : '')

export const en = {
  parts: 'Components',
  search: 'Search',
  nothingFound: (words: string) => `No component matches “${words}”.`,
  emptyTitle: 'Build Your First Circuit',
  emptyHint: 'Drag a component from the list and drop it here.',
  emptyHintFolded: 'Open Components, then drag one here.',
  canvas: 'Circuit Canvas',
  wire: 'Wire',
  wireColor: 'Color',
  wireColors: {
    red: 'Red',
    black: 'Black',
    green: 'Green',
    blue: 'Blue',
    yellow: 'Yellow',
    orange: 'Orange',
  },
  wiringHint: 'Click another pin to connect, or empty space to bend the wire.',
  pinTaken: 'That one is taken. Pick another one.',
  deleteWire: 'Delete Wire',
  deleteSegment: 'Delete Segment',
  deleteBend: 'Delete Bend',
  selectedCount: (count: number) => `${count} Selected`,
  leg: 'Leg',
  hole: 'Hole',
  hasWire: 'Already has a wire.',
  legPluggedIn: 'Plugged into the breadboard.',
  holeTaken: 'Something is plugged in here.',
  burntOut: (part: string) => `Too much current! The ${part} burned out. Add a resistor to protect it.`,
  blewUp: (part: string) => `The short circuit blew up the ${part}.`,
  replaceBurnt: (part: string) => `New ${part}`,
  shortCircuit: 'Short circuit! Nothing is holding the current back. Fix the spot marked with a red !',
  file: 'File',
  new: 'New',
  open: 'Open…',
  save: 'Save…',
  /** What a file is called until you pick a name. */
  fileName: 'My Circuit.json',
  startedNew: 'Started a new circuit.',
  opened: (file: string) => `Opened ${file}.`,
  saved: (file: string) => `Saved as ${file}.`,
  notSaved: "The file couldn't be saved. Try another folder.",
  badFile: (file: string) => `${file} isn't a circuit from this simulator. Pick a file you saved here.`,
  cancel: 'Cancel',
  start: 'Start Simulation',
  stop: 'Stop Simulation',
  undo: 'Undo',
  redo: 'Redo',
  rotate: 'Rotate',
  flip: 'Flip',
  delete: 'Delete',
  selectAll: 'Select All',
  cut: 'Cut',
  copy: 'Copy',
  paste: 'Paste',
  clipboardBlocked: 'The browser did not allow that. Use Ctrl+C to copy and Ctrl+V to paste.',
  menu: 'Actions',
  home: 'Home',
  homeHint: 'Show All Components',
  zoomIn: 'Zoom In',
  zoomOut: 'Zoom Out',
  lightTheme: 'Light',
  darkTheme: 'Dark',
  themeHint: 'Change Theme',
  code: 'Code',
  showCode: 'Show Code',
  codeHint: 'Show or Hide the Code',
  board: 'Board',
  noBoard: 'Code runs on an Arduino, and there is none here yet.',
  addBoard: 'Add Arduino Uno',
  codeStopped: 'The Arduino is not running, because there is a mistake in the code.',
  floating: (pin: string) =>
    pin.startsWith('A')
      ? `Pin ${pin} isn't connected to anything, so it reads random numbers.`
      : `Nothing is connected to pin ${pin.slice(1)} right now, so it reads random values. Use INPUT_PULLUP with the button on GND, or add a resistor.`,
  line: (line: number) => `Line ${line}:`,
  keyboard: {
    title: 'Keyboard Help',
    howTo: 'For keys with a +, hold the first key down and then press the second one.',
    groups: [
      {
        title: 'Copy and Paste',
        keys: [
          ['Ctrl+A', 'Select All', 'Selects all of your code. Drag with the mouse to select only a part.'],
          ['Ctrl+C', 'Copy', 'Remembers the text you selected.'],
          ['Ctrl+V', 'Paste', 'Puts the text you copied where the cursor is.'],
          ['Ctrl+X', 'Cut', 'Like copy, but also takes the text away.'],
        ],
      },
      {
        title: 'Fix Mistakes',
        keys: [
          ['Ctrl+Z', 'Undo', 'Goes back one step when something went wrong.'],
          ['Ctrl+Y', 'Redo', 'Brings back what you just undid.'],
          ['Ctrl+/', 'Comment', 'Makes the Arduino skip this line. Press again to turn it back on.'],
          ['Ctrl+S', 'Save', 'Saves your circuit and code as a file.'],
        ],
      },
      {
        title: 'Typing',
        keys: [
          ['Shift', 'Capitals and Symbols', 'Hold it to type big letters, or the upper symbol on a key, like ('],
          ['Backspace', 'Delete', 'Deletes what is left of the cursor.'],
          ['Tab', 'Use Suggestion', 'Writes the suggestion that is marked in the list.'],
          ['Win+Space', 'Thai or English', 'Changes the keyboard language. Code needs English.'],
        ],
      },
    ],
  },
  /** Shown until a real board is plugged in and allowed. Then Safety and Upload take its place. */
  connect: 'Connect Arduino',
  connectHint: 'Pick Your Real Arduino Once, So This Page Can Use It',
  upload: 'Upload',
  uploadHint: 'Put This Code on a Real Arduino',
  uploading: {
    choosing: 'Pick your Arduino in the list, then press Connect.',
    preparing: 'Getting your code ready…',
    sending: 'Sending it to the Arduino. Keep the cable in.',
    done: 'Uploaded! Your code is running on the Arduino.',
  },
  uploadProblems: {
    noWebSerial: 'This browser can\'t talk to an Arduino. Open this page in Chrome or Edge.',
    noneChosen: 'No Arduino picked. Plug it in with the USB cable, press Connect Arduino, and pick it in the list. If the list is empty, try another cable, because some can only charge.',
    portBusy: 'The browser can\'t open the Arduino. Close other programs that use it, like the Arduino IDE, and try again.',
    noAnswer: 'The Arduino doesn\'t answer. Unplug the cable, plug it back in, and take the wires off pins 0 and 1.',
    wrongChip: 'This isn\'t an Arduino Uno. Only the Uno works here.',
    unplugged: 'The cable came loose. Plug it back in and try again.',
    badWrite: 'The code didn\'t arrive correctly. Try again, or use another cable.',
    tooBig: 'The code is too big for an Arduino Uno.',
    compilerMissing: 'The part that prepares the code didn\'t load. Check the internet and try again.',
    mistake: 'The Arduino can\'t use this code yet:',
  } satisfies UploadProblemText as UploadProblemText,
  /** Only on Windows, after `noneChosen`. */
  windowsDriver: 'Copies of the Uno can also need the CH340 driver.',
  linuxAccess: 'Linux doesn\'t let you use the Arduino yet. Run this in a terminal, then log out and back in:',
  linuxBusy: 'Did that already? Then close other programs that use it, like the Arduino IDE.',
  safety: 'Safety',
  safetyHint: 'Check the Code Against the Simulation Before Every Upload',
  /** What the safety check found. Pins look like 12 or A0. */
  findings: {
    short: 'Stop! There is a short circuit, and it could break a real Arduino. Check the wires between 5V, GND and the pins.',
    burns: (part: string) => `Too much current goes through the ${part}, so a real one would burn out. Add a resistor.`,
    otherPin: (part: string, pin: string, used: string) => `The ${part} is on pin ${pin}, but the code uses pin ${used}. Move the wire or change the code.`,
    noPinMode: (pin: string) => `The code forgot to set up pin ${pin}. Add pinMode(${pin}, OUTPUT); inside setup().`,
    nothingThere: (pin: string) => `The code uses pin ${pin}, but nothing is connected to it in the simulation.`,
    neverLights: (part: string, pin: string) => `The ${part} on pin ${pin} can't light up. Check that it is the right way around, and that it goes back to GND.`,
    unused: (part: string, pin: string) => `The ${part} is on pin ${pin}, but the code never uses that pin.`,
  },
  notUploaded: 'Not uploaded yet.',
  showMe: 'Show Me',
  fixFirst: 'There is a mistake in the code. Fix it first, then press Upload.',
  close: 'Close',
  fromBoard: 'Real Arduino',
  clearSerial: 'Clear Serial Monitor',
  boardQuiet: 'The Arduino hasn\'t printed anything yet.',
  resizeCode: 'Resize Code',
  resizeSerial: 'Resize Serial Monitor',
  serial: 'Serial Monitor',
  serialQuiet: 'Nothing printed yet.',
  serialStopped: 'Start the simulation to see what your code prints.',
  problems: {
    badCharacter: (name, hint) => (hint ? `Use straight quotes ${hint} here, not curly ones.` : `Arduino code can't have the character ${name} here.`),
    openText: (name) => `This text never ends. Add ${name} at the end of it.`,
    openComment: () => 'This comment never ends. Add */ where it should stop.',
    missingSemicolon: () => 'A ; is missing at the end of this.',
    missing: (name) => (name.length === 1 ? `A ${name} is missing after this.` : `${name} is missing here.`),
    notClosed: (name, hint) => `This ${name} is never closed. Add a ${hint} where it should end.`,
    unexpected: (name) => (name === '}' ? 'There is one } too many. Delete it, or check the { above.' : `${name} doesn't fit here. Check what comes right before it.`),
    unexpectedEnd: () => 'The code stops too early. Something is missing at the end.',
    notSupported: (name) => `This simulator can't use ${name}.`,
    notYet: (name) => `${name} is a real Arduino function, but this simulator can't run it yet.`,
    noLibrary: (name) => `This simulator doesn't have the library ${name}.`,
    unknownName: (name, hint) => `The Arduino doesn't know ${name}.${meant(hint) || ' If it is a variable, create it first, like int ' + name + ' = 0;'}`,
    unknownFunction: (name, hint) =>
      ['setup', 'loop'].includes(name)
        ? `Every sketch needs void ${name}() { }.${hint ? ` Did you write ${hint} by accident?` : ''}`
        : `There is no function called ${name}.${meant(hint) || ' Check the spelling.'}`,
    unknownMethod: (name, hint) => `${name} doesn't exist.${meant(hint)}`,
    nameTaken: (name) => `${name} is already used. Pick another name.`,
    needsFunction: (name) => `${name} has to be inside setup() or loop(), between { and }.`,
    argumentCount: (name, hint) => {
      if (hint === '0') return `Leave the ( ) of ${name} empty.`
      return `${name} needs ${hint} ${hint === '1' ? 'value' : 'values, with a comma between them,'} in its ( ).`
    },
    wrongType: (name, hint) => (name === 'void' ? "A variable can't be void. Try int." : `This is ${name}, but it has to be ${hint} here.`),
    textPlus: () => 'Text in quotes can\'t be added like this. Put it in String( ) first, or print the parts one by one.',
    noValue: (name) => (name === 'return' ? "A void function can't give back a value." : "This doesn't give back a value, so there is nothing to use here."),
    constant: (name) => (name ? `${name} is constant, so it can't be changed.` : 'This has to be a fixed number.'),
    notAssignable: () => "This can't be changed with =. Only variables can.",
    arraySize: () => "The size of this list doesn't work. It has to be a fixed number, and big enough for what is in it.",
    notArray: () => "This isn't a list, so it can't be used like one.",
    outsideLoop: (name) => `${name} only works inside a loop${name === 'break' ? ' or switch' : ''}.`,
    serialBegin: () => 'Put Serial.begin(9600); in setup() first, or nothing gets printed.',
    outOfArray: (name, hint) => `This list has ${hint} items, counted from 0. There is no item ${name}.`,
    divideByZero: () => "This divides by 0, and that isn't possible.",
    noSuchPin: (name) => `The Arduino doesn't have a pin ${name}.`,
    tooDeep: () => 'This function calls itself again and again, until the memory is full.',
  } satisfies ProblemText as ProblemText,
  newString: { name: 'name', about: 'A variable that holds text. The text goes between the quotes.' },
  /** Shown while typing. `args` are filled in as blanks to type over. Everything here is in the simulator's library.ts. */
  functions: {
    pinMode: {
      args: 'pin, mode',
      about: 'Says if a pin gives power (OUTPUT) or listens (INPUT). pinMode(13, OUTPUT);',
      choices: { pin: digitalPins, mode: { OUTPUT: 'Gives power', INPUT: 'Listens', INPUT_PULLUP: 'Listens, HIGH when nothing is connected' } },
    },
    digitalWrite: {
      args: 'pin, value',
      about: 'Turns a pin on (HIGH) or off (LOW). digitalWrite(13, HIGH);',
      choices: { pin: digitalPins, value: { HIGH: 'On', LOW: 'Off' } },
    },
    digitalRead: {
      args: 'pin',
      about: 'Checks if a pin gets power. Gives HIGH or LOW. digitalRead(2)',
      choices: { pin: digitalPins },
    },
    analogWrite: {
      args: 'pin, value',
      about: 'Dims a pin with a ~, from 0 (off) to 255 (full). analogWrite(9, 128);',
      choices: { pin: pins([3, 5, 6, 9, 10, 11]), value: { 0: 'Off', 64: 'Dim', 128: 'Half', 255: 'Full' } },
    },
    analogRead: {
      args: 'pin',
      about: 'Measures an analog pin. Gives 0 (0 V) to 1023 (5 V). analogRead(A0)',
      choices: { pin: analogPins },
    },
    delay: {
      args: 'milliseconds',
      about: 'Waits. 1000 is one second. delay(1000);',
      choices: { milliseconds: { 100: 'Very short', 500: 'Half a second', 1000: '1 second', 2000: '2 seconds' } },
    },
    delayMicroseconds: { args: 'microseconds', about: 'Waits a very short time. 1000 is one millisecond.' },
    millis: { args: '', about: 'How many milliseconds the Arduino has been running.' },
    micros: { args: '', about: 'How many microseconds the Arduino has been running.' },
    map: { args: 'value, fromLow, fromHigh, toLow, toHigh', about: 'Moves a number from one range to another. map(value, 0, 1023, 0, 255)' },
    constrain: { args: 'value, low, high', about: 'Keeps a number between two others. constrain(value, 0, 255)' },
    random: { args: 'low, high', about: 'Picks a random number. random(1, 7) gives 1 to 6.' },
    min: { args: 'a, b', about: 'The smaller of two numbers.' },
    max: { args: 'a, b', about: 'The bigger of two numbers.' },
    abs: { args: 'number', about: 'The number without its minus.' },
    'Serial.begin': {
      args: 'baud',
      about: 'Starts the Serial Monitor. Goes in setup(). Baud is how fast it talks, mostly 9600. Serial.begin(9600);',
      choices: { baud: { 9600: 'Used most', 115200: 'Faster' } },
    },
    'Serial.print': { args: '""', about: 'Shows something in the Serial Monitor. Text needs the quotes, a variable goes without them.' },
    'Serial.println': { args: '""', about: 'Shows something in the Serial Monitor, then starts a new line. Text needs the quotes, a variable goes without them.' },
  } as Record<string, FunctionText>,
}

export type UiText = typeof en
