import io
import json
from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier, Event
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, patch

from fastapi import HTTPException
from fastapi.testclient import TestClient
from httpx import Response
from pypdf import PdfWriter
from sarvamai.core.api_error import ApiError

import main
from limits import INDIA, LimitReached, UsageLimits


def setUpModule() -> None:
    # The other tests send many requests from one "visitor".
    main.usage = UsageLimits(10_000, 10_000, 10_000)


def fields(**changes: object) -> str:
    """What the AI sends back for a question."""
    answer = {
        "needs_teacher": False,
        "comment": "Lovely.",
        "question": "What next?",
        "sticker": "bird",
    }
    return json.dumps(answer | changes)


class TurnEndpointTests(TestCase):
    def setUp(self) -> None:
        self.client = TestClient(main.app)

    def post_recording(self, language_code: str = "mr-IN") -> Response:
        return self.client.post(
            f"/api/turn?language_code={language_code}",
            content=b"recording bytes",
            headers={
                "Content-Type": "audio/webm;codecs=opus",
                "X-Recording-Duration-Ms": "1000",
            },
        )

    @patch("main.get_client")
    def test_runs_three_calls_and_returns_reply_and_timings(
        self, get_client: Mock
    ) -> None:
        fake_client = Mock()
        fake_client.speech_to_text.transcribe.return_value = SimpleNamespace(
            transcript="test speech"
        )
        fake_client.chat.completions_v2.return_value = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="test reply"))]
        )
        fake_client.text_to_speech.convert.return_value = SimpleNamespace(
            audios=["dGVzdA=="]
        )
        get_client.return_value = fake_client

        response = self.post_recording()

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["transcript"], "test speech")
        self.assertEqual(body["reply"], "test reply")
        self.assertEqual(body["audio_base64"], "dGVzdA==")
        self.assertEqual(set(body["timings_ms"]), {"saaras", "chat", "bulbul"})
        self.assertFalse(body["retake"])
        self.assertEqual(
            fake_client.speech_to_text.transcribe.call_args.kwargs["model"],
            "saaras:v4",
        )
        self.assertEqual(
            fake_client.chat.completions_v2.call_args.kwargs["model"],
            "sarvam-105b-conversations",
        )
        self.assertEqual(
            fake_client.text_to_speech.convert.call_args.kwargs["speaker"],
            "ishita",
        )
        self.assertEqual(
            fake_client.text_to_speech.convert.call_args.kwargs["language_code"],
            "mr-IN",
        )

    @patch("main.get_client")
    def test_empty_transcript_requests_a_retake_without_chat_or_tts(
        self, get_client: Mock
    ) -> None:
        fake_client = Mock()
        fake_client.speech_to_text.transcribe.return_value = SimpleNamespace(
            transcript="  "
        )
        get_client.return_value = fake_client

        response = self.post_recording()

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["retake"])
        self.assertIsNone(response.json()["audio_base64"])
        fake_client.chat.completions_v2.assert_not_called()
        fake_client.text_to_speech.convert.assert_not_called()

    @patch("main.get_client")
    def test_hindi_uses_the_catalog_kids_voice(
        self, get_client: Mock
    ) -> None:
        fake_client = Mock()
        fake_client.speech_to_text.transcribe.return_value = SimpleNamespace(
            transcript="test speech"
        )
        fake_client.chat.completions_v2.return_value = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="test reply"))]
        )
        fake_client.text_to_speech.convert.return_value = SimpleNamespace(
            audios=["dGVzdA=="]
        )
        get_client.return_value = fake_client

        response = self.post_recording(language_code="hi-IN")

        self.assertEqual(response.status_code, 200)
        tts_call = fake_client.text_to_speech.convert.call_args.kwargs
        self.assertEqual(tts_call["model"], "bulbul:v4-flash")
        self.assertEqual(tts_call["speaker"], "ritu_hi_kids")

    def test_all_indian_language_options_have_server_configuration(self) -> None:
        expected_codes = {
            "hi-IN", "en-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN",
            "od-IN", "pa-IN", "ta-IN", "te-IN",
        }
        self.assertTrue(expected_codes.issubset(main.LANGUAGE_INSTRUCTIONS))
        for language_code in expected_codes:
            self.assertIn(language_code, main.TTS_VOICES)
            self.assertIn(language_code, main.SCRIPTS)
            self.assertIn(language_code, main.OR_WORDS)
            self.assertIn(language_code, main.EXTRA_CHANCE)
            self.assertIn(language_code, main.TEACHER_WILL_HELP)
        for language_code, sample in {
            "bn-IN": "গল্প",
            "ml-IN": "കഥ",
            "od-IN": "କାହାଣୀ",
            "te-IN": "కథ",
        }.items():
            self.assertTrue(main.is_in_script(sample, language_code))

    @patch("main.get_client")
    def test_rejects_audio_over_25_seconds_before_calling_sarvam(
        self, get_client: Mock
    ) -> None:
        response = self.client.post(
            "/api/turn?language_code=hi-IN",
            content=b"recording bytes",
            headers={
                "Content-Type": "audio/webm",
                "X-Recording-Duration-Ms": "25001",
            },
        )

        self.assertEqual(response.status_code, 400)
        get_client.assert_not_called()


class SpeakEndpointTests(TestCase):
    def setUp(self) -> None:
        self.client = TestClient(main.app)

    @patch("main.get_client")
    def test_speaks_the_exact_text_without_calling_chat(
        self, get_client: Mock
    ) -> None:
        fake_client = get_client.return_value
        fake_client.text_to_speech.convert.return_value = SimpleNamespace(
            audios=["dGVzdA=="]
        )

        response = self.client.post(
            "/api/speak", json={"text": "hello", "language_code": "hi-IN"}
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"audio_base64": "dGVzdA=="})
        self.assertEqual(
            fake_client.text_to_speech.convert.call_args.kwargs["text"], "hello"
        )
        fake_client.chat.completions_v2.assert_not_called()

    @patch("main.get_client")
    def test_speaks_odia_with_bulbul_v3(self, get_client: Mock) -> None:
        fake_client = get_client.return_value
        fake_client.text_to_speech.convert.return_value = SimpleNamespace(
            audios=["dGVzdA=="]
        )

        response = self.client.post(
            "/api/speak",
            json={"text": "ନମସ୍କାର", "language_code": "od-IN"},
        )

        self.assertEqual(response.status_code, 200)
        tts_call = fake_client.text_to_speech.convert.call_args.kwargs
        self.assertEqual(tts_call["model"], "bulbul:v3")
        self.assertEqual(tts_call["speaker"], "ishita")
        self.assertEqual(tts_call["language_code"], "od-IN")

    @patch("main.get_client")
    def test_rejects_bad_input_before_calling_sarvam(self, get_client: Mock) -> None:
        for body in (
            {"text": "", "language_code": "hi-IN"},
            {"text": "x" * 501, "language_code": "hi-IN"},
            {"text": "hello", "language_code": "xx-XX"},
        ):
            response = self.client.post("/api/speak", json=body)
            self.assertEqual(response.status_code, 422)
        get_client.assert_not_called()


def one_after_another(check: Callable, write: Callable) -> object:
    """The same rule without threads, so the order of requests is fixed."""
    needs_help, _ = check()
    return None if needs_help else write()


class SafetyCheckTests(TestCase):
    def test_both_run_at_the_same_time(self) -> None:
        # Each side waits for the other, so this fails if they take turns.
        meet = Barrier(2, timeout=5)

        def check() -> tuple[bool, float]:
            meet.wait()
            return False, 1.0

        def write() -> str:
            meet.wait()
            return "story"

        self.assertEqual(main.write_with_safety_check(check, write), "story")

    def test_alert_wins_without_waiting_for_the_story(self) -> None:
        release = Event()
        self.addCleanup(release.set)
        result = main.write_with_safety_check(
            lambda: (True, 1.0), lambda: release.wait(10) and "story"
        )
        self.assertIsNone(result)
        self.assertFalse(release.is_set())

    def test_no_story_if_the_check_fails(self) -> None:
        def broken() -> tuple[bool, float]:
            raise HTTPException(status_code=502)

        with self.assertRaises(HTTPException):
            main.write_with_safety_check(broken, lambda: "story")


@patch("main.USE_AI_STICKERS", True)
class StoryTurnTests(TestCase):
    def setUp(self) -> None:
        self.client = TestClient(main.app)
        patcher = patch("main.write_with_safety_check", one_after_another)
        patcher.start()
        self.addCleanup(patcher.stop)

    def post_turn(self, get_client: Mock, reply: str, **changes: object) -> Response:
        self.sarvam = get_client.return_value
        self.sarvam.speech_to_text.transcribe.return_value = SimpleNamespace(
            transcript="spoken words"
        )
        self.sarvam.chat.completions_v2.return_value = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content=reply))]
        )
        self.sarvam.text_to_speech.convert.return_value = SimpleNamespace(
            audios=["dGVzdA=="]
        )
        body = {
            "name": "Child A",
            "next_name": "Child B",
            "opening": "A bird sang.",
            "opening_question": "who heard it?",
            "grade": 3,
            "history": [{"name": "Child C", "text": "earlier words"}],
            "audio_base64": "dGVzdA==",
            "audio_type": "audio/webm;codecs=opus",
            "duration_ms": 1000,
            "round": 1,
            "next_round": 2,
            "is_last_turn": False,
        }
        return self.client.post("/api/turn?language_code=en-IN", json=body | changes)

    @patch("main.get_client")
    def test_sends_grade_and_history_but_no_names_to_chat(self, get_client: Mock) -> None:
        response = self.post_turn(get_client, fields())

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["reply"], "Child A, Lovely. Child B, what next?"
        )
        self.assertEqual(response.json()["ask"], "what next?")
        self.assertEqual(response.json()["sticker"], "bird")
        self.assertFalse(response.json()["teacher_alert"])
        # Calls: safety check, question, sticker.
        calls = self.sarvam.chat.completions_v2.call_args_list
        messages = calls[1].kwargs["messages"]
        for expected in (
            "Grade: 3",
            "round 1 of 2",
            "Is it the last turn: no",
            "Your question is for: round 2 of 2",
            "Chintu's opening: A bird sang. who heard it?",
            "- earlier words",
            "The current child just said: spoken words",
        ):
            self.assertIn(expected, messages[1]["content"])
        # The AI is never told any name. The code fills them in.
        for name in ("Child A", "Child B", "Child C"):
            self.assertNotIn(name, messages[1]["content"])

    @patch("main.get_client")
    def test_accepts_lkg_grade_on_story_turn(self, get_client: Mock) -> None:
        response = self.post_turn(get_client, fields(), grade="LKG")

        self.assertEqual(response.status_code, 200)
        messages = self.sarvam.chat.completions_v2.call_args_list[1].kwargs[
            "messages"
        ]
        self.assertIn("Grade: LKG", messages[1]["content"])

    @patch("main.get_client")
    def test_story_prompt_uses_the_selected_round_count(
        self, get_client: Mock
    ) -> None:
        response = self.post_turn(
            get_client,
            fields(),
            total_rounds=1,
            next_round=1,
        )

        self.assertEqual(response.status_code, 200)
        messages = self.sarvam.chat.completions_v2.call_args_list[1].kwargs[
            "messages"
        ]
        self.assertIn("This turn is in round 1 of 1", messages[1]["content"])
        self.assertIn("Your question is for: round 1 of 1", messages[1]["content"])

    @patch("main.get_client")
    def test_unknown_stickers_are_dropped(self, get_client: Mock) -> None:
        for sticker in ("dragon", "none", "", None, 7):
            response = self.post_turn(get_client, fields(sticker=sticker))
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["sticker"], "none")

    @patch("main.get_client")
    def test_sticker_question_sees_only_the_childs_words(
        self, get_client: Mock
    ) -> None:
        self.post_turn(get_client, fields())

        messages = self.sarvam.chat.completions_v2.call_args.kwargs["messages"]
        self.assertEqual(messages[1]["content"], "spoken words")

    @patch("main.get_client")
    def test_a_sticker_already_on_the_scene_is_not_sent_again(
        self, get_client: Mock
    ) -> None:
        response = self.post_turn(get_client, fields(), stickers=["bird"])

        self.assertEqual(response.json()["sticker"], "none")

    @patch("main.get_client")
    def test_unusable_replies_are_never_spoken(self, get_client: Mock) -> None:
        for reply in (
            "   ",
            "not json",
            '{"comment": "Half',
            fields(question="No question here."),
            fields(comment="Is this a question?"),
            fields(question="[NEXT], what next?"),
        ):
            get_client.reset_mock()
            response = self.post_turn(get_client, reply)
            self.assertEqual(response.status_code, 502, reply)
            self.sarvam.text_to_speech.convert.assert_not_called()

    @patch("main.get_client")
    def test_needs_teacher_field_also_alerts(self, get_client: Mock) -> None:
        response = self.post_turn(get_client, fields(needs_teacher=True))

        self.assertTrue(response.json()["teacher_alert"])
        self.assertEqual(response.json()["sticker"], "none")

    @patch("main.get_client")
    def test_teacher_alert_uses_our_words_not_the_ai_words(self, get_client: Mock) -> None:
        response = self.post_turn(get_client, "TEACHER_ALERT\nYou are safe now.")

        self.assertTrue(response.json()["teacher_alert"])
        self.assertEqual(
            self.sarvam.text_to_speech.convert.call_args.kwargs["text"],
            main.TEACHER_WILL_HELP["en-IN"],
        )

    @patch("main.get_client")
    def test_rejects_bad_turns_without_echoing_words(self, get_client: Mock) -> None:
        turn = {"name": "Child C", "text": "private words"}
        for changes in (
            {"grade": 9},
            {"history": [turn] * 13},
            {"round": 3},
            {"total_rounds": 1, "next_round": 2},
            {"opening": ""},
            {"next_name": None},
            {"next_round": None},
            {"duration_ms": 25_001},
            {"audio_base64": "not base64!"},
        ):
            response = self.post_turn(get_client, "unused", **changes)
            self.assertEqual(response.status_code, 422)
            self.assertNotIn("private words", response.text)
        get_client.assert_not_called()

    @patch("main.get_client")
    def test_extra_chance_is_always_offered_as_optional(
        self, get_client: Mock
    ) -> None:
        offer = main.EXTRA_CHANCE["en-IN"].format(name="Child B")
        response = self.post_turn(get_client, fields(), next_is_extra=True)
        self.assertEqual(response.json()["reply"], f"Child A, Lovely. {offer}")
        self.assertIsNone(response.json()["ask"])

    @patch("main.get_client")
    def test_safety_check_stops_the_story(
        self, get_client: Mock
    ) -> None:
        for last in (False, True):
            get_client.reset_mock()
            with (
                patch("main.needs_teacher", return_value=(True, 1.0)),
                patch("main.write_question", return_value=("A story.", "ask?", 1.0)),
                patch("main.write_ending", return_value=("A story.", 1.0)),
            ):
                response = self.post_turn(get_client, "unused", is_last_turn=last)
            body = response.json()
            self.assertTrue(body["teacher_alert"])
            self.assertIsNone(body["ask"])
            self.assertEqual(body["reply"], main.TEACHER_WILL_HELP["en-IN"])
            spoken = self.sarvam.text_to_speech.convert.call_args.kwargs["text"]
            self.assertEqual(spoken, main.TEACHER_WILL_HELP["en-IN"])

    @patch("main.get_client")
    def test_every_turn_has_a_safety_check_of_its_own(self, get_client: Mock) -> None:
        self.post_turn(get_client, fields())
        first = self.sarvam.chat.completions_v2.call_args_list[0].kwargs["messages"]
        self.assertIn(main.SAFETY_PROMPT, first[0]["content"])
        self.assertIn("spoken words", first[1]["content"])

    @patch("main.get_client")
    def test_last_turn_ends_the_story_without_naming_anyone(
        self, get_client: Mock
    ) -> None:
        ending = "The bell rang. Everyone danced happily."
        response = self.post_turn(
            get_client, ending, round=2, is_last_turn=True, next_name=None
        )

        self.assertEqual(response.json()["reply"], ending)
        message = self.sarvam.chat.completions_v2.call_args.kwargs["messages"][1]
        self.assertIn("earlier words", message["content"])
        self.assertIn("spoken words", message["content"])
        self.assertNotIn("Child", message["content"].replace("The children", ""))

    @patch("main.get_client")
    def test_last_turn_can_still_alert_the_teacher(self, get_client: Mock) -> None:
        response = self.post_turn(
            get_client, "TEACHER_ALERT", round=2, is_last_turn=True, next_name=None
        )

        self.assertTrue(response.json()["teacher_alert"])
        self.assertEqual(response.json()["reply"], main.TEACHER_WILL_HELP["en-IN"])

    @patch("main.get_client")
    def test_an_ending_that_asks_a_question_is_never_spoken(
        self, get_client: Mock
    ) -> None:
        response = self.post_turn(
            get_client,
            "They danced. What next?",
            round=2,
            is_last_turn=True,
            next_name=None,
        )

        self.assertEqual(response.status_code, 502)
        self.assertEqual(
            self.sarvam.chat.completions_v2.call_count, main.CHAT_ATTEMPTS + 1
        )
        self.sarvam.text_to_speech.convert.assert_not_called()


class EndingTests(TestCase):
    def setUp(self) -> None:
        self.client = TestClient(main.app)

    @patch("main.get_client")
    def test_ends_a_story_without_a_recording(self, get_client: Mock) -> None:
        sarvam = get_client.return_value
        sarvam.chat.completions_v2.return_value = SimpleNamespace(
            choices=[SimpleNamespace(message=SimpleNamespace(content="One. Two!"))]
        )
        sarvam.text_to_speech.convert.return_value = SimpleNamespace(audios=["YQ=="])

        response = self.client.post(
            "/api/ending?language_code=en-IN",
            json={
                "grade": 3,
                "opening": "A bird sang.",
                "history": [{"name": "Child A", "text": "an idea"}],
            },
        )

        self.assertEqual(
            response.json(), {"ending": "One. Two!", "audio_base64": "YQ=="}
        )
        sarvam.speech_to_text.transcribe.assert_not_called()

    @patch("main.get_client")
    def test_rejects_bad_stories_without_echoing_words(self, get_client: Mock) -> None:
        turn = {"name": "Child A", "text": "private words"}
        for body in (
            {"grade": 3, "opening": "One.", "history": []},
            {"grade": 3, "opening": "One.", "history": [turn] * 13},
            {"grade": 9, "opening": "One.", "history": [turn]},
            {"grade": 3, "history": [turn]},
        ):
            response = self.client.post("/api/ending?language_code=en-IN", json=body)
            self.assertEqual(response.status_code, 422)
            self.assertNotIn("private words", response.text)
        get_client.assert_not_called()


class NoStickerTests(TestCase):
    @patch("main.get_client")
    def test_stickers_are_off_and_cost_no_request(self, get_client: Mock) -> None:
        self.assertFalse(main.USE_AI_STICKERS)
        sticker = main.pick_sticker(get_client(), "a bird", ["bird"], "en-IN")
        self.assertEqual(sticker, "none")
        get_client.return_value.chat.completions_v2.assert_not_called()


class IdeasTests(TestCase):
    GOOD = {"text_1": "a bird", "emoji_1": "🐦", "text_2": "a ball", "emoji_2": "⚽"}

    def post_ideas(self, get_client: Mock, **changes: object) -> Response:
        self.sarvam = get_client.return_value
        self.sarvam.chat.completions_v2.return_value = SimpleNamespace(
            choices=[
                SimpleNamespace(
                    message=SimpleNamespace(content=json.dumps(self.GOOD | changes))
                )
            ]
        )
        return TestClient(main.app).post(
            "/api/ideas?language_code=en-IN",
            json={
                "grade": 2,
                "opening": "A cat sat.",
                "question": "what did it see?",
                "history": [{"name": "Child A", "text": "earlier words"}],
            },
        )

    @patch("main.get_client")
    def test_returns_two_ideas_and_sends_no_names(self, get_client: Mock) -> None:
        response = self.post_ideas(get_client)
        self.assertEqual(
            response.json(),
            {
                "ideas": [
                    {"text": "a bird", "emoji": "🐦"},
                    {"text": "a ball", "emoji": "⚽"},
                ],
                "choice": "A bird, or a ball?",
            },
        )
        sent = str(self.sarvam.chat.completions_v2.call_args.kwargs["messages"])
        self.assertIn("earlier words", sent)
        self.assertNotIn("Child A", sent)

    @patch("main.get_client")
    def test_each_idea_keeps_one_emoji_of_its_own(self, get_client: Mock) -> None:
        response = self.post_ideas(
            get_client, emoji_1="🐘🌳", text_1="to the park 🌳", emoji_2="💧🐘"
        )
        self.assertEqual(
            response.json()["ideas"],
            [
                {"text": "to the park", "emoji": "🌳"},
                {"text": "a ball", "emoji": "💧"},
            ],
        )

    @patch("main.get_client")
    def test_unusable_ideas_are_refused(self, get_client: Mock) -> None:
        for changes in (
            {"text_2": "A bird"},
            {"text_1": "पक्षी"},
            {"text_1": "Was it a bird?"},
            {"emoji_1": "bird"},
            {"emoji_1": "🔫"},
            {"emoji_1": "⚽"},
        ):
            self.assertEqual(
                self.post_ideas(get_client, **changes).status_code, 502, changes
            )

    @patch("main.get_client")
    def test_bad_request_does_not_echo_words(self, get_client: Mock) -> None:
        response = TestClient(main.app).post(
            "/api/ideas?language_code=en-IN",
            json={"history": [{"name": "Child A", "text": "private words"}]},
        )
        self.assertEqual(response.status_code, 422)
        self.assertNotIn("private words", response.text)
        get_client.assert_not_called()


class GoodEndingTests(TestCase):
    def test_wants_two_finished_sentences_and_no_question(self) -> None:
        for text in ("One. Two!", "एक हुआ। दो हुआ।", 'One. "Two!"'):
            self.assertTrue(main.is_good_ending(text), text)
        for text in ("One.", "One. Two", "One. Two?", "One. Two. Three.", ""):
            self.assertFalse(main.is_good_ending(text), text)


@patch("main.USE_AI_STICKERS", True)
class StartTests(TestCase):
    def setUp(self) -> None:
        self.client = TestClient(main.app)

    def post_start(self, get_client: Mock, *replies: str, **changes: object) -> Response:
        self.sarvam = get_client.return_value
        self.sarvam.chat.completions_v2.side_effect = [
            SimpleNamespace(
                choices=[SimpleNamespace(message=SimpleNamespace(content=reply))]
            )
            for reply in replies
        ]
        self.sarvam.text_to_speech.convert.return_value = SimpleNamespace(
            audios=["YQ=="]
        )
        body = {
            "language": "en-IN",
            "grade": 3,
            "topic": "space",
            "first_name": "Child A",
        }
        return self.client.post("/api/start", json=body | changes)

    def opening(self, **changes: str) -> str:
        answer = {
            "sentence": "A robot found a kite.",
            "question": "What did it do?",
            "sticker": "kite",
        }
        return json.dumps(answer | changes)

    @patch("main.get_client")
    def test_writes_and_speaks_a_new_opening(self, get_client: Mock) -> None:
        response = self.post_start(get_client, self.opening(), self.opening())

        self.assertEqual(
            response.json(),
            {
                "opening": "A robot found a kite.",
                "question": "Child A, what did it do?",
                "ask": "what did it do?",
                "ideas": [],
                "sticker": "kite",
                "audio_base64": "YQ==",
            },
        )
        self.assertEqual(
            self.sarvam.text_to_speech.convert.call_args.kwargs["text"],
            "A robot found a kite. Child A, what did it do?",
        )
        call = self.sarvam.chat.completions_v2.call_args_list[0].kwargs
        self.assertIn("Place: outer space", call["messages"][1]["content"])
        # The child's name is never sent to the AI.
        self.assertNotIn("Child A", str(call["messages"]))

    @patch("main.get_client")
    def test_accepts_lkg_and_ukg_grades(self, get_client: Mock) -> None:
        for grade in ("LKG", "UKG"):
            response = self.post_start(
                get_client,
                self.opening(),
                json.dumps(IdeasTests.GOOD),
                self.opening(),
                grade=grade,
            )
            self.assertEqual(response.status_code, 200)
            prompt = self.sarvam.chat.completions_v2.call_args_list[-3].kwargs[
                "messages"
            ][1]["content"]
            self.assertIn(f"Grade: {grade}", prompt)

    @patch("main.get_client")
    def test_small_children_hear_two_ideas_slowly(self, get_client: Mock) -> None:
        ideas = json.dumps(IdeasTests.GOOD)
        response = self.post_start(
            get_client, self.opening(), ideas, self.opening(), grade="LKG"
        )
        self.assertEqual(len(response.json()["ideas"]), 2)
        speech = self.sarvam.text_to_speech.convert.call_args.kwargs
        self.assertEqual(
            speech["text"],
            "A robot found a kite. Child A, what did it do? A bird, or a ball?",
        )
        self.assertEqual(speech["pace"], main.SMALL_PACE)
        prompt = self.sarvam.chat.completions_v2.call_args_list[0].kwargs["messages"]
        self.assertIn(main.SMALL_CHILDREN_PROMPT, prompt[0]["content"])

    @patch("main.get_client")
    def test_other_grades_are_unchanged(self, get_client: Mock) -> None:
        response = self.post_start(get_client, self.opening(), self.opening())
        self.assertEqual(response.json()["ideas"], [])
        self.assertEqual(
            self.sarvam.text_to_speech.convert.call_args.kwargs["pace"], 1.0
        )
        prompt = self.sarvam.chat.completions_v2.call_args_list[0].kwargs["messages"]
        self.assertNotIn(main.SMALL_CHILDREN_PROMPT, prompt[0]["content"])

    @patch("main.get_client")
    def test_tries_again_after_an_unusable_opening(self, get_client: Mock) -> None:
        for bad in ("  ", self.opening(sentence="One. Two."), self.opening(sentence="एक कहानी।")):
            response = self.post_start(
                get_client, bad, self.opening(), self.opening()
            )
            self.assertEqual(response.json()["opening"], "A robot found a kite.")

    @patch("main.get_client")
    def test_fails_instead_of_using_a_ready_made_story(self, get_client: Mock) -> None:
        response = self.post_start(get_client, "", " ", "{}")

        self.assertEqual(response.status_code, 502)
        self.sarvam.text_to_speech.convert.assert_not_called()

    @patch("main.get_client")
    def test_rejects_bad_input_before_calling_sarvam(self, get_client: Mock) -> None:
        for changes in (
            {"language": "xx-XX"},
            {"grade": 0},
            {"grade": 9},
            {"topic": "horror"},
            {"first_name": " "},
        ):
            self.assertEqual(
                self.post_start(get_client, **changes).status_code, 422, changes
            )
        get_client.assert_not_called()


PAGE = (
    "Bees live in a hive. A bee has six legs. Bees make honey from nectar. "
    "The queen bee lays all the eggs. Bees dance to show where flowers are."
)
JPG = b"\xff\xd8\xff rest of the photo"


def make_pdf(page_count: int) -> bytes:
    writer = PdfWriter()
    for _ in range(page_count):
        writer.add_blank_page(width=200, height=200)
    data = io.BytesIO()
    writer.write(data)
    return data.getvalue()


def book_question(question: str, answer: str, evidence: str, *others: str) -> dict:
    return {
        "question": question,
        "answer": answer,
        "evidence": evidence,
        "others": list(others) or ["wrong one", "wrong two", "wrong three"],
    }


GOOD_QUESTIONS = [
    book_question("Where do bees live?", "hive", "Bees live in a hive."),
    book_question("How many legs?", "six", "A bee has six legs."),
    book_question("What do bees make?", "honey", "Bees make honey from nectar."),
]


class BookQuizTests(TestCase):
    def post_page(
        self,
        get_client: Mock,
        data: bytes = JPG,
        page: str = PAGE,
        status: str = "completed",
        questions: list | None = None,
        suitable: bool = True,
        **query: object,
    ) -> Response:
        self.sarvam = get_client.return_value
        self.sarvam.doc_ai.parse.return_value = SimpleNamespace(job_id="job-1")
        self.sarvam.doc_ai.get_status.return_value = SimpleNamespace(status=status)
        blocks = [
            SimpleNamespace(text="Page 7", layout_tag="footer", reading_order=3),
            SimpleNamespace(text=page[40:], layout_tag="paragraph", reading_order=2),
            SimpleNamespace(text=page[:40], layout_tag="paragraph", reading_order=1),
        ]
        self.sarvam.doc_ai.get_results.return_value = SimpleNamespace(
            documents=[SimpleNamespace(pages=[SimpleNamespace(blocks=blocks)])]
        )
        summary = {"is_suitable": suitable, "summary": "Bees live together. They work."}
        quiz = {"questions": GOOD_QUESTIONS if questions is None else questions}
        self.sarvam.chat.completions_v2.side_effect = [
            SimpleNamespace(
                choices=[
                    SimpleNamespace(message=SimpleNamespace(content=json.dumps(reply)))
                ]
            )
            for reply in (summary, *[quiz] * main.CHAT_ATTEMPTS)
        ]
        params = {"grade": 3, "language_code": "en-IN"} | query
        return TestClient(main.app).post("/api/book-quiz", params=params, content=data)

    @patch("main.get_client")
    def test_reads_a_page_and_returns_a_checked_quiz(self, get_client: Mock) -> None:
        for data, name, kind in (
            (JPG, "page.jpg", "image/jpeg"),
            (make_pdf(1), "page.pdf", "application/pdf"),
        ):
            get_client.reset_mock()
            response = self.post_page(get_client, data)
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(
                response.json(),
                {
                    "summary": "Bees live together. They work.",
                    "questions": GOOD_QUESTIONS,
                },
            )
            sent = self.sarvam.doc_ai.parse.call_args.kwargs
            self.assertEqual(sent["file"], [(name, data, kind)])
            self.assertEqual(sent["language"], "en-IN")
            message = self.sarvam.chat.completions_v2.call_args.kwargs["messages"][1]
            self.assertIn("Bees live in a hive.", message["content"])
            self.assertNotIn("Page 7", message["content"])

    @patch("main.get_client")
    def test_accepts_lkg(self, get_client: Mock) -> None:
        self.assertEqual(self.post_page(get_client, grade="LKG").status_code, 200)

    @patch("main.get_client")
    def test_bad_files_never_reach_sarvam(self, get_client: Mock) -> None:
        for data, status, code in (
            (b"", 415, "wrong-type"),
            (b"GIF89a", 415, "wrong-type"),
            (JPG + b"x" * main.MAX_BOOK_BYTES, 413, "too-big"),
            (make_pdf(2), 422, "too-many-pages"),
            (b"%PDF-1.4 broken", 422, "unreadable"),
        ):
            response = self.post_page(get_client, data)
            self.assertEqual(response.status_code, status, code)
            self.assertEqual(response.json()["detail"], code)
        self.assertEqual(self.post_page(get_client, grade=9).status_code, 422)
        self.assertEqual(
            self.post_page(get_client, language_code="xx-XX").status_code, 422
        )
        get_client.assert_not_called()

    @patch("main.get_client")
    def test_unreadable_pages_do_not_reach_the_chat(self, get_client: Mock) -> None:
        for changes in ({"page": "Hi."}, {"status": "failed"}, {"status": "rejected"}):
            response = self.post_page(get_client, **changes)
            self.assertEqual(response.json()["detail"], "unreadable", changes)
            self.sarvam.chat.completions_v2.assert_not_called()

    @patch("main.sleep")
    @patch("main.get_client")
    def test_waits_for_the_page(self, get_client: Mock, sleep: Mock) -> None:
        sleep.side_effect = lambda _: setattr(
            get_client.return_value.doc_ai.get_status.return_value,
            "status",
            "completed",
        )
        self.assertEqual(self.post_page(get_client, status="running").status_code, 200)
        sleep.assert_called_once_with(main.BOOK_POLL_SECONDS)

    @patch("main.BOOK_READ_SECONDS", 0)
    @patch("main.get_client")
    def test_gives_up_on_a_slow_page(self, get_client: Mock) -> None:
        response = self.post_page(get_client, status="running")
        self.assertEqual(response.status_code, 504)
        self.assertEqual(response.json()["detail"], "too-slow")

    @patch("main.get_client")
    def test_refuses_a_page_not_fit_for_children(self, get_client: Mock) -> None:
        response = self.post_page(get_client, suitable=False)
        self.assertEqual(response.json()["detail"], "not-suitable")

    @patch("main.get_client")
    def test_drops_questions_the_page_does_not_support(self, get_client: Mock) -> None:
        legs = "A bee has six legs."
        bad = [
            book_question("How many wings?", "four", "A bee has four wings."),
            book_question("How many legs has it?", "eight", legs),
            book_question("What has legs?", "bee", legs, "six", "ant", "fly"),
            book_question("How many legs now?", "six", legs, "two", "two", "nine"),
            book_question("Has it six legs?", "six", legs),
            book_question("How many legs?", "six", legs),
        ]
        response = self.post_page(get_client, questions=GOOD_QUESTIONS + bad)
        self.assertEqual(response.json()["questions"], GOOD_QUESTIONS)

    @patch("main.get_client")
    def test_too_few_good_questions_is_an_error_without_page_words(
        self, get_client: Mock
    ) -> None:
        response = self.post_page(get_client, questions=GOOD_QUESTIONS[:2])
        self.assertEqual(response.status_code, 502)
        self.assertNotIn("hive", response.text)
        self.assertEqual(
            self.sarvam.chat.completions_v2.call_count, main.CHAT_ATTEMPTS + 1
        )

    def test_reads_tables_and_hindi(self) -> None:
        self.assertEqual(
            main.clean_book_text("<table><tr><td>a &amp; b</td></tr></table> ## c"),
            "a & b c",
        )
        page = "मधुमक्खी के छह पैर होते हैं। वह शहद बनाती है।"
        good = book_question(
            "मधुमक्खी के कितने पैर होते हैं?", "छह", "मधुमक्खी के छह पैर होते हैं।", "दो", "चार", "आठ"
        )
        self.assertTrue(main.is_good_book_question(good, page))


class UsageLimitTests(TestCase):
    def setUp(self) -> None:
        self.time = datetime(2026, 12, 28, 23, 0, tzinfo=INDIA)

    def make(self, day: int = 100, minute: int = 100, hour: int = 100) -> UsageLimits:
        return UsageLimits(day, minute, hour, now=lambda: self.time)

    def test_daily_limit_is_shared_and_starts_again_at_midnight(self) -> None:
        limits = self.make(day=2)
        limits.count_sarvam_call()
        limits.count_sarvam_call()
        with self.assertRaises(LimitReached) as caught:
            limits.count_sarvam_call()
        self.assertEqual(caught.exception.code, "daily-limit")
        with self.assertRaises(LimitReached):
            limits.count_visit("anyone")
        self.time += timedelta(hours=1)
        limits.count_visit("anyone")
        limits.count_sarvam_call()

    def test_visitor_limits_do_not_block_others(self) -> None:
        limits = self.make(minute=2, hour=3)
        limits.count_visit("a")
        limits.count_visit("a")
        with self.assertRaises(LimitReached) as caught:
            limits.count_visit("a")
        self.assertEqual(caught.exception.code, "slow-down")
        limits.count_visit("b")
        self.time += timedelta(minutes=2)
        limits.count_visit("a")
        self.time += timedelta(minutes=2)
        with self.assertRaises(LimitReached):
            limits.count_visit("a")
        self.time += timedelta(hours=1)
        limits.count_visit("c")
        self.assertEqual(set(limits.visits), {"c"})

    @patch("main.get_client")
    def test_no_request_reaches_sarvam_after_the_daily_limit(
        self, get_client: Mock
    ) -> None:
        convert = get_client.return_value.text_to_speech.convert
        convert.return_value = SimpleNamespace(audios=["dGVzdA=="])
        app = TestClient(main.app)
        body = {"text": "Hello", "language_code": "en-IN"}
        with patch("main.usage", self.make(day=1)):
            self.assertEqual(app.post("/api/speak", json=body).status_code, 200)
            refused = app.post("/api/speak", json=body)
            self.assertEqual(app.get("/api/health").status_code, 200)
        self.assertEqual(refused.status_code, 429)
        self.assertEqual(refused.json(), {"detail": "daily-limit"})
        self.assertEqual(convert.call_count, 1)

    @patch("main.get_client")
    def test_limit_also_stops_in_the_middle_of_a_request(
        self, get_client: Mock
    ) -> None:
        fake = get_client.return_value
        fake.speech_to_text.transcribe.return_value = SimpleNamespace(transcript="hi")
        with patch("main.usage", self.make(day=1)):
            response = TestClient(main.app).post(
                "/api/turn?language_code=en-IN",
                content=b"audio",
                headers={
                    "Content-Type": "audio/webm",
                    "X-Recording-Duration-Ms": "1000",
                },
            )
        self.assertEqual(response.status_code, 429)
        fake.chat.completions_v2.assert_not_called()

    @patch("main.get_client")
    def test_says_so_when_sarvam_credits_are_finished(self, get_client: Mock) -> None:
        convert = get_client.return_value.text_to_speech.convert
        body = {"text": "Hello", "language_code": "en-IN"}
        for status, expected in (
            (402, (429, "daily-limit")),
            (429, (429, "slow-down")),
            (500, (502, "Bulbul request failed (HTTP 500).")),
        ):
            convert.side_effect = ApiError(status_code=status, body="private")
            response = TestClient(main.app).post("/api/speak", json=body)
            self.assertEqual(
                (response.status_code, response.json()["detail"]), expected
            )

    def test_refuses_a_huge_or_unmeasured_body(self) -> None:
        app = TestClient(main.app)
        with patch("main.MAX_BODY_BYTES", 10):
            self.assertEqual(app.post("/api/speak", content=b"x" * 11).status_code, 413)
        self.assertEqual(
            app.post("/api/speak", content=iter([b"x"])).status_code, 411
        )


class ReactAppTests(TestCase):
    def setUp(self) -> None:
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        root = Path(folder.name).resolve()
        dist = root / "dist"
        (dist / "assets").mkdir(parents=True)
        (dist / "index.html").write_text("the app")
        (dist / "assets" / "a.js").write_text("code")
        (root / "secret.txt").write_text("secret")
        patcher = patch("main.CLIENT_DIST", dist)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.app = TestClient(main.app)

    def test_serves_files_and_falls_back_to_the_app(self) -> None:
        self.assertEqual(self.app.get("/").text, "the app")
        self.assertEqual(self.app.get("/any/address").text, "the app")
        script = self.app.get("/assets/a.js")
        self.assertEqual(script.text, "code")
        self.assertIn("immutable", script.headers["cache-control"])

    def test_missing_files_and_api_addresses_are_not_the_app(self) -> None:
        self.assertEqual(self.app.get("/assets/old.js").status_code, 404)
        self.assertEqual(self.app.get("/api/nothing").status_code, 404)
        self.assertEqual(self.app.get("/api/health").json(), {"status": "ok"})

    def test_never_serves_files_outside_the_app(self) -> None:
        for path in ("/%2e%2e/secret.txt", "/..%2fsecret.txt", "/..%5csecret.txt"):
            self.assertNotIn("secret", self.app.get(path).text)
