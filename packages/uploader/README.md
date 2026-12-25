# Uploader

Puts a sketch on a real Arduino Uno, straight from the browser. Nothing has to be installed, but it needs Chrome or Edge, because only they can talk to USB ports (Web Serial).

1. `sketch.ts` turns the sketch into C++, like the Arduino IDE does.
2. `worker.ts` compiles it with the real Arduino compiler (AVR GCC), which runs in the browser as WebAssembly.
3. `stk500.ts` restarts the board and sends the program to it, then reads it back to check it.
4. `link.ts` finds the board, and reads what it prints afterwards.

An app with an Upload button needs `arduinoCompiler()` from `@digital-lab/uploader/vite` in its Vite config. It puts the compiler next to the app as `toolchain.bin`, which is only loaded at the first upload.

## What each computer needs

- **Windows**: nothing for a real Uno. Copies with a CH340 chip can need the CH340 driver.
- **Mac**: nothing on a recent macOS. Safari can't talk to USB ports, so use Chrome or Edge.
- **Linux**: the user has to be in the group that owns the USB port, then log out and back in.
  - Ubuntu, Debian, Fedora: `sudo usermod -aG dialout $USER`
  - Arch: the same, with `uucp` instead of `dialout`
  - NixOS: add `"dialout"` to `users.users.<name>.extraGroups` and rebuild

## Licenses

The compiler comes from the npm package [`@horang-corp/avr-gcc-wasm`](https://www.npmjs.com/package/@horang-corp/avr-gcc-wasm) and is not in this repo. GCC and binutils are GPL v3, the Arduino core and Servo are LGPL 2.1, and avr-libc has a BSD-style license. Whoever hosts the app also hosts these files, so their license terms apply there. `licenses/` has the texts and the links to the source code, the Vite plugin puts them online as `licenses.txt`, and the ? card in the Code panel links to it. When you update the package, check the versions in `licenses/notice.txt`.

The package does not publish the changes and build scripts it used for GCC and binutils ([asked here](https://github.com/horang-corp/avr-gcc-wasm/issues/2)), so the links go to the original sources.
