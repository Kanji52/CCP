# Colleague Collaboration Platform (CCP) 📚

A study & collaboration platform for university students — make study sets, quiz each other live, find study partners, and study together in real time.

> **Status:** idea approved ✅ · building the first working version (Mission 1–2) 🔨
> **Docs:** [DOCUMENTATION.md](DOCUMENTATION.md) (progress log) [Will not be uploaded until completion]

## Run it
No build step — plain HTML/CSS/JS.
1. Download or clone the repo.
2. Open `index.html` in any modern browser (Chrome, Edge, Safari…). Works on phones too.

The app **starts empty** — real data will come from the database. To load sample content while developing, uncomment the `sample-data.js` line in `index.html`. Works offline; internet just loads the nicer fonts.

## Features
- **Study Sets** — create flashcard/quiz sets, then study or self-quiz.
- **Live Quiz** — host a set, classmates join with a code, real-time leaderboard.
- **Find a Partner** — match with classmates by course & goal.
- **Study Rooms** — group chat, a shared **whiteboard**, and a shared focus timer.
- **Resources** — share notes / past papers / links per course.
- **Help Points** — award classmates who help you (reputation).
- **Library** — browse shared study sets.

_Light & dark themes, responsive down to mobile._ 

## Team
| Member | Role | Owns |
|---|---|---|
| Saad | Front-End / UX | `index.html`, `css/styles.css`, `js/app.js`, `js/home.js` |
| Feras | Back-End / Logic & Data | `js/core.js`, `js/studysets.js`, `js/resources.js`, `js/library.js` |
| Khalid | Live & Collaboration Features / QA | `js/livequiz.js`, `js/rooms.js`, `js/partner.js` |

Everyone writes code and reviews others' work. Full roles, board vocabulary (Mission / Sub-Mission (SM) / Side-Quest (SQ)) and workflow are in [DOCUMENTATION.md](DOCUMENTATION.md).

## Repo structure
```
index.html          # app shell — links the CSS and all JS
css/
  styles.css        # all styling (light + dark)
js/
  core.js           # shared data + helpers
  home.js  studysets.js  livequiz.js  partner.js  rooms.js  resources.js  library.js
  app.js            # routing, theme, navigation (loads last)
  sample-data.js    # optional dev seed (not loaded by default)
README.md 
DOCUMENTATION.md    # project doc + weekly progress log (everyone updates)
```

