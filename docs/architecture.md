# Architecture

There are three web apps. `simulation` is the simulator on its own, for anyone to use at home. `student` is the camp version, which camp PCs run inside the desktop app. `teacher` is for staff.

The simulator is built once in `packages/simulator-ui`, so `simulation` and `student` always match.

- `packages/parts` holds each part's SVG, pins and settings. The UI reads these, so adding a part needs no UI change.
- Wires are in `packages/simulator/src/circuit` (what connects to what) and `packages/simulator-ui/src/wires` (drawing and bending).
- `packages/simulator` never imports React or app code, so it can be tested on its own.
- Text the user sees is never written inside a component. UI text is in `packages/simulator-ui/src/i18n`, and each part's text is in its own `text.ts`.
- Apps can import packages. Packages never import apps, and apps never import each other.
- Anything that only works on a camp PC stays in `apps/desktop` or `installer`.
- `packages/slides` draws one slide. The student app and the lesson editor both use it.
- Live class data (screen, slide, lesson, who joined, staff calls) is in a Firebase database, described in [backend](../backend/README.md). In each app, `src/live.ts` is the only file that knows Firebase. Records will be in a Google Sheet.

## Camp PC removal

The uninstaller is separate from the desktop app. Staff set a value in the sheet, and each PC checks it at startup and while running, then uninstalls itself. See [installer](../installer/README.md).

## Hosting

GitHub Pages serves one site for this repo, with both apps in it:

- `/` is `apps/simulation`
- `/teacher/` is `apps/teacher`

The Pages workflow is started by hand from the Actions tab. Everything on the site is public, including the teacher page, so staff access is checked by the database rules in `backend`. A password in the frontend can be read by anyone.
