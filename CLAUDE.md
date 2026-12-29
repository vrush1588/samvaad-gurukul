# Samvaad Gurukul
"Bolo, suno, seekho." Mascot: Chintu (bear).
Sarvam AI hackathon. Track: Learn a New Skill. Deadline: 30 Dec 2026.

## Product
For LKG through Grade 5. Eleven languages: hi, en, bn, gu, kn, ml, mr, od, pa, ta, te
(codes like hi-IN).
1. Story Circle: 2-6 children take turns for 2 rounds. Chintu asks follow-ups
   and connects their ideas. Ends with storybook and teacher report.
2. Quiz Zone: Spell Bee, Olympiad Practice, Book Page Quiz.

## Stack
- client: React 19, Vite 6, JavaScript (JSX), Tailwind 4
- server: Python, FastAPI, sarvamai SDK, in a virtual environment (server/.venv)
- AI: Saaras (speech to text), Sarvam-105B (chat), Bulbul (voice),
  Sarvam Vision (reads a book page)
- No database, no login. Finished stories stay in the browser (localStorage).

## Where things are
- client/src/screens: one file per screen. App.jsx picks the screen.
- client/src/state: plain logic (turns, silence, quiz rounds, history).
- client/src/i18n: words in eleven languages. A new line goes in all eleven files.
- server/limits.py: usage limits, counted in memory (one server process only).
- render.yaml: how Render builds and starts the app.
- server/main.py: all routes. server/prompts: what the AI is told.

## Design
Follow ./design. Use the name "Samvaad Gurukul". Winter look: snow, soft colours.

## Rules
- Only the server calls Sarvam. SARVAM_API_KEY lives in server/.env, never committed.
- Check docs.sarvam.ai before writing API code. Don't guess.
- Sarvam quota is limited. Test with fake replies. Ask before real requests.
- Code decides turn order and quiz answers, not the AI. In Book Page Quiz the AI
  writes the answers, so code checks them against the page, then an adult checks.
- Never show fake turns, quotes or stories.
- Never store children's audio or log their words. Only finished stories are
  saved, in the browser, without who said what.
- No scores or ranking in Story Circle.
- Chintu is kind and curious, uses short sentences, never mocks or corrects accents.
- If a child mentions being hurt or unsafe, don't probe. Alert the teacher.
- Chintu's two ideas and the teacher's help never go into the story or report.
- Book Page Quiz: printed pages only. No names, faces or homework.

## How to work with me
I am learning React. One small step at a time, use the teach-me skill,
wait for "next". Ask before committing.

## Commands
Run from the samvaad-gurukul folder (PowerShell), each in its own terminal.
- Server: `server\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --app-dir server`
- App: `cd client`, then `npm run dev -- --host 127.0.0.1 --port 5174`
- Server tests (no quota used): `cd server`, then `.venv\Scripts\python.exe -m unittest test_main`
- Build check: `cd client`, then `npm run build`

Restart the server after changing main.py or a prompt.

## Progress
- [x] Setup
- [x] Voice loop
- [x] Story Circle screen, circle layout, hands-free mic
- [x] Turns, Pass, Sochne do
- [x] Storybook and report, story history on Home
- [x] Home and team setup
- [x] Quiz Zone: Spell Bee and Olympiad Practice
- [x] Easier questions linked to a friend's idea by name
- [x] Two AI ideas with pictures for a quiet child
- [x] Teacher help button (mic off while the teacher explains)
- [x] LKG and UKG: shorter lines, ideas with every question, slower speech
- [x] Eleven languages
- [x] Book Page Quiz (tried with one real page)
- [x] Try Book Page Quiz with one real page
- [x] Try Story Circle with real children
- [x] New README screenshots
- [ ] Hackathon submission

Decided: AI stickers are off to save quota (USE_AI_STICKERS in server/main.py).
There is no separate Home mode for parents yet. The README tells them how to play.
