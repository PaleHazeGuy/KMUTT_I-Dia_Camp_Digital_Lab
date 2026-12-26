# Lessons

A lesson is a list of slides. Each slide is one row in the Google Sheet (planned), with its JSON in one cell:

```json
{ "title": "This Is an LED", "text": "A tiny light with two legs.", "points": ["The long leg goes to +"], "picture": "led.png" }
```

| Key | What it does |
| --- | --- |
| `title` | Big text on top |
| `text` | A sentence or two below it. `\n` starts a new line |
| `points` | A list |
| `picture` | File name, shown on the right |
| `video` | File name, in place of a picture. Plays by itself, without sound, again and again |

Everything can be left out. A slide with only a `picture` or `video` fills the whole slide, so slides exported from Canva or Google Slides work too (use 16:9). A row with a mistake in its JSON shows as an empty slide.

Files go in `apps/student/public/lesson`. Until the sheet is connected there are no slides. To try some, put the rows in `lesson` in `packages/shared/src/lesson.ts`.
