import base64
import binascii
import json
import os
import random
import re
from collections.abc import Callable
from functools import lru_cache
from pathlib import Path
from time import perf_counter
from typing import Annotated, Any, Literal, TypeVar

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from pydantic import BaseModel, Field, StringConstraints, ValidationError, model_validator
from sarvamai import SarvamAI
from sarvamai.core.api_error import ApiError
from starlette.concurrency import run_in_threadpool

app = FastAPI()

load_dotenv(Path(__file__).with_name(".env"))

LANGUAGE_INSTRUCTIONS = {
    "hi-IN": "Hindi, written in Devanagari",
    "en-IN": "Indian English, written in Latin script",
    "gu-IN": "Gujarati, written in Gujarati script",
    "kn-IN": "Kannada, written in Kannada script",
    "mr-IN": "Marathi, written in Devanagari",
    "pa-IN": "Punjabi, written in Gurmukhi script",
    "ta-IN": "Tamil, written in Tamil script",
}
TTS_VOICES = {
    "hi-IN": ("bulbul:v4-flash", "ritu_hi_kids"),
}
for _language_code in LANGUAGE_INSTRUCTIONS:
    if _language_code != "hi-IN":
        TTS_VOICES[_language_code] = ("bulbul:v3", "ishita")
SUPPORTED_AUDIO_TYPES = {
    "audio/webm": ".webm",
    "audio/mp4": ".mp4",
    "video/mp4": ".mp4",
    "audio/ogg": ".ogg",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/aac": ".aac",
    "audio/flac": ".flac",
    "audio/x-flac": ".flac",
}


def read_prompt(name: str) -> str:
    path = Path(__file__).with_name("prompts") / name
    return path.read_text(encoding="utf-8")


CHINTU_PROMPT = read_prompt("chintu.txt")
STORY_PROMPT = read_prompt("story_circle.txt")
ENDING_PROMPT = read_prompt("story_ending.txt")
OPENING_PROMPT = read_prompt("story_opening.txt")
STICKER_PROMPT = read_prompt("sticker_rule.txt")
# Only for prompts that include something a child has just said.
ALERT_PROMPT = read_prompt("story_alert.txt")
SAFETY_PROMPT = read_prompt("safety_check.txt")
TOTAL_ROUNDS = 2
# 6 children with 2 turns each. An extra chance replaces a passed turn.
MAX_STORY_TURNS = 12
CHAT_ATTEMPTS = 3
TEACHER_ALERT = "TEACHER_ALERT"
# The same list the screen uses, so there is only one to keep up to date.
STICKERS_FILE = (
    Path(__file__).parent.parent / "client" / "src" / "data" / "stickers.json"
)
STICKERS = json.loads(STICKERS_FILE.read_text(encoding="utf-8"))
NO_STICKER = "none"
Topic = Literal["jungle", "school", "space", "fair", "surprise"]
TOPIC_PLACES = {
    "jungle": "a green jungle",
    "school": "a school",
    "space": "outer space",
    "fair": "a village fair",
}
# "Surprise" picks one of these.
SURPRISE_PLACES = [
    "a sunny beach",
    "a rainy garden",
    "a train station",
    "a busy kitchen",
    "a quiet library",
    "a snowy hill",
    "a farm",
    "a rooftop in the evening",
]
CHARACTERS = [
    "a squirrel",
    "a baby elephant",
    "a monkey",
    "a turtle",
    "a peacock",
    "a robot",
    "a cat",
    "a puppy",
    "a camel",
    "a frog",
    "two friends",
    "a kind grandmother",
    "a group of children",
    "a duck",
]
SCRIPTS = {
    "hi-IN": r"[\u0900-\u097f]",
    "gu-IN": r"[\u0a80-\u0aff]",
    "mr-IN": r"[\u0900-\u097f]",
    "pa-IN": r"[\u0a00-\u0a7f]",
    "ta-IN": r"[\u0b80-\u0bff]",
    "kn-IN": r"[\u0c80-\u0cff]",
    "en-IN": r"[a-z]",
}
# Fixed words, so an extra chance always sounds optional.
EXTRA_CHANCE = {
    "hi-IN": "{name}, क्या तुम्हें कहानी में कुछ जोड़ना है? मन न हो तो भी ठीक है।",
    "en-IN": "{name}, would you like to add something to the story? It is fine if not.",
    "kn-IN": "{name}, ಕಥೆಗೆ ಏನಾದರೂ ಸೇರಿಸಲು ಇಷ್ಟವಿದೆಯೇ? ಇಲ್ಲದಿದ್ದರೂ ಪರವಾಗಿಲ್ಲ.",
    "mr-IN": "{name}, तुला गोष्टीत काही जोडायचं आहे का? नसेल तरी चालेल.",
}
for _language_code in LANGUAGE_INSTRUCTIONS:
    EXTRA_CHANCE.setdefault(
        _language_code,
        "{name}, would you like to add something to the story? It is fine if not.",
    )
# Fixed words, so the AI can never make a promise about a child's safety.
TEACHER_WILL_HELP = {
    "hi-IN": "मुझे बताने के लिए शुक्रिया। टीचर तुम्हारी मदद करेंगे।",
    "en-IN": "Thank you for telling me. Your teacher will help you.",
    "kn-IN": "ನನಗೆ ಹೇಳಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ. ಟೀಚರ್ ನಿನಗೆ ಸಹಾಯ ಮಾಡುತ್ತಾರೆ.",
    "mr-IN": "मला सांगितल्याबद्दल धन्यवाद. टीचर तुला मदत करतील.",
}
for _language_code in LANGUAGE_INSTRUCTIONS:
    TEACHER_WILL_HELP.setdefault(
        _language_code,
        "Thank you for telling me. Your teacher will help you.",
    )
MAX_RECORDING_MS = 25_000
Result = TypeVar("Result")
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)
]


class StoryTurn(BaseModel):
    name: Name
    text: str = Field(min_length=1, max_length=2000)


Opening = Annotated[str, StringConstraints(min_length=1, max_length=400)]


class StoryContext(BaseModel):
    name: Name
    # How Chintu began the story, and what Chintu asked the first child.
    opening: Opening
    opening_question: Opening
    # Stickers already on the scene, so a new one is chosen.
    stickers: list[str] = Field(default=[], max_length=20)
    grade: int = Field(ge=2, le=5)
    history: list[StoryTurn] = Field(max_length=MAX_STORY_TURNS)
    round: int = Field(ge=1, le=TOTAL_ROUNDS)
    is_last_turn: bool
    # Who the question is for. Empty on the last turn, when nobody is next.
    next_name: Name | None = None
    next_round: int | None = Field(default=None, ge=1, le=TOTAL_ROUNDS)
    next_is_extra: bool = False

    @model_validator(mode="after")
    def someone_is_next_unless_last(self) -> "StoryContext":
        if not self.is_last_turn and (not self.next_name or not self.next_round):
            raise ValueError("next_name and next_round are needed")
        return self


class StoryTurnRequest(StoryContext):
    audio_base64: str = Field(min_length=1, max_length=8_000_000)
    audio_type: str
    duration_ms: int = Field(gt=0, le=MAX_RECORDING_MS)


@lru_cache(maxsize=1)
def get_client() -> SarvamAI:
    api_key = os.getenv("SARVAM_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Sarvam is not configured. Add SARVAM_API_KEY to server/.env.",
        )
    return SarvamAI(api_subscription_key=api_key)


def timed_call(service: str, call: Callable[[], Result]) -> tuple[Result, float]:
    started_at = perf_counter()
    try:
        result = call()
    except ApiError as error:
        status = error.status_code or "unknown"
        raise HTTPException(
            status_code=502,
            detail=f"{service} request failed (HTTP {status}).",
        ) from error
    except httpx.HTTPError as error:
        raise HTTPException(
            status_code=502,
            detail=f"Could not reach {service}. Check the network and retry.",
        ) from error
    return result, round((perf_counter() - started_at) * 1000, 1)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def synthesize_speech(
    client: SarvamAI, text: str, language_code: str
) -> tuple[str, float]:
    tts_model, tts_speaker = TTS_VOICES[language_code]
    speech, bulbul_ms = timed_call(
        "Bulbul",
        lambda: client.text_to_speech.convert(
            text=text,
            language_code=language_code,
            model=tts_model,
            speaker=tts_speaker,
            output_audio_codec="wav",
        ),
    )
    if not speech.audios:
        raise HTTPException(status_code=502, detail="Bulbul returned no audio.")
    return speech.audios[0], bulbul_ms


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    language_code: str


# A plain "def" route: FastAPI runs it in a worker thread, so the slow
# Bulbul call does not block other requests.
@app.post("/api/speak")
def speak(body: SpeakRequest) -> dict[str, str]:
    if body.language_code not in TTS_VOICES:
        raise HTTPException(status_code=422, detail="Unsupported language.")
    audio_base64, _ = synthesize_speech(get_client(), body.text, body.language_code)
    return {"audio_base64": audio_base64}


def ask_chat(
    client: SarvamAI,
    prompts: list[str],
    user_message: str,
    language_code: str,
    max_tokens: int,
    **options: Any,
) -> tuple[str, float]:
    language = f"Selected language: {LANGUAGE_INSTRUCTIONS[language_code]}."
    completion, chat_ms = timed_call(
        "Chat",
        lambda: client.chat.completions_v2(
            model="sarvam-105b-conversations",
            messages=[
                {"role": "system", "content": "\n\n".join([*prompts, language])},
                {"role": "user", "content": user_message},
            ],
            max_tokens=max_tokens,
            **options,
        ),
    )
    if not completion.choices or not completion.choices[0].message.content:
        raise HTTPException(status_code=502, detail="Chintu returned no reply.")
    return completion.choices[0].message.content.strip(), chat_ms


def ask_chat_for_fields(
    client: SarvamAI,
    prompts: list[str],
    user_message: str,
    language_code: str,
    fields: dict[str, dict[str, Any]],
    is_good: Callable[[dict[str, Any]], bool],
    **options: Any,
) -> tuple[dict[str, Any], float]:
    """Asks for separate named fields, and tries again if they are not usable."""
    schema = {
        "type": "object",
        "properties": fields,
        "required": list(fields),
        "additionalProperties": False,
    }
    total_ms = 0.0
    for _ in range(CHAT_ATTEMPTS):
        text, chat_ms = ask_chat(
            client,
            prompts,
            user_message,
            language_code,
            300,
            response_format={
                "type": "json_schema",
                "json_schema": {"name": "reply", "strict": True, "schema": schema},
            },
            **options,
        )
        total_ms += chat_ms
        try:
            answer = json.loads(text)
        except json.JSONDecodeError:
            continue
        if (
            isinstance(answer, dict)
            and all(field in answer for field in fields)
            and is_good(answer)
        ):
            return answer, total_ms
    raise HTTPException(status_code=502, detail="Chintu could not find the words.")


def pick_sticker(
    client: SarvamAI, line: str, choices: list[str], language_code: str
) -> str:
    """A question of its own. Mixed into a story prompt, the AI makes some up."""
    if not choices:
        return NO_STICKER
    pictures = "\n".join(f"- {id}: {STICKERS[id]['meaning']}" for id in choices)
    try:
        answer, _ = ask_chat_for_fields(
            client,
            [STICKER_PROMPT, f"Pictures:\n{pictures}\n- none: none of these"],
            line,
            language_code,
            {"sticker": {"type": "string", "enum": [*choices, NO_STICKER]}},
            lambda answer: answer["sticker"] in [*choices, NO_STICKER],
            temperature=0,
        )
    except HTTPException:
        # Only a decoration, so a problem here must not stop the story.
        return NO_STICKER
    return answer["sticker"]


def is_sentence(text: object) -> bool:
    return (
        isinstance(text, str)
        and len(text) <= 250
        and "\n" not in text
        and "[" not in text
        and re.fullmatch(r"[^.!?।]+[.!।]+[\"'”’]*", text.strip()) is not None
    )


def is_question(text: object) -> bool:
    return (
        isinstance(text, str)
        and len(text) <= 250
        and "\n" not in text
        and "[" not in text
        and re.fullmatch(r"[^.!?।]+\?", text.strip()) is not None
    )


def is_in_script(text: str, language_code: str) -> bool:
    """Every word is in the language's own script."""
    words = re.findall(r"[^\W\d_]+", text)
    return bool(words) and all(
        re.match(SCRIPTS[language_code], word, re.IGNORECASE) for word in words
    )


ENGLISH_QUESTION_WORDS = set(
    "what who where when why how which do does did can could will would is are".split()
)


def ask_by_name(name: str, question: str) -> str:
    """The code says who is asked, so the AI can never choose or misname them."""
    question = question.strip()
    if question.split(" ")[0].lower() in ENGLISH_QUESTION_WORDS:
        question = question[0].lower() + question[1:]
    return f"{name}, {question}"


def needs_teacher(
    client: SarvamAI, transcript: str, language_code: str
) -> tuple[bool, float]:
    """A check of its own. Mixed into a story prompt, the AI can miss it."""
    answer, chat_ms = ask_chat(
        client, [SAFETY_PROMPT], f"The child said: {transcript}", language_code, 20
    )
    return TEACHER_ALERT in answer, chat_ms


def is_good_ending(text: str) -> bool:
    """Two finished sentences and no question."""
    ends = re.findall(r"[.!।]+[\"'”’]*(?=\s|$)", text)
    is_finished = re.search(r"[.!।][\"'”’]*$", text) is not None
    return is_finished and len(ends) == 2 and "?" not in text


def write_ending(
    client: SarvamAI,
    grade: int,
    opening: str,
    turns: list[StoryTurn],
    language_code: str,
    last_words: str | None = None,
) -> tuple[str, float]:
    """Returns the ending, or TEACHER_ALERT if last_words need a teacher."""
    # Names are left out, so the ending cannot credit or misname a child.
    ideas = "\n".join(f"- {turn.text}" for turn in turns) or "(none before this)"
    message = (
        f"Grade: {grade}\n\nChintu's opening: {opening}\n\n"
        f"The children's ideas:\n{ideas}"
    )
    prompts = [CHINTU_PROMPT, ENDING_PROMPT]
    if last_words:
        message += f"\n\nThe current child just added the last idea: {last_words}"
        prompts.append(ALERT_PROMPT)

    total_ms = 0.0
    for _ in range(CHAT_ATTEMPTS):
        ending, chat_ms = ask_chat(client, prompts, message, language_code, 250)
        total_ms += chat_ms
        if last_words and TEACHER_ALERT in ending:
            return TEACHER_ALERT, total_ms
        if TEACHER_ALERT not in ending and is_good_ending(ending):
            return ending, total_ms
    raise HTTPException(status_code=502, detail="Chintu could not end the story.")


def write_question(
    client: SarvamAI, story: StoryContext, transcript: str, language_code: str
) -> tuple[str, float]:
    """Returns Chintu's reply, or TEACHER_ALERT, and the time taken."""
    answer, chat_ms = ask_chat_for_fields(
        client,
        [CHINTU_PROMPT, STORY_PROMPT],
        build_story_message(story, transcript),
        language_code,
        {
            "needs_teacher": {"type": "boolean"},
            "comment": {"type": "string"},
            "question": {"type": "string"},
        },
        lambda answer: answer["needs_teacher"] is True
        or (is_sentence(answer["comment"]) and is_question(answer["question"])),
    )
    if answer["needs_teacher"] is True:
        return TEACHER_ALERT, chat_ms
    if story.next_is_extra:
        question = EXTRA_CHANCE[language_code].format(name=story.next_name)
    else:
        question = ask_by_name(story.next_name, answer["question"])
    reply = f"{answer['comment'].strip()} {question}"
    return reply, chat_ms


def build_story_message(story: StoryContext, transcript: str) -> str:
    earlier = "\n".join(f"{turn.name}: {turn.text}" for turn in story.history)
    return (
        f"Grade: {story.grade}\n"
        f"This turn is in round {story.round} of {TOTAL_ROUNDS}. "
        f"Is it the last turn: no.\n"
        f"Your question is for: round {story.next_round} of {TOTAL_ROUNDS}.\n\n"
        f"Chintu's opening: {story.opening} {story.opening_question}\n\n"
        f"Story so far:\n{earlier or '(nothing yet, this is the first turn)'}\n\n"
        f"{story.name} just said: {transcript}"
    )


def process_turn(
    audio: bytes,
    content_type: str,
    language_code: str,
    story: StoryContext | None = None,
) -> dict[str, object]:
    client = get_client()
    extension = SUPPORTED_AUDIO_TYPES[content_type]

    transcription, saaras_ms = timed_call(
        "Saaras",
        lambda: client.speech_to_text.transcribe(
            file=(f"recording{extension}", audio, content_type),
            model="saaras:v4",
            mode="transcribe",
            language_code=language_code,
        ),
    )
    transcript = (transcription.transcript or "").strip()
    timings: dict[str, float | None] = {
        "saaras": saaras_ms,
        "chat": None,
        "bulbul": None,
    }

    if not transcript:
        return {
            "transcript": "",
            "reply": "",
            "audio_base64": None,
            "timings_ms": timings,
            "sticker": NO_STICKER,
            "retake": True,
            "teacher_alert": False,
        }

    alert, safety_ms = (
        needs_teacher(client, transcript, language_code) if story else (False, 0.0)
    )
    sticker = NO_STICKER
    if alert:
        reply, timings["chat"] = TEACHER_ALERT, 0.0
    elif story and story.is_last_turn:
        reply, timings["chat"] = write_ending(
            client,
            story.grade,
            story.opening,
            story.history,
            language_code,
            last_words=transcript,
        )
    elif story:
        reply, timings["chat"] = write_question(
            client, story, transcript, language_code
        )
        if reply != TEACHER_ALERT:
            choices = [id for id in STICKERS if id not in story.stickers]
            sticker = pick_sticker(client, transcript, choices, language_code)
    else:
        reply, timings["chat"] = ask_chat(
            client, [CHINTU_PROMPT], transcript, language_code, 120
        )

    timings["chat"] = round(timings["chat"] + safety_ms, 1)

    teacher_alert = TEACHER_ALERT in reply
    if teacher_alert:
        reply = TEACHER_WILL_HELP[language_code]

    audio_base64, timings["bulbul"] = synthesize_speech(client, reply, language_code)

    return {
        "transcript": transcript,
        "reply": reply,
        "audio_base64": audio_base64,
        "timings_ms": timings,
        "sticker": sticker,
        "retake": False,
        "teacher_alert": teacher_alert,
    }


class StartRequest(BaseModel):
    language: str
    grade: int = Field(ge=2, le=5)
    topic: Topic
    first_name: Name


def write_opening(
    client: SarvamAI, grade: int, topic: str, language_code: str
) -> dict[str, Any]:
    place = TOPIC_PLACES.get(topic) or random.choice(SURPRISE_PLACES)
    # Picked at random, because the AI alone tends to repeat its favourites.
    character = random.choice(CHARACTERS)
    idea = random.choice(list(STICKERS))
    answer, _ = ask_chat_for_fields(
        client,
        [CHINTU_PROMPT, OPENING_PROMPT],
        f"Grade: {grade}\nPlace: {place}\n"
        f"Character: {character}\nIdea: {idea}",
        language_code,
        {
            "sentence": {"type": "string"},
            "question": {"type": "string"},
        },
        lambda answer: is_sentence(answer["sentence"])
        and is_question(answer["question"])
        and is_in_script(answer["sentence"] + answer["question"], language_code),
        temperature=1,
    )
    return answer


# There is no ready-made story to fall back on: if this fails, the screen
# offers to try again.
@app.post("/api/start")
def start(body: StartRequest) -> dict[str, str]:
    if body.language not in LANGUAGE_INSTRUCTIONS:
        raise HTTPException(status_code=422, detail="Unsupported language.")
    client = get_client()
    answer = write_opening(client, body.grade, body.topic, body.language)
    sentence = answer["sentence"].strip()
    question = ask_by_name(body.first_name, answer["question"])
    audio_base64, _ = synthesize_speech(client, f"{sentence} {question}", body.language)
    return {
        "opening": sentence,
        "question": question,
        "sticker": pick_sticker(client, sentence, list(STICKERS), body.language),
        "audio_base64": audio_base64,
    }


class EndingRequest(BaseModel):
    grade: int = Field(ge=2, le=5)
    opening: Opening
    history: list[StoryTurn] = Field(min_length=1, max_length=MAX_STORY_TURNS)


# For a story whose last turn was a Pass, so there is no recording to send.
@app.post("/api/ending")
async def ending(request: Request, language_code: str = Query(...)) -> dict[str, str]:
    if language_code not in LANGUAGE_INSTRUCTIONS:
        raise HTTPException(status_code=422, detail="Unsupported language.")
    # Read by hand, so an error never repeats the children's words.
    try:
        story = EndingRequest.model_validate_json(await request.body())
    except ValidationError as error:
        raise HTTPException(status_code=422, detail="Invalid story.") from error
    return await run_in_threadpool(end_story, story, language_code)


def end_story(story: EndingRequest, language_code: str) -> dict[str, str]:
    client = get_client()
    text, _ = write_ending(
        client, story.grade, story.opening, story.history, language_code
    )
    audio_base64, _ = synthesize_speech(client, text, language_code)
    return {"ending": text, "audio_base64": audio_base64}


async def story_turn(body: bytes, language_code: str) -> dict[str, object]:
    # Error details never repeat the input, because it holds children's words.
    try:
        story = StoryTurnRequest.model_validate_json(body)
        audio = base64.b64decode(story.audio_base64, validate=True)
    except (ValidationError, binascii.Error) as error:
        raise HTTPException(status_code=422, detail="Invalid story turn.") from error
    audio_type = story.audio_type.split(";", 1)[0].lower()
    if audio_type not in SUPPORTED_AUDIO_TYPES:
        raise HTTPException(status_code=415, detail="Unsupported recording format.")
    return await run_in_threadpool(
        process_turn, audio, audio_type, language_code, story
    )


# Accepts a Story Circle turn as JSON, or a bare recording (VoiceTest.jsx).
@app.post("/api/turn")
async def turn(
    request: Request,
    language_code: str = Query(...),
) -> dict[str, object]:
    if language_code not in LANGUAGE_INSTRUCTIONS:
        raise HTTPException(status_code=422, detail="Unsupported language.")

    content_type = request.headers.get("content-type", "").split(";", 1)[0].lower()
    if content_type == "application/json":
        return await story_turn(await request.body(), language_code)
    if content_type not in SUPPORTED_AUDIO_TYPES:
        raise HTTPException(
            status_code=415,
            detail="Unsupported recording format. Use WebM, MP4, OGG, WAV, MP3, AAC, or FLAC.",
        )

    duration_header = request.headers.get("x-recording-duration-ms")
    try:
        duration_ms = int(duration_header or "")
    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail="Recording duration is missing or invalid.",
        ) from error
    if duration_ms <= 0 or duration_ms > MAX_RECORDING_MS:
        raise HTTPException(
            status_code=400,
            detail="Recording must be between 1 ms and 25 seconds.",
        )

    audio = await request.body()
    if not audio:
        raise HTTPException(status_code=400, detail="The recording is empty.")

    return await run_in_threadpool(process_turn, audio, content_type, language_code)
