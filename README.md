# Samvaad Gurukul

## Structure

- `client/src/screens`: Application screens
- `client/src/components`: Reusable UI components
- `client/src/hooks`: Recorder and audio hooks
- `client/src/state`: Shared session state
- `client/src/i18n`: Hindi, English, and Kannada text
- `client/src/data`: Quiz question data
- `server/main.py`: FastAPI application and health endpoint
- `server/requirements.txt`: Python server dependencies
- `server/chat_example.py`: Sarvam chat example
- `server/routes` and `server/sarvam`: Existing JavaScript stubs, retained but unused by FastAPI
- `server/prompts`: Chintu prompt templates

## Run locally

From the repository root, start the FastAPI server:

```powershell
.\server\.venv\Scripts\python.exe -m uvicorn main:app --reload --app-dir server
```

In another terminal, start the React app:

```powershell
Set-Location client
npm install
npm run dev
```

The React home page records a short voice turn and posts it to `/api/turn`. Audio
and transcript data stay in memory and are not written to disk. Add your key to
`server/.env` before using the voice loop.

Hindi uses Bulbul v4 Flash's `ritu_hi_kids` persona. English, Kannada, and Marathi
keep the Bulbul v3 `ishita` voice because the Kids persona is Hindi-specific.
