# Samvaad Gurukul

**Bolo, suno, seekho. Speak, listen, learn.**

**Try it:** <https://samvaad-gurukul.onrender.com>

**Watch the demo (3½ minutes):** <https://youtu.be/H_d_wjhakpc>

The first visit can take about a minute, because the free server sleeps when it is
not in use. There is a daily limit. If Chintu is resting, please try again later.

Samvaad Gurukul is a voice-first learning app for children from LKG through Grade 5. Its
main activity, Story Circle, lets a small group build a story out loud with
Chintu, a friendly bear who listens, asks each child what happens next, and
connects their ideas. It works in English and ten Indian languages.

It uses four Sarvam AI models: **Saaras** to understand children's speech,
**Sarvam-105B** to create the story, **Bulbul** to give Chintu his voice, and
**Sarvam Vision** to read a book page for a quiz.

```mermaid
flowchart LR
    kids["👧🧒 Children<br/>and a grown-up"]
    app["📱 React app<br/>mic, turns, storybook, quiz"]
    server["⚙️ FastAPI server<br/>API key, limits, checks"]

    subgraph sarvam["Sarvam AI"]
        saaras["👂 Saaras<br/>hears the child"]
        llm["🧠 Sarvam-105B<br/>story, safety check, quiz"]
        bulbul["🗣️ Bulbul<br/>Chintu's voice"]
        vision["📖 Sarvam Vision<br/>reads a book page"]
    end

    kids <--> app <--> server
    server <--> saaras
    server <--> llm
    server <--> bulbul
    server <--> vision

    classDef people fill:#ffeedc,stroke:#e89b0d,color:#452b00
    classDef code fill:#efe6ff,stroke:#4b2e83,color:#25005a
    classDef model fill:#dcf5e7,stroke:#1f7a4c,color:#0b3b22
    class kids people
    class app,server code
    class saaras,llm,bulbul,vision model
```

Built for the Sarvam AI hackathon, track: *Learn a New Skill*.

![The home screen in Hindi, with Chintu the bear, a class picker from LKG to 5, and cards for Story Circle and Quiz Zone](docs/home.png)

## Why

Samvaad Gurukul helps children build communication and thinking skills by making
stories together, out loud. In Story Circle, they listen to a friend's idea, think
of what happens next, and say it in a language they choose. Every child gets a
named turn, with no scores and no wrong answers.

## What it does

### Story Circle (2–6 children)

![A Story Circle in Hindi: Chintu speaks in the middle, with sound waves beside him and four players around him](docs/story-circle.png)

*Screenshots are from the demo video, played with sample names.*

1. The teacher enters first names, picks a topic, and presses Start.
2. Chintu opens a new story and asks the first child what happens next.
3. The microphone opens by itself on each child's turn and closes when the child
   stops talking. No one has to hold a button.
4. After two rounds, Chintu gives the story a happy ending made from the
   children's own ideas.
5. The class sees a mini storybook, and the teacher gets a short report.

![The finished storybook in Hindi: Chintu's opening, eight ideas with the players' names, and Chintu's happy ending](docs/storybook.png)

Shy children are never pushed. A quiet child hears two ideas they could use, then
the turn moves on, and they get one more chance at the end. Anyone can pass or ask for
time to think.

### Quiz Zone (one child)

- **Spell Bee:** hear a word and a sentence, then spell it. Each round picks
  10 words at random from a larger, grade-specific word bank.
- **Olympiad Practice:** 10 multiple-choice science and reasoning questions
  picked at random from a larger, grade-specific question bank.
- **Book Page Quiz:** choose a photo or a one-page PDF of a printed book page.
  Chintu reads it, gives a short summary, and asks 3 to 5 questions about it, in
  any of the eleven languages. A teacher or parent checks the questions first.

Spell Bee and Olympiad Practice are in English.

There is no timer and no leaderboard. Stars are for trying, not for being right.

#### Book Page Quiz with Sarvam Vision (Document AI)

**1. Show Chintu a page.** Sarvam Vision reads the text from the photo or PDF.

![The upload screen: a one-page PDF is chosen, the page language is English, and a note asks for printed book pages only](docs/book-page-upload.png)

**2. A grown-up checks the quiz.** Sarvam-105B writes the summary and questions
from that text. Under each question is the right answer, the other choices, and
the sentence on the page that the answer came from.

![The check screen: a short summary of the page and five questions, each with its answer, the sentence from the page, and a Remove button](docs/book-page-check.png)

### Demo and About tabs

The Home screen's Demo tab has videos of the app and shows how the Sarvam
models work together. The About tab explains why the app was made, what each
quiz is for, and what a gurukul is.

### For the teacher

- Pause, repeat, skip, or finish at any time.
- A report that shows each child's turns in alphabetical order, never ranked.
- A story history to read finished stories again.

## Parents: try it at home

You can play Story Circle with your child too. All you need is two people: you
and your child. Brothers, sisters, and grandparents can join, up to six players.

1. Choose your child's grade and the language you speak at home.
2. Open Story Circle and type everyone's first name, including yours.
3. Pick a topic, press Start, and take turns. Chintu calls each person by name.
4. Read the finished storybook together.

Let your child lead, and enjoy the surprising ideas. There are no scores. For
practice alone, your child can use Quiz Zone.

There is no separate home version yet, so some buttons and messages say
"Teacher". At home, the grown-up uses those.

## How it uses Sarvam AI

| Step | Model |
|---|---|
| A child's speech to text | **Saaras** (`saaras:v4`) |
| Story openings, questions, ideas for a quiet child, endings, and the safety check | **Sarvam-105B** (`sarvam-105b-conversations`) |
| Reading a book page for the Book Page Quiz | **Sarvam Vision** (Document AI, Parse) |
| The page's summary and quiz questions | **Sarvam-105B** (`sarvam-105b-conversations`) |
| Chintu's voice in Hindi | **Bulbul** (`bulbul:v4-flash`, children's voice `ritu_hi_kids`) |
| Chintu's voice in the other ten languages | **Bulbul** (`bulbul:v3`, voice `ishita`) |

```text
Child speaks → Saaras → safety check → Sarvam-105B → Bulbul → Chintu replies
```

**Languages:** English, Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi,
Odia, Punjabi, Tamil, and Telugu.

**The code stays in charge, not the AI.** Code decides whose turn it is, which
round it is, and whether a quiz answer is right. Every AI reply is checked for
its shape, and asked for again if it does not fit. In a Book Page Quiz, a question
is kept only if its answer is found in a sentence on the page.

## Children's safety and privacy

- **Safety check first.** Each child's words are checked before the story goes
  on. If a child seems hurt or unsafe, Chintu does not ask more questions. The
  circle stops and asks the teacher to step in, and those words are left out of
  the story.
- **Child voice recordings are never saved.** They are sent to Sarvam for
  transcription and not stored by the app. If no one speaks, nothing is sent.
  The app includes generic synthesized quiz-feedback phrases in English, Hindi,
  and Marathi as bundled audio assets; they contain no child voice or
  child-specific information.
- **No accounts and no database.** Names and turns are cleared when the page is
  closed or refreshed.
- **Story history stays in the browser.** The latest 20 finished stories are
  saved on that device only, without showing which child said what. The teacher
  can delete them.
- **What Sarvam receives:** the recorded turns, the story text, and the
  children's first names, so that Chintu can speak to each child by name.
- **Book pages:** the page goes to Sarvam to be read. The app does not save it,
  but Sarvam's documentation says uploaded documents are kept for 45 days by
  default. Use printed book pages only, without names, faces, or homework.

The safety check is an AI and can make mistakes. A teacher should always be
present.

## Run it on your computer

You need Python 3.12, a recent version of Node.js, a microphone, and a
[Sarvam AI](https://www.sarvam.ai) API key.

### 1. Set up the server

Windows PowerShell:

```powershell
git clone https://github.com/vrush1588/samvaad-gurukul.git
cd samvaad-gurukul
python -m venv server\.venv
.\server\.venv\Scripts\python.exe -m pip install -r server\requirements.txt
Copy-Item server\.env.example server\.env
```

macOS or Linux:

```bash
git clone https://github.com/vrush1588/samvaad-gurukul.git
cd samvaad-gurukul
python3 -m venv server/.venv
server/.venv/bin/python -m pip install -r server/requirements.txt
cp server/.env.example server/.env
```

Open `server/.env` and add your key after `SARVAM_API_KEY=`.

### 2. Start the server

```powershell
# Windows
.\server\.venv\Scripts\python.exe -m uvicorn main:app --app-dir server
```

```bash
# macOS or Linux
server/.venv/bin/python -m uvicorn main:app --app-dir server
```

### 3. Start the app

In a second terminal, from the project folder:

```text
cd client
npm install
npm run dev
```

Open <http://localhost:5173> and allow the microphone when the browser asks.

After changing server code, stop the server and start it again.

## Put it online with Render

`render.yaml` describes one web service: FastAPI serves both the API and the
built React app.

1. In the [Render Dashboard](https://dashboard.render.com), choose
   **New > Blueprint** and connect this repository.
2. Enter your key when Render asks for `SARVAM_API_KEY`. It is stored in
   Render's settings, never in this repository.
3. Apply, wait for the build, and open the service's `onrender.com` address.

**Usage limits** protect the Sarvam quota. Change them in `render.yaml`:

| Setting | Default | What it limits |
|---|---|---|
| `MAX_SARVAM_CALLS_PER_DAY` | 300 | Paid requests to Sarvam in a day (India time), for everyone together |
| `MAX_VISITOR_REQUESTS_PER_MINUTE` | 20 | Requests from one internet connection |
| `MAX_VISITOR_REQUESTS_PER_HOUR` | 100 | Requests from one internet connection |

The counts are kept in memory, so they start again from zero when the service
restarts, and the service must run as one process. On Render's free plan the
service sleeps after 15 quiet minutes, and the next visit takes about a minute.

## Tests

From the project folder:

```powershell
# Windows
cd server
.\.venv\Scripts\python.exe -m unittest test_main
```

```bash
# macOS or Linux
cd server
.venv/bin/python -m unittest test_main
```

The tests do not call Sarvam, so they need no key and cost nothing.

## Project layout

| Folder | What is inside |
|---|---|
| `client/src/screens` | One file for each screen |
| `client/src/components` | Shared parts, such as the discussion circle |
| `client/src/hooks` | Microphone, audio player, and quiz logic |
| `client/src/state` | Plain rules: turns, seats, voice detection, and history |
| `client/src/i18n` | Screen text in eleven languages |
| `server/main.py` | The API, and the only code that talks to Sarvam |
| `server/limits.py` | Usage limits for each visitor and for the whole day |
| `server/prompts` | Chintu's instructions |

Built with React 19, Vite, Tailwind CSS, and FastAPI.

## License

The code is under the [MIT License](LICENSE).
