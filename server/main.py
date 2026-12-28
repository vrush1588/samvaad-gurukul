import base64
import binascii
import html
import io
import json
import os
import random
import re
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from time import monotonic, perf_counter, sleep
from typing import Annotated, Any, Literal, TypeVar

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from pypdf import PdfReader
from pydantic import BaseModel, Field, StringConstraints, ValidationError, model_validator
from sarvamai import SarvamAI
from sarvamai.core.api_error import ApiError
from starlette.concurrency import run_in_threadpool

from limits import LimitReached, UsageLimits

app = FastAPI()

# On Render there is no .env file. The values come from its settings page.
load_dotenv(Path(__file__).with_name(".env"))
usage = UsageLimits.from_env()
MAX_BODY_BYTES = 12 * 1024 * 1024


@app.middleware("http")
async def guard_api(request: Request, call_next: Callable[..., Any]) -> Response:
    """Every POST to the API can cost quota, so it is counted first."""
    if request.method != "POST" or not request.url.path.startswith("/api/"):
        return await call_next(request)
    size = request.headers.get("content-length", "")
    if not size.isdigit():
        return JSONResponse({"detail": "length-required"}, status_code=411)
    if int(size) > MAX_BODY_BYTES:
        return JSONResponse({"detail": "too-big"}, status_code=413)
    try:
        usage.count_visit(request.client.host if request.client else "unknown")
    except LimitReached as limit:
        return JSONResponse({"detail": limit.code}, status_code=429)
    return await call_next(request)

LANGUAGE_INSTRUCTIONS = {
    "hi-IN": "Hindi, written in Devanagari",
    "en-IN": "Indian English, written in Latin script",
    "bn-IN": "Bengali, written in Bengali script",
    "gu-IN": "Gujarati, written in Gujarati script",
    "kn-IN": "Kannada, written in Kannada script",
    "ml-IN": "Malayalam, written in Malayalam script",
    "mr-IN": "Marathi, written in Devanagari",
    "od-IN": "Odia, written in the Odia script",
    "pa-IN": "Punjabi, written in Gurmukhi script",
    "ta-IN": "Tamil, written in Tamil script",
    "te-IN": "Telugu, written in Telugu script",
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
IDEAS_PROMPT = read_prompt("story_ideas.txt")
BOOK_SUMMARY_PROMPT = read_prompt("book_summary.txt")
BOOK_QUIZ_PROMPT = read_prompt("book_quiz.txt")
STICKER_PROMPT = read_prompt("sticker_rule.txt")
# Only for prompts that include something a child has just said.
ALERT_PROMPT = read_prompt("story_alert.txt")
SAFETY_PROMPT = read_prompt("safety_check.txt")
SMALL_CHILDREN_PROMPT = read_prompt("small_children.txt")
# LKG and UKG: shorter lines, two ideas with every question, slower speech.
SMALL_GRADES = ("LKG", "UKG")
SMALL_MAX_WORDS = 9
SMALL_PACE = 0.85
NORMAL_PACE = 1.0
OR_WORDS = {
    "hi-IN": "या",
    "en-IN": "or",
    "bn-IN": "নাকি",
    "gu-IN": "કે",
    "kn-IN": "ಅಥವಾ",
    "ml-IN": "അല്ലെങ്കിൽ",
    "mr-IN": "किंवा",
    "od-IN": "କିମ୍ବା",
    "pa-IN": "ਜਾਂ",
    "ta-IN": "அல்லது",
    "te-IN": "లేదా",
}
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
# Off to save Sarvam quota: each sticker costs one more request per turn. The
# scene then shows fixed pictures for the topic.
USE_AI_STICKERS = False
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
    "bn-IN": r"[\u0980-\u09ff]",
    "gu-IN": r"[\u0a80-\u0aff]",
    "mr-IN": r"[\u0900-\u097f]",
    "od-IN": r"[\u0b00-\u0b7f]",
    "pa-IN": r"[\u0a00-\u0a7f]",
    "ta-IN": r"[\u0b80-\u0bff]",
    "kn-IN": r"[\u0c80-\u0cff]",
    "te-IN": r"[\u0c00-\u0c7f]",
    "ml-IN": r"[\u0d00-\u0d7f]",
    "en-IN": r"[a-z]",
}
# Fixed words, so an extra chance always sounds optional.
EXTRA_CHANCE = {
    "hi-IN": "{name}, क्या तुम्हें कहानी में कुछ जोड़ना है? मन न हो तो भी ठीक है।",
    "en-IN": "{name}, would you like to add something to the story? It is fine if not.",
    "bn-IN": "{name}, তুমি কি গল্পে কিছু যোগ করতে চাও? না চাইলেও ঠিক আছে।",
    "kn-IN": "{name}, ಕಥೆಗೆ ಏನಾದರೂ ಸೇರಿಸಲು ಇಷ್ಟವಿದೆಯೇ? ಇಲ್ಲದಿದ್ದರೂ ಪರವಾಗಿಲ್ಲ.",
    "ml-IN": "{name}, കഥയിൽ എന്തെങ്കിലും ചേർക്കണോ? വേണ്ടെങ്കിലും കുഴപ്പമില്ല.",
    "mr-IN": "{name}, तुला गोष्टीत काही जोडायचं आहे का? नसेल तरी चालेल.",
    "od-IN": "{name}, ତୁମେ କାହାଣୀରେ କିଛି ଯୋଡ଼ିବାକୁ ଚାହୁଁଛ କି? ନ ଚାହିଁଲେ ମଧ୍ୟ ଠିକ୍ ଅଛି।",
    "te-IN": "{name}, కథలో ఏదైనా చేర్చాలనుకుంటున్నావా? వద్దనుకున్నా పర్వాలేదు.",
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
    "bn-IN": "আমাকে বলার জন্য ধন্যবাদ। তোমার শিক্ষক তোমাকে সাহায্য করবেন।",
    "kn-IN": "ನನಗೆ ಹೇಳಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದ. ಟೀಚರ್ ನಿನಗೆ ಸಹಾಯ ಮಾಡುತ್ತಾರೆ.",
    "ml-IN": "എന്നോട് പറഞ്ഞതിന് നന്ദി. ടീച്ചർ നിന്നെ സഹായിക്കും.",
    "mr-IN": "मला सांगितल्याबद्दल धन्यवाद. टीचर तुला मदत करतील.",
    "od-IN": "ମୋତେ କହିଥିବାରୁ ଧନ୍ୟବାଦ। ଶିକ୍ଷକ ତୁମକୁ ସାହାଯ୍ୟ କରିବେ।",
    "te-IN": "నాకు చెప్పినందుకు ధన్యవాదాలు. మీ టీచర్ మీకు సహాయం చేస్తారు.",
}
for _language_code in LANGUAGE_INSTRUCTIONS:
    TEACHER_WILL_HELP.setdefault(
        _language_code,
        "Thank you for telling me. Your teacher will help you.",
    )
MAX_RECORDING_MS = 25_000
Result = TypeVar("Result")
GradeLevel = Annotated[int, Field(ge=1, le=5)] | Literal["LKG", "UKG"]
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
    grade: GradeLevel
    history: list[StoryTurn] = Field(max_length=MAX_STORY_TURNS)
    total_rounds: int = Field(default=TOTAL_ROUNDS, ge=1, le=TOTAL_ROUNDS)
    round: int = Field(ge=1, le=TOTAL_ROUNDS)
    is_last_turn: bool
    # Who the question is for. Empty on the last turn, when nobody is next.
    next_name: Name | None = None
    next_round: int | None = Field(default=None, ge=1, le=TOTAL_ROUNDS)
    next_is_extra: bool = False

    @model_validator(mode="after")
    def someone_is_next_unless_last(self) -> "StoryContext":
        if self.round > self.total_rounds:
            raise ValueError("round must be within total_rounds")
        if self.next_round is not None and self.next_round > self.total_rounds:
            raise ValueError("next_round must be within total_rounds")
        if not self.is_last_turn and (not self.next_name or not self.next_round):
            raise ValueError("next_name and next_round are needed")
        return self


class StoryTurnRequest(StoryContext):
    audio_base64: str = Field(min_length=1, max_length=8_000_000)
    audio_type: str
    duration_ms: int = Field(gt=0, le=MAX_RECORDING_MS)


def for_grade(grade: GradeLevel, *prompts: str) -> list[str]:
    """Adds the rules for small children after the usual ones."""
    if grade in SMALL_GRADES:
        return [*prompts, SMALL_CHILDREN_PROMPT]
    return list(prompts)


def is_short_enough(grade: GradeLevel, *texts: str) -> bool:
    return grade not in SMALL_GRADES or all(
        len(text.split()) <= SMALL_MAX_WORDS for text in texts
    )


@lru_cache(maxsize=1)
def get_client() -> SarvamAI:
    api_key = os.getenv("SARVAM_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Sarvam is not configured. Set SARVAM_API_KEY.",
        )
    return SarvamAI(api_subscription_key=api_key)


def timed_call(
    service: str, call: Callable[[], Result], is_paid: bool = True
) -> tuple[Result, float]:
    """Every request to Sarvam goes through here, so the daily limit holds."""
    if is_paid:
        try:
            usage.count_sarvam_call()
        except LimitReached as limit:
            raise HTTPException(status_code=429, detail=limit.code) from limit
    started_at = perf_counter()
    try:
        result = call()
    except ApiError as error:
        status = error.status_code or "unknown"
        # 402: the credits are finished. 429: too many requests in a minute.
        # The screen then says that Chintu is resting.
        if status in (402, 429):
            code = "daily-limit" if status == 402 else "slow-down"
            raise HTTPException(status_code=429, detail=code) from error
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
    client: SarvamAI,
    text: str,
    language_code: str,
    grade: GradeLevel | None = None,
) -> tuple[str, float]:
    tts_model, tts_speaker = TTS_VOICES[language_code]
    speech, bulbul_ms = timed_call(
        "Bulbul",
        lambda: client.text_to_speech.convert(
            text=text,
            language_code=language_code,
            model=tts_model,
            speaker=tts_speaker,
            pace=SMALL_PACE if grade in SMALL_GRADES else NORMAL_PACE,
            # Much smaller than WAV, so Chintu starts speaking sooner.
            output_audio_codec="mp3",
        ),
    )
    if not speech.audios:
        raise HTTPException(status_code=502, detail="Bulbul returned no audio.")
    return speech.audios[0], bulbul_ms


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    language_code: str
    grade: GradeLevel | None = None


# A plain "def" route: FastAPI runs it in a worker thread, so the slow
# Bulbul call does not block other requests.
@app.post("/api/speak")
def speak(body: SpeakRequest) -> dict[str, str]:
    if body.language_code not in TTS_VOICES:
        raise HTTPException(status_code=422, detail="Unsupported language.")
    audio_base64, _ = synthesize_speech(
        get_client(), body.text, body.language_code, body.grade
    )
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
    max_tokens: int = 300,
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
            max_tokens,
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
    if not USE_AI_STICKERS or not choices:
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


# These lose their capital letter when a name goes in front of them.
ENGLISH_FIRST_WORDS = set(
    "what who where when why how which do does did can could will would is are "
    "a an the that this so your he she it they we you there".split()
)


def after_name(text: str) -> str:
    """The same words, ready to follow a name and a comma."""
    text = text.strip()
    if text.split(" ")[0].lower() in ENGLISH_FIRST_WORDS:
        text = text[0].lower() + text[1:]
    return text


def say_to(name: str, text: str) -> str:
    """The code adds every name, so the AI can never choose or misname a child."""
    return f"{name}, {after_name(text)}"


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
    grade: GradeLevel,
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
    prompts = for_grade(grade, CHINTU_PROMPT, ENDING_PROMPT)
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
) -> tuple[str, str | None, float]:
    """Returns Chintu's reply (or TEACHER_ALERT), its question without a name,
    and the time taken."""
    answer, chat_ms = ask_chat_for_fields(
        client,
        for_grade(story.grade, CHINTU_PROMPT, STORY_PROMPT),
        build_story_message(story, transcript),
        language_code,
        {
            "needs_teacher": {"type": "boolean"},
            "comment": {"type": "string"},
            "question": {"type": "string"},
        },
        lambda answer: answer["needs_teacher"] is True
        or (
            is_sentence(answer["comment"])
            and is_question(answer["question"])
            and is_short_enough(story.grade, answer["comment"], answer["question"])
        ),
    )
    if answer["needs_teacher"] is True:
        return TEACHER_ALERT, None, chat_ms
    ask = None
    if story.next_is_extra:
        question = EXTRA_CHANCE[language_code].format(name=story.next_name)
    else:
        ask = after_name(answer["question"])
        question = say_to(story.next_name, ask)
    reply = f"{say_to(story.name, answer['comment'])} {question}"
    return reply, ask, chat_ms


def build_story_message(story: StoryContext, transcript: str) -> str:
    # Names are left out, so the AI cannot credit an idea to the wrong child.
    earlier = "\n".join(f"- {turn.text}" for turn in story.history)
    return (
        f"Grade: {story.grade}\n"
        f"This turn is in round {story.round} of {story.total_rounds}. "
        f"Is it the last turn: no.\n"
        f"Your question is for: round {story.next_round} of {story.total_rounds}.\n\n"
        f"Chintu's opening: {story.opening} {story.opening_question}\n\n"
        f"Story so far:\n{earlier or '(nothing yet, this is the first turn)'}\n\n"
        f"The current child just said: {transcript}"
    )


def write_with_safety_check(
    check: Callable[[], tuple[bool, float]], write: Callable[[], Result]
) -> Result | None:
    """Runs both at the same time, so children wait less.

    Returns None if the child needs a teacher. What the AI wrote is then
    thrown away, and is never shown or spoken.
    """
    pool = ThreadPoolExecutor(max_workers=2)
    try:
        checking = pool.submit(check)
        writing = pool.submit(write)
        needs_help, _ = checking.result()
        return None if needs_help else writing.result()
    finally:
        # An alert must not wait for the writing to finish.
        pool.shutdown(wait=False)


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
            "ask": None,
            "ideas": [],
            "sticker": NO_STICKER,
            "retake": True,
            "teacher_alert": False,
        }

    chat_started_at = perf_counter()
    sticker = NO_STICKER
    # The question alone, so it can go to the next child if this one passes.
    ask = None
    ideas: dict[str, Any] = NO_IDEAS
    if story and story.is_last_turn:
        written = write_with_safety_check(
            lambda: needs_teacher(client, transcript, language_code),
            lambda: write_ending(
                client,
                story.grade,
                story.opening,
                story.history,
                language_code,
                last_words=transcript,
            ),
        )
        reply = written[0] if written else TEACHER_ALERT
    elif story:
        written = write_with_safety_check(
            lambda: needs_teacher(client, transcript, language_code),
            lambda: write_question(client, story, transcript, language_code),
        )
        reply, ask, _ = written or (TEACHER_ALERT, None, 0.0)
        if reply != TEACHER_ALERT:
            choices = [id for id in STICKERS if id not in story.stickers]
            sticker = pick_sticker(client, transcript, choices, language_code)
        if ask:
            ideas = ideas_for_small_children(
                story.grade,
                story.opening,
                ask,
                [*story.history, StoryTurn(name=story.name, text=transcript[:2000])],
                language_code,
            )
    else:
        reply, _ = ask_chat(client, [CHINTU_PROMPT], transcript, language_code, 120)

    timings["chat"] = round((perf_counter() - chat_started_at) * 1000, 1)

    teacher_alert = TEACHER_ALERT in reply
    if teacher_alert:
        reply = TEACHER_WILL_HELP[language_code]

    audio_base64, timings["bulbul"] = synthesize_speech(
        client,
        f"{reply} {ideas['choice']}".strip(),
        language_code,
        story.grade if story else None,
    )

    return {
        "transcript": transcript,
        "reply": reply,
        "audio_base64": audio_base64,
        "timings_ms": timings,
        "ask": ask,
        "ideas": ideas["ideas"],
        "sticker": sticker,
        "retake": False,
        "teacher_alert": teacher_alert,
    }


class StartRequest(BaseModel):
    language: str
    grade: GradeLevel
    topic: Topic
    first_name: Name


def write_opening(
    client: SarvamAI, grade: GradeLevel, topic: str, language_code: str
) -> dict[str, Any]:
    place = TOPIC_PLACES.get(topic) or random.choice(SURPRISE_PLACES)
    # Picked at random, because the AI alone tends to repeat its favourites.
    character = random.choice(CHARACTERS)
    idea = random.choice(list(STICKERS))
    answer, _ = ask_chat_for_fields(
        client,
        for_grade(grade, CHINTU_PROMPT, OPENING_PROMPT),
        f"Grade: {grade}\nPlace: {place}\n"
        f"Character: {character}\nIdea: {idea}",
        language_code,
        {
            "sentence": {"type": "string"},
            "question": {"type": "string"},
        },
        lambda answer: is_sentence(answer["sentence"])
        and is_question(answer["question"])
        and is_in_script(answer["sentence"] + answer["question"], language_code)
        and is_short_enough(grade, answer["sentence"], answer["question"]),
        temperature=1,
    )
    return answer


# There is no ready-made story to fall back on: if this fails, the screen
# offers to try again.
@app.post("/api/start")
def start(body: StartRequest) -> dict[str, Any]:
    if body.language not in LANGUAGE_INSTRUCTIONS:
        raise HTTPException(status_code=422, detail="Unsupported language.")
    client = get_client()
    answer = write_opening(client, body.grade, body.topic, body.language)
    sentence = answer["sentence"].strip()
    question = say_to(body.first_name, answer["question"])
    ask = after_name(answer["question"])
    ideas = ideas_for_small_children(body.grade, sentence, ask, [], body.language)
    audio_base64, _ = synthesize_speech(
        client,
        f"{sentence} {question} {ideas['choice']}".strip(),
        body.language,
        body.grade,
    )
    return {
        "opening": sentence,
        "question": question,
        "ask": ask,
        "ideas": ideas["ideas"],
        "sticker": pick_sticker(client, sentence, list(STICKERS), body.language),
        "audio_base64": audio_base64,
    }


class EndingRequest(BaseModel):
    grade: GradeLevel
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
    audio_base64, _ = synthesize_speech(client, text, language_code, story.grade)
    return {"ending": text, "audio_base64": audio_base64}


NO_IDEAS: dict[str, Any] = {"ideas": [], "choice": ""}


class IdeasRequest(BaseModel):
    grade: GradeLevel
    opening: Opening
    question: Opening
    history: list[StoryTurn] = Field(max_length=MAX_STORY_TURNS)


# The AI is told to keep it gentle. These are refused whatever it says.
UNKIND_EMOJI = set("🔫🔪🗡⚔💣🧨💀☠👻👹👺😈👿🩸⚰🪦🔥🚬🍺🍷")
EMOJI_PART = "[\u2300-\u2bff\U0001f000-\U0001faff]\ufe0f?[\U0001f3fb-\U0001f3ff]?"
# One picture. A few emoji are several parts joined by \u200d.
EMOJI = rf"{EMOJI_PART}(?:\u200d{EMOJI_PART})*"


def clean_ideas(answer: dict[str, Any]) -> list[dict[str, str]]:
    """The AI may add extra emoji, or put them in the words. Each idea keeps
    one, and not one that the other idea has too."""
    found = []
    for n in (1, 2):
        text, emoji = str(answer[f"text_{n}"]), str(answer[f"emoji_{n}"])
        pictures = [
            picture
            for picture in re.findall(EMOJI, f"{emoji} {text}")
            if not UNKIND_EMOJI & set(picture)
        ]
        words = " ".join(re.sub(EMOJI, " ", text).split())
        found.append((words, pictures))
    ideas = []
    for (words, pictures), (_, others) in zip(found, reversed(found)):
        own = [picture for picture in pictures if picture not in others]
        ideas.append({"text": words, "emoji": own[0] if own else ""})
    return ideas


def are_good_ideas(answer: dict[str, Any], language_code: str) -> bool:
    first, second = clean_ideas(answer)
    return (
        all(
            idea["emoji"] and is_idea(idea["text"], language_code)
            for idea in (first, second)
        )
        and first["text"].lower() != second["text"].lower()
    )


def is_idea(text: object, language_code: str) -> bool:
    return (
        isinstance(text, str)
        and len(text) <= 50
        and len(text.split()) <= 6
        and re.search(r"[.!?।\n\[]", text) is None
        and is_in_script(text, language_code)
    )


def write_ideas(story: IdeasRequest, language_code: str) -> dict[str, Any]:
    # Names are left out here too.
    earlier = "\n".join(f"- {turn.text}" for turn in story.history)
    answer, _ = ask_chat_for_fields(
        get_client(),
        [IDEAS_PROMPT],
        f"Grade: {story.grade}\n\nChintu's opening: {story.opening}\n\n"
        f"Story so far:\n{earlier or '(nothing yet)'}\n\n"
        f"The question: {story.question}",
        language_code,
        {
            field: {"type": "string"}
            for field in ("text_1", "emoji_1", "text_2", "emoji_2")
        },
        lambda answer: are_good_ideas(answer, language_code),
    )
    ideas = clean_ideas(answer)
    first, second = (idea["text"] for idea in ideas)
    # Spoken right after the question: "Home, or to the park?"
    choice = f"{first[0].upper()}{first[1:]}, {OR_WORDS[language_code]} {second}?"
    return {"ideas": ideas, "choice": choice}


def ideas_for_small_children(
    grade: GradeLevel,
    opening: str,
    question: str,
    history: list[StoryTurn],
    language_code: str,
) -> dict[str, Any]:
    """LKG and UKG hear two ideas with every question. Others only if quiet."""
    if grade not in SMALL_GRADES:
        return NO_IDEAS
    try:
        return write_ideas(
            IdeasRequest(
                grade=grade,
                opening=opening,
                question=question,
                history=history[-MAX_STORY_TURNS:],
            ),
            language_code,
        )
    except (HTTPException, ValidationError):
        # Only a help, so a problem here must not stop the story.
        return NO_IDEAS


# Two ideas for a child who is quiet. If this fails, the screen simply says
# "No hurry" instead.
@app.post("/api/ideas")
async def ideas(request: Request, language_code: str = Query(...)) -> dict[str, Any]:
    if language_code not in LANGUAGE_INSTRUCTIONS:
        raise HTTPException(status_code=422, detail="Unsupported language.")
    # Read by hand, so an error never repeats the children's words.
    try:
        story = IdeasRequest.model_validate_json(await request.body())
    except ValidationError as error:
        raise HTTPException(status_code=422, detail="Invalid story.") from error
    return await run_in_threadpool(write_ideas, story, language_code)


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


# Book Page Quiz: Sarvam Vision reads one page, then the AI writes a summary
# and questions about it. Nothing here is saved or logged.
MAX_BOOK_BYTES = 10 * 1024 * 1024
BOOK_READ_SECONDS = 60
BOOK_POLL_SECONDS = 2
MIN_BOOK_TEXT = 80
MAX_BOOK_TEXT = 6_000
MIN_BOOK_QUESTIONS = 3
MAX_BOOK_QUESTIONS = 5
BOOK_DONE = ("completed", "partially_completed")
BOOK_FAILED = ("failed", "rejected")
BOOK_SKIPPED_TAGS = ("header", "footer", "page-header", "page-footer", "page-number")


def book_problem(status: int, code: str) -> HTTPException:
    """The screen turns the code into a kind message."""
    return HTTPException(status_code=status, detail=code)


def get_book_type(data: bytes) -> tuple[str, str]:
    """Goes by the file's own first bytes, not by its name."""
    if data.startswith(b"\xff\xd8\xff"):
        return "page.jpg", "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "page.png", "image/png"
    if data.startswith(b"%PDF-"):
        return "page.pdf", "application/pdf"
    raise book_problem(415, "wrong-type")


def check_one_page(data: bytes) -> None:
    """Every page costs money, so a longer PDF is refused before it is sent."""
    try:
        page_count = len(PdfReader(io.BytesIO(data)).pages)
    except Exception as error:  # Broken and locked PDFs fail in many ways.
        raise book_problem(422, "unreadable") from error
    if page_count != 1:
        raise book_problem(422, "too-many-pages" if page_count else "unreadable")


def read_book_page(client: SarvamAI, data: bytes, language_code: str) -> str:
    name, content_type = get_book_type(data)
    job, _ = timed_call(
        "Sarvam Vision",
        lambda: client.doc_ai.parse(
            file=[(name, data, content_type)],
            language=language_code,
            output_format="md",
            content_type="printed",
            auto_orient=True,
        ),
    )
    give_up_at = monotonic() + BOOK_READ_SECONDS
    while True:
        job_status, _ = timed_call(
            "Sarvam Vision",
            lambda: client.doc_ai.get_status(job.job_id),
            is_paid=False,
        )
        if job_status.status in BOOK_DONE:
            break
        if job_status.status in BOOK_FAILED:
            raise book_problem(422, "unreadable")
        if monotonic() >= give_up_at:
            raise book_problem(504, "too-slow")
        sleep(BOOK_POLL_SECONDS)

    results, _ = timed_call(
        "Sarvam Vision",
        lambda: client.doc_ai.get_results(job.job_id),
        is_paid=False,
    )
    blocks = [
        block
        for document in results.documents or []
        for page in document.pages or []
        for block in sorted(page.blocks or [], key=lambda b: b.reading_order or 0)
    ]
    text = "\n".join(
        clean_book_text(block.text or "")
        for block in blocks
        if block.layout_tag not in BOOK_SKIPPED_TAGS
    ).strip()
    if len(text) < MIN_BOOK_TEXT:
        raise book_problem(422, "unreadable")
    return text[:MAX_BOOK_TEXT]


def clean_book_text(text: str) -> str:
    """Tables come back as HTML, and headings may have Markdown marks."""
    text = html.unescape(re.sub(r"<[^>]+>", " ", text))
    return " ".join(re.sub(r"[*#`]+", " ", text).split())


def simplify(text: object) -> str:
    """For comparing only: small letters, single spaces, no end marks."""
    if not isinstance(text, str):
        return ""
    return " ".join(text.split()).casefold().strip(" .!?।,;:\"'“”‘’")


def is_good_book_question(item: object, page_text: str) -> bool:
    """The AI writes the answer, so the code makes sure the page says it."""
    if not isinstance(item, dict) or not isinstance(item.get("others"), list):
        return False
    evidence, answer = simplify(item.get("evidence")), simplify(item.get("answer"))
    question = item.get("question")
    others = [simplify(other) for other in item["others"]]
    options = [answer, *others]
    return (
        isinstance(question, str)
        and 0 < len(question.strip()) <= 250
        and len(others) == 3
        and all(options)
        and all(len(option) <= 80 for option in options)
        and len(set(options)) == 4
        and evidence in simplify(page_text)
        and answer in evidence
        and answer != evidence
        and not any(other in evidence for other in others)
        and answer not in simplify(question)
    )


def get_good_book_questions(items: object, page_text: str) -> list[dict[str, Any]]:
    good: dict[str, dict[str, Any]] = {}
    for item in items if isinstance(items, list) else []:
        if is_good_book_question(item, page_text):
            # The same question twice is kept once.
            good.setdefault(
                simplify(item["question"]),
                {
                    "question": item["question"].strip(),
                    "answer": item["answer"].strip(),
                    "others": [other.strip() for other in item["others"]],
                    "evidence": item["evidence"].strip(),
                },
            )
    return list(good.values())[:MAX_BOOK_QUESTIONS]


def write_book_quiz(
    client: SarvamAI, grade: GradeLevel, page_text: str, language_code: str
) -> dict[str, Any]:
    message = f"Grade: {grade}\n\nThe page:\n{page_text}"
    about, _ = ask_chat_for_fields(
        client,
        [BOOK_SUMMARY_PROMPT],
        message,
        language_code,
        {"is_suitable": {"type": "boolean"}, "summary": {"type": "string"}},
        lambda answer: answer["is_suitable"] is False
        or (
            isinstance(answer["summary"], str)
            # The voice reads at most 500 characters at a time.
            and 20 <= len(answer["summary"].strip()) <= 450
        ),
        max_tokens=600,
    )
    if about["is_suitable"] is not True:
        raise book_problem(422, "not-suitable")

    text_field = {"type": "string"}
    question_fields = {
        "evidence": text_field,
        "question": text_field,
        "answer": text_field,
        "others": {"type": "array", "items": text_field},
    }
    quiz, _ = ask_chat_for_fields(
        client,
        [BOOK_QUIZ_PROMPT],
        message,
        language_code,
        {
            "questions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": question_fields,
                    "required": list(question_fields),
                    "additionalProperties": False,
                },
            }
        },
        lambda answer: len(get_good_book_questions(answer["questions"], page_text))
        >= MIN_BOOK_QUESTIONS,
        max_tokens=3_000,
    )
    return {
        "summary": about["summary"].strip(),
        "questions": get_good_book_questions(quiz["questions"], page_text),
    }


def make_book_quiz(data: bytes, grade: GradeLevel, language_code: str) -> dict[str, Any]:
    client = get_client()
    page_text = read_book_page(client, data, language_code)
    return write_book_quiz(client, grade, page_text, language_code)


# The body is the photo or PDF itself.
@app.post("/api/book-quiz")
async def book_quiz(
    request: Request, grade: GradeLevel = Query(...), language_code: str = Query(...)
) -> dict[str, Any]:
    if language_code not in LANGUAGE_INSTRUCTIONS:
        raise HTTPException(status_code=422, detail="Unsupported language.")
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > MAX_BOOK_BYTES:
            raise book_problem(413, "too-big")
    page = bytes(data)
    _, content_type = get_book_type(page)
    if content_type == "application/pdf":
        await run_in_threadpool(check_one_page, page)
    return await run_in_threadpool(make_book_quiz, page, grade, language_code)


# The built React app, made by "npm run build". Keep this route last: it
# answers every address that no route above has answered.
CLIENT_DIST = (Path(__file__).parent.parent / "client" / "dist").resolve()


@app.get("/{path:path}", include_in_schema=False)
def react_app(path: str) -> FileResponse:
    if path == "api" or path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found.")
    file = (CLIENT_DIST / path).resolve()
    # The second check stops addresses like "../server/.env".
    if path and file.is_relative_to(CLIENT_DIST) and file.is_file():
        # Vite puts a new code in the name when a file changes.
        is_named_by_vite = path.startswith("assets/")
        cache = "public, max-age=31536000, immutable" if is_named_by_vite else "no-cache"
        return FileResponse(file, headers={"Cache-Control": cache})
    index = CLIENT_DIST / "index.html"
    # A missing picture or script must be an error, not a page.
    if path.startswith("assets/") or not index.is_file():
        raise HTTPException(status_code=404, detail="Not found.")
    return FileResponse(index, headers={"Cache-Control": "no-cache"})
