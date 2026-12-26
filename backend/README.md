# Backend

Two parts, both with Google:

- **Firebase Realtime Database**: everything live. Which screen and slide the class is on, the lesson, who joined, and staff calls. Students get every change at once.
- **Google Sheet with Apps Script** (planned): the records.

Never commit sheet IDs, deployment URLs, service account keys or staff emails.

## What is in the database

```
class/            screen ("waiting", "slides" or "simulator"), slide (from 0) and lessonId
lessons/<id>/     name, version and slides, each slide as JSON (docs/lessons.md)
pictures/<id>     a picture of the lesson, as a data URL
designs/<id>/     an animated Canva design: its zip as base64, in parts
students/<id>/    name, online, seen
calls/<id>/       reason, coming, at
staff/<email>     true
```

Students sign in without noticing it (anonymous) and can only change their own name and call. Only people in `staff` can change the class and the lessons. `version` goes up by one with every save, so two people can't overwrite each other by accident.

After a change to `database.rules.json`, paste it into the Firebase console again (step 4 below).

## Set up a new Firebase project

1. Create a project without Analytics, on the free Spark plan.
2. Create a **Realtime Database** in Singapore, in locked mode.
3. In **Authentication**, turn on **Anonymous** and **Google**.
4. In the database, open **Rules**, paste all of `database.rules.json` and publish it.
5. In the database, open **Data** and add `staff`, with one entry per person: the email in small letters with every `.` written as `,`, and the value `true` (boolean), like `someone,name@gmail,com: true`.
6. In **Project settings**, add a web app. Copy `.env.example` to `.env.local` and fill in its values.
7. In **Authentication > Settings > Authorized domains**, add `localhost` and the domain of the GitHub Pages site, or staff can't sign in there.
8. For the site on GitHub Pages, add the same values as in `.env.local` to the repo: Settings > Secrets and variables > Actions > **Variables**.

The free plan allows 100 connections at once, 1 GB of data and 10 GB of downloads a month.
