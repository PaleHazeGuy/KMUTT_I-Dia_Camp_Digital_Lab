# Parts

Every electronic part has its own folder in `src/`, holding its SVG and its definition.

```
src/
  led/
    index.ts    pins, size, settings
    text.ts     every word the user sees, by language
    led.svg     drawing
  registry.ts   list of all parts
```

## Add a part

1. Copy `src/led/` and rename it, for example `src/buzzer/`.
2. Put your SVG in the folder. It needs:
   - a `viewBox` on the `<svg>` tag
   - a `data-component` on the `<svg>` tag that no other part uses
   - a `<circle>` or `<rect>` with `data-terminal="name"` at the tip of each leg
   - gradient ids that no other part uses, such as `buzzer-body`
3. Edit `index.ts`. Each pin must match a `data-terminal`. Pick a `scale` so that legs meant for a breadboard end up a multiple of 16 apart.
4. Edit `text.ts` with the name of the part, its pins and its settings, in English and Thai. `alsoCalled` has other words people may search for. Each pin also gets one short line on what it does, shown when you hover over it.
5. Add the part to the list in `src/registry.ts`.
6. Run `npm test` and `npm run dev:simulation`.

Set `contact` to `male` if the part has legs, or `female` if it has holes. Wires then get the matching plug.

`electrics` says how the part behaves: `join` for pins connected by metal, `battery`, `resistor` or `led`. Metal that should not show on the canvas, like the GND pins of the Arduino, gets `hidden: true`. `limit` says how much current is too much. `live` turns the current through the part into CSS variables, so the SVG can show it. The LED uses it to glow. The RGB LED looks at the current into each pin (`into`) to mix its color.

A part that runs Arduino code has `board` with its ground pin, and a first `sketch` in `text.ts`. Its `electrics` and `live` also get `pins`, which is what the code does to each pin right now. To teach the simulator a new Arduino function, add it to `packages/simulator/src/sketch/library.ts` and describe it under `functions` in `en.ts` and `th.ts` in `packages/simulator-ui/src/i18n`.

If clicking the part does something while the simulation runs, `press` returns its new settings. The slide switch uses it to flip. A push button uses `hold` instead, which is only added to the settings while you hold it down. A potentiometer has a `knob` you can turn. For those two, put `data-touch` on the group in the SVG that should react to the mouse.

Set `flips: true` if it makes sense to mirror the part, so its legs trade places. Only the LED does.

If a pin should give new wires a certain color, like red for +, set `wireColors`.

Legs that land on the hole of another part are plugged in, so keep holes on the 16 unit grid. A drawing with lots of repeated shapes can be built in code, see `src/breadboard/drawing.ts`.

The parts list, canvas and settings panel read the definition, so there is nothing to change in them. For a part with settings, look at `src/battery/` or `src/slide-switch/`.
