# Lessons

Staff make lessons on the teacher site, in the **Lessons** tab. The class uses one of them at a time, picked with **Use in Class** or in the Class tab. Students get changes as soon as someone presses Save.

A lesson is a list of slides. The database keeps each slide as JSON:

```json
{ "title": "This Is an LED", "text": "A tiny light with two legs.", "points": ["The long leg goes to +"], "picture": "upload:-Oabc" }
```

| Key | What it does |
| --- | --- |
| `title` | Big text on top |
| `text` | A sentence or two below it. `\n` starts a new line |
| `points` | A list |
| `picture` | Shown on the right. `upload:` and the id of a picture in the database |
| `video` | In place of a picture. Plays by itself, without sound, again and again |

Everything can be left out. A slide with only a `picture` or `video` fills the whole slide, so slides from Canva or Google Slides work too, best in 16:9. A slide with a mistake in its JSON shows up empty.

## Import and export

**Import Lesson** makes a new lesson, **Import Slides** adds to the one that is open. Both take:

- PDF, for example from Canva (Share > Download > PDF). Every page becomes a picture, so its text can't be edited here and animations and videos are lost.
- PNG or JPG, or a ZIP with them, which is what Canva makes for more than one page.
- `.json` from **Export**. It has the name, the slides and the pictures, so it also works on another Firebase project. It looks like `{ "name": "Day 1", "slides": [ ... ] }`, with slides like the one above, so it can be written by hand too.

- The zip of `tools/canva_export.py`, for a Canva design with its animations and page transitions. Every press of Next in Canva becomes one slide.

PowerPoint files have to be saved as PDF first. The code is `apps/teacher/src/importFiles.ts`.

Pictures are made smaller in the browser (1600 pixels at most) and saved in the database. Moving GIFs become still.

Videos are too big for the database. Use a full `https` address, or put the file in `apps/student/public/lesson` and write its file name. Files in that folder don't show in the editor, only for students.

## Animated Canva designs

`uv run tools/canva_export.py "<public view link>"` opens the design in a browser, presses Next until the end, and records every change Canva makes to the page. `packages/slides/src/player.ts` plays that again, in an iframe where no scripts can run. A slide is `{ "design": "upload:<id>", "step": 3 }`.

The database keeps the zip, and each PC downloads it once and keeps it in the browser. A design is about 8 MB for 10 pages, so 60 PCs use about 0.6 GB of the 10 GB a month. Canva can change its page at any time, so export before the camp.

`packages/slides` draws a slide, for students and for the editor.
