# BoardPrep — CBSE Class 12 Board Exam Countdown & Study Planner

A complete, offline-first study planner for CBSE Class 12 students. No server, no login, no external APIs — everything runs in the browser and persists via `localStorage`.

## Features

- **Live countdown** to your next exam (days, hours, minutes), updated every minute
- **Individual countdowns** for every subject
- **CBSE Class 12 preset** — load all standard subjects instantly, then enter your actual exam dates
- **Important events** — practicals, admit card release, pre-boards, result day
- **Subject-wise chapter tracker** — add chapters, set target dates, mark complete, see progress %
- **Smart Today's Plan** — rule-based daily study tasks built from pending chapters, target dates and upcoming exams; refreshes when you mark chapters done
- **Smart warnings** — exams less than 24 h apart, exams within 3 days, overdue chapters
- **Dashboard** — overall progress, subject readiness bars, upcoming events in next 30 days
- **localStorage persistence** — all data survives page refresh and browser restarts
- Fully responsive — works on mobile and desktop

## Usage

Open `index.html` directly in any modern browser, or deploy to GitHub Pages.

## GitHub Pages Deployment

1. Push the repository to GitHub (or fork it).
2. Go to **Settings → Pages**.
3. Set source to **main branch / root**.
4. Your planner is live at `https://<username>.github.io/<repo>/`.

## Project Structure

```
index.html   — Main application shell
style.css    — All styles (dark theme, responsive)
app.js       — All logic (state, rendering, localStorage)
README.md    — This file
```

> **Note:** No build step, no npm, no frameworks. Just open `index.html`.
