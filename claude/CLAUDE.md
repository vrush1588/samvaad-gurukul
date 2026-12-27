# Samvaad Gurukul
"Bolo, suno, seekho." Mascot: Chintu (bear).
Sarvam AI hackathon. Track: Learn a New Skill. Deadline: 30 Dec 2026.

## Product
For LKG through Grade 5. Languages: hi-IN, en-IN, kn-IN.
1. Story Circle (build first): 4-6 children take turns speaking. Chintu asks
   follow-ups and connects their ideas. Ends with storybook and teacher report.
2. Quiz Zone (later): Spell Bee (typed) and multiple choice.

## Stack
- client: React, Vite, TypeScript, Tailwind
- server: Python, FastAPI, sarvamai SDK, in a virtual environment (server/.venv)
- AI: Saaras (speech to text), Sarvam-105B (chat), Bulbul (voice)
- No database, no login

## Design
Follow ./design. se "Samvaad GuruUkul".

## Rules
- Only the server calls Sarvam. SARVAM_API_KEY lives in .env, never committed.
- Check docs.sarvam.ai before writing API code. Don't guess.
- Code decides turn order and quiz answers, not the AI.
- Never show fake turns, quotes or stories.
- Never store children's audio or log their words.
- No scores or ranking in Story Circle.
- Chintu is kind and curious, uses short sentences, never mocks or corrects accents.
- If a child mentions being hurt or unsafe, don't probe. Alert the teacher.

## How to work with me
I am learning React. One small step at a time, use the teach-me skill,
wait for "next". Ask before committing.

## Commands
(add after setup)

## Progress
- [ ] Setup
- [ ] Voice loop
- [ ] Story Circle screen
- [ ] Turns, Pass, Sochne do
- [ ] Storybook and report
- [ ] Home and team setup
- [ ] Quiz Zone