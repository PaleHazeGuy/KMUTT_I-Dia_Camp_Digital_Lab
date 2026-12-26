# KMUTT I-DIA Camp Digital Lab

A beginner-friendly Arduino lab for I-DIA Camp: build a circuit in the browser, simulate it, then run the same code on a real board.

## Layout

| Path | What it is |
| --- | --- |
| `apps/simulation` | Standalone simulator, works without a class. Hosted on GitHub Pages |
| `apps/student` | Camp student app: the simulator plus slides, polls and staff calls |
| `apps/teacher` | Staff web app: slides, polls, progress, staff calls. Hosted on GitHub Pages |
| `apps/desktop` | Windows app that wraps the student app for camp PCs (planned) |
| `packages/parts` | Electronic parts: one folder each, with its SVG. [How to add one](packages/parts/README.md) |
| `packages/simulator` | Circuit and Arduino simulation, no UI |
| `packages/simulator-ui` | Simulator screen, used by `simulation` and `student` |
| `packages/uploader` | Puts code on a real Arduino from the browser. [How it works](packages/uploader/README.md) |
| `packages/slides` | Draws a slide, for students and the lesson editor. [Lessons](docs/lessons.md) |
| `packages/shared` | Types and constants used by more than one app |
| `tools` | Scripts for staff: Canva designs with animations. [Lessons](docs/lessons.md) |
| `backend` | Rules and setup of the Firebase database, later also the Google Sheet. [Setup](backend/README.md) |
| `installer` | Camp PC install and uninstall (planned) |
| `docs` | Architecture and contributing notes |

## Run it

Needs Node 24.

```sh
npm install
npm run dev:simulation   # http://localhost:5175
npm run dev:student      # http://localhost:5173, add ?debug for a button that plays the staff
npm run dev:teacher      # http://localhost:5174
```

The student app follows the class when `.env.local` is filled in, see [backend](backend/README.md). With `?debug` it stays on its own PC.

Before committing, run `npm run typecheck`, `npm test` and `npm run build`.

See [docs/architecture.md](docs/architecture.md), [docs/lessons.md](docs/lessons.md) for how to write slides, and [docs/contributing.md](docs/contributing.md).
