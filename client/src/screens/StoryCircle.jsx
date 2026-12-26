import { useEffect, useRef, useState } from "react";
import { fetchEnding, fetchSpeech, fetchStart, sendTurn } from "../api.js";
import ActionButton from "../components/ActionButton.jsx";
import DiscussionCircle from "../components/DiscussionCircle.jsx";
import MicButton from "../components/MicButton.jsx";
import StatusPill from "../components/StatusPill.jsx";
import StoryScene from "../components/StoryScene.jsx";
import TeacherControls from "../components/TeacherControls.jsx";
import TopicPicker from "../components/TopicPicker.jsx";
import { TOPICS } from "../data/topics.js";
import { useAudioPlayer } from "../hooks/useAudioPlayer.js";
import { useRecorder } from "../hooks/useRecorder.js";
import { getLine } from "../i18n/index.js";
import { saveStory } from "../state/history.js";
import { ROUNDS, addPassed, getTurn, removePassed } from "../state/circle.js";
import Celebration from "./Celebration.jsx";
import Report from "./Report.jsx";

const HISTORY_LENGTH = 6;
// Shorter than this is an accidental tap, not a turn.
const MIN_RECORDING_MS = 500;
const QUIET_TIME_MS = 10_000;
// Phases where nothing is in progress, so the mic and Next may be used.
const WAITING_PHASES = [
  "ready",
  "quiet",
  "retake",
  "teacher-quiet",
  "teacher-alert",
  "mic-error",
  "turn-error",
  "error",
];
// Short waits that cannot be paused. Next and Finish still work.
const BUSY_PHASES = [
  "starting",
  "loading",
  "requesting",
  "thinking",
  "ending",
];
// Chintu looks thoughtful while he works something out.
const THINKING_PHASES = ["starting", "loading", "thinking", "ending"];
// The name on the teacher's own turn, in the story and the storybook.
const TEACHER = "Teacher";
const STATUS_TONES = {
  recording: "recording",
  retake: "gentle",
  "teacher-alert": "gentle",
  "mic-error": "gentle",
  "turn-error": "gentle",
  "start-error": "gentle",
  error: "gentle",
};

function getStatusText(phase, name, isExtra, language) {
  switch (phase) {
    case "starting":
      return getLine(language, "statusStarting", {});
    case "start-error":
      return getLine(language, "statusStartError", {});
    case "loading":
      return getLine(language, "statusLoading", {});
    case "speaking":
      return getLine(language, "statusSpeaking", {});
    case "quiet":
      return getLine(language, "statusQuiet", { name });
    case "paused":
      return getLine(language, "statusPaused", {});
    case "ready":
    case "requesting":
      return getLine(language, "statusMicReady", {});
    case "recording":
      if (isExtra) return getLine(language, "statusExtra", { name });
      if (name === TEACHER) return getLine(language, "statusTeacherRecording", {});
      return getLine(language, "statusRecording", { name });
    case "ending":
      return getLine(language, "statusEnding", {});
    case "ending-waiting":
      return getLine(language, "statusEndingWaiting", {});
    case "thinking":
      return getLine(language, "statusThinking", {});
    case "retake":
      return getLine(language, "statusRetake", {});
    case "teacher-quiet":
      return getLine(language, "statusTeacherQuiet", {});
    case "teacher-alert":
      return getLine(language, "statusTeacherAlert", { name });
    case "turn-error":
      return getLine(language, "statusTurnError", {});
    case "mic-error":
      return getLine(language, "statusMicError", {});
    case "error":
      return getLine(language, "statusError", {});
    default:
      return getLine(language, "statusDefault", {});
  }
}

function getChintuMood(phase) {
  if (phase === "speaking") return "speaking";
  if (THINKING_PHASES.includes(phase)) return "thinking";
  return "listening";
}

export default function StoryCircle({
  teamName,
  names,
  grade,
  language,
  onChangeTeam,
  onHome,
}) {
  // How many turns are used, and who passed (by their place in names).
  // Whose turn it is, and the round, are always worked out from these two.
  const [step, setStep] = useState(0);
  const [passed, setPassed] = useState([]);
  // True when the last child stayed silent, so the teacher takes one turn.
  const [isTeacherTurn, setIsTeacherTurn] = useState(false);
  // One value, so the screen can only ever be in one phase at a time:
  // "idle" | "starting" | "start-error" | "loading" | "speaking" | "ready" | "error"
  // | "requesting" | "recording" | "thinking" | "retake" | "mic-error"
  // | "turn-error" | "teacher-alert" | "quiet" | "teacher-quiet"
  // | "paused" | "ending" | "ending-waiting" | "finished" | "report"
  const [phase, setPhase] = useState("idle");
  const [topic, setTopic] = useState(TOPICS[0].id);
  // How this story began: { sentence, question, topic }. null before that.
  const [opening, setOpening] = useState(null);
  // Sticker ids on the scene, oldest first.
  const [stickers, setStickers] = useState([]);
  // What Chintu last said, and every real turn so far: { name, text }.
  // Both live in memory, so a page refresh clears them. Only the words of a
  // finished story are saved, in the history on Home.
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState([]);
  // Chintu's happy ending. Empty if the teacher finished early.
  const [ending, setEnding] = useState("");
  // False if the browser would not save the story.
  const [isInHistory, setIsInHistory] = useState(false);
  // Kept here, not in Report, so it survives going back to the storybook.
  const [teacherNote, setTeacherNote] = useState("");
  const player = useAudioPlayer();
  const recorder = useRecorder();
  // The action happening now, so a teacher button can cancel it.
  const actionRef = useRef(null);
  // Chintu's last voice clip, for Repeat: { audioBase64, phaseAfter }.
  const lastSpokenRef = useRef(null);
  // Where Continue (or going back after Finish) should return to.
  const returnPhaseRef = useRef("ready");
  // When this story began. It is also the story's id in the history.
  const storyIdRef = useRef(null);
  // Chintu gently asks again only once per turn, for silence or unclear words.
  const askedAgainRef = useRef(false);

  // Both are null once there is nobody left to speak.
  const currentTurn = getTurn(step, names.length, passed);
  const nextTurn = getTurn(step + 1, names.length, passed);
  const isOver = currentTurn === null && !isTeacherTurn;
  const currentName = isTeacherTurn
    ? TEACHER
    : names[currentTurn?.childIndex];
  const isWaiting = !isOver && WAITING_PHASES.includes(phase);
  const lastTurn = turns.at(-1);
  const isPaused = phase === "paused";
  const isFinished = phase === "finished";
  // No story yet: choose a topic and press Start (or try again).
  const isSetup = phase === "idle" || phase === "start-error";
  const isRunning = !isSetup && !isFinished;
  const isBusy = BUSY_PHASES.includes(phase);
  // A new story is only possible until the first child has had a turn.
  const isBeforeFirstTurn = step === 0 && phase !== "teacher-alert";
  const isListening = phase === "recording";
  const canChangeStory =
    isSetup || isWaiting || isListening || phase === "speaking";

  let roundLabel = `${getLine(language, "roundLabel", {})} ${currentTurn?.round} ${getLine(language, "ofLabel", {})} ${ROUNDS}`;
  if (currentTurn?.isExtra) {
    roundLabel += ` · ${getLine(language, "extraChance", {})}`;
  }
  if (isTeacherTurn) roundLabel = getLine(language, "teacherTurn", {});
  if (isOver) roundLabel = getLine(language, "storyEnd", {});

  // If the screen goes away, cancel whatever is still happening.
  useEffect(() => {
    return () => actionRef.current?.abort();
  }, []);

  // Every finished story goes into the history on Home, without names.
  // Finishing the same story again only updates its saved copy.
  useEffect(() => {
    if (phase !== "finished" || turns.length === 0) return;
    const isSaved = saveStory({
      id: storyIdRef.current,
      teamName,
      language,
      topic: opening.topic,
      opening: opening.sentence,
      ideas: turns.map(({ text }) => text),
      ending,
      stickers,
    });
    setIsInHistory(isSaved);
  }, [phase]);

  // Hands-free: whenever a turn is ready, the mic opens by itself.
  // An effect runs after the render, so recordTurn sees the new child's name.
  useEffect(() => {
    if (phase === "ready") recordTurn();
  }, [phase]);

  // Sochne do: after 10 quiet seconds, it is the child's turn again.
  // If the phase changes sooner (mic, Pass, Next), the cleanup cancels the timer.
  useEffect(() => {
    if (phase !== "quiet") return;
    const timer = setTimeout(() => setPhase("ready"), QUIET_TIME_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  // Every new action cancels the one before it. The old action sees
  // signal.aborted and stops, so a late answer cannot change the screen.
  function startAction() {
    actionRef.current?.abort();
    player.stop();
    recorder.cancel();
    actionRef.current = new AbortController();
    return actionRef.current.signal;
  }

  // Plays Chintu's voice, then moves to the phase that should follow.
  async function speak(audioBase64, phaseAfter, signal) {
    lastSpokenRef.current = { audioBase64, phaseAfter };
    setPhase("speaking");
    try {
      await player.play(`data:audio/wav;base64,${audioBase64}`);
      if (signal.aborted) return;
      setPhase(phaseAfter);
    } catch (error) {
      if (signal.aborted) return;
      console.error("Playing Chintu's voice failed:", error);
      setPhase(phaseAfter === "teacher-alert" ? phaseAfter : "error");
    }
  }

  async function ask(text) {
    const signal = startAction();
    lastSpokenRef.current = null;
    askedAgainRef.current = false;
    setQuestion(text);
    setPhase("loading");
    try {
      const audioBase64 = await fetchSpeech(text, language, signal);
      if (signal.aborted) return;
      await speak(audioBase64, "ready", signal);
    } catch (error) {
      if (signal.aborted) return;
      console.error("Getting Chintu's voice failed:", error);
      setPhase("error");
    }
  }

  // One kind line that is not a new question. Then Chintu listens again,
  // even if his voice fails, so the child never loses the turn.
  async function sayAside(key, signal) {
    askedAgainRef.current = true;
    setPhase("loading");
    try {
      const text = getLine(language, key, { name: currentName });
      const audioBase64 = await fetchSpeech(text, language, signal);
      if (signal.aborted) return;
      setPhase("speaking");
      await player.play(`data:audio/wav;base64,${audioBase64}`);
    } catch (error) {
      if (!signal.aborted) console.error("Asking again failed:", error);
    }
    if (!signal.aborted) setPhase("ready");
  }

  // Chintu's fixed question for a turn. The AI asks after a spoken turn.
  function getQuestion(turn) {
    let kind = turn.round === 1 ? "develop" : "solve";
    if (turn.isExtra) kind = "extra";
    return getLine(language, kind, { name: names[turn.childIndex] });
  }

  // The AI writes every opening. If that fails there is no ready-made story,
  // only the chance to try again.
  async function startStory() {
    const signal = startAction();
    lastSpokenRef.current = null;
    askedAgainRef.current = false;
    storyIdRef.current = Date.now();
    setOpening(null);
    setStickers([]);
    setQuestion("");
    setPhase("starting");
    try {
      const result = await fetchStart({
        language,
        grade,
        topic,
        firstName: currentName,
        signal,
      });
      if (signal.aborted) return;
      setOpening({ sentence: result.opening, question: result.question, topic });
      setQuestion(`${result.opening} ${result.question}`);
      addSticker(result.sticker);
      await speak(result.audio_base64, "ready", signal);
    } catch (error) {
      if (signal.aborted) return;
      console.error("Starting a story failed:", error);
      setPhase("start-error");
    }
  }

  // The server has checked the id. Each sticker is added only once.
  function addSticker(id) {
    if (id === "none") return;
    setStickers((now) => (now.includes(id) ? now : [...now, id]));
  }

  // Uses up this turn without words: "pass", "next" (the teacher's button)
  // or "silent" (the child did not speak).
  function skipTurn(reason) {
    if (isTeacherTurn) {
      setIsTeacherTurn(false);
      endStory();
      return;
    }
    const nowPassed =
      phase === "teacher-alert"
        ? removePassed(passed, currentTurn)
        : addPassed(passed, currentTurn);
    const upcoming = getTurn(step + 1, names.length, nowPassed);
    setPassed(nowPassed);
    setStep(step + 1);

    const kindWords =
      reason === "next"
        ? ""
        : `${getLine(language, "passed", { name: currentName })} `;
    if (!upcoming) {
      if (reason === "silent") {
        setIsTeacherTurn(true);
        ask(kindWords + getLine(language, "teacher", {}));
        return;
      }
      endStory();
      return;
    }
    ask(kindWords + getQuestion(upcoming));
  }

  // The last turn had no recording, so ask for the ending on its own.
  async function endStory() {
    const signal = startAction();
    lastSpokenRef.current = null;
    if (turns.length === 0) {
      // Nobody added an idea, so there is no story to end.
      setPhase("finished");
      return;
    }
    setPhase("ending");
    try {
      const result = await fetchEnding({
        language,
        grade,
        opening,
        history: turns,
        signal,
      });
      if (signal.aborted) return;
      setQuestion(result.ending);
      setEnding(result.ending);
      await speak(result.audio_base64, "finished", signal);
    } catch (error) {
      if (signal.aborted) return;
      console.error("Getting the ending failed:", error);
      setPhase("ending-waiting");
    }
  }

  // Nobody spoke. Ask kindly once, then move on to the next child.
  // The extra chance is optional, so there silence simply means no.
  function handleSilence(signal) {
    if (isTeacherTurn) setPhase("teacher-quiet");
    else if (askedAgainRef.current || currentTurn.isExtra) skipTurn("silent");
    else sayAside("noHurry", signal);
  }

  // Someone spoke, but it was not clear. Ask once, then wait for a tap, so
  // a noisy room cannot make Chintu ask forever.
  function handleUnclear(signal) {
    if (askedAgainRef.current) setPhase("retake");
    else sayAside("again", signal);
  }

  // Sochne do: stop listening and give the child quiet time.
  function giveQuietTime() {
    startAction();
    askedAgainRef.current = false;
    setPhase("quiet");
  }

  async function recordTurn() {
    const signal = startAction();
    let recording;
    setPhase("requesting");
    try {
      await recorder.start(signal);
      setPhase("recording");
      recording = await recorder.waitForStop();
    } catch (error) {
      if (signal.aborted) return;
      console.error("Recording failed:", error);
      setPhase("mic-error");
      return;
    }

    if (recording.endedBy === "no-voice") {
      // Silence is never sent anywhere.
      handleSilence(signal);
      return;
    }
    if (!recording.blob.size || recording.durationMs < MIN_RECORDING_MS) {
      handleUnclear(signal);
      return;
    }

    setPhase("thinking");
    let result;
    try {
      result = await sendTurn({
        recording,
        language,
        opening,
        stickers,
        name: currentName,
        grade,
        // The ending needs every idea. A question only needs the latest ones.
        history: nextTurn ? turns.slice(-HISTORY_LENGTH) : turns,
        round: currentTurn?.round ?? ROUNDS,
        nextTurn: nextTurn && {
          name: names[nextTurn.childIndex],
          round: nextTurn.round,
          isExtra: nextTurn.isExtra,
        },
        signal,
      });
    } catch (error) {
      if (signal.aborted) return;
      console.error("Sending the turn failed:", error);
      setPhase("turn-error");
      return;
    }

    if (signal.aborted) return;

    if (result.retake) {
      handleUnclear(signal);
      return;
    }

    askedAgainRef.current = false;
    setQuestion(result.reply);
    if (result.teacher_alert) {
      // Private words: not kept in turns, and the circle stays on this child.
      await speak(result.audio_base64, "teacher-alert", signal);
      return;
    }

    setTurns((earlier) => [
      ...earlier,
      { name: currentName, text: result.transcript },
    ]);
    addSticker(result.sticker);
    setStep(step + 1);
    setIsTeacherTurn(false);
    if (!nextTurn) setEnding(result.reply);
    await speak(result.audio_base64, nextTurn ? "ready" : "finished", signal);
  }

  // The calm phase to come back to after a pause or a finish.
  function getRestingPhase() {
    if (!opening) return "idle";
    if (isOver && !ending) return "ending-waiting";
    if (isWaiting) return phase;
    if (isPaused && returnPhaseRef.current !== "speaking") {
      return returnPhaseRef.current;
    }
    return lastSpokenRef.current?.phaseAfter ?? "ready";
  }

  function pauseCircle() {
    if (phase === "speaking") {
      // Not cancelled, only held, so Chintu can carry on mid-sentence.
      player.pause();
      returnPhaseRef.current = "speaking";
    } else {
      // A half-finished recording is thrown away. The child says it again.
      returnPhaseRef.current = getRestingPhase();
      startAction();
    }
    setPhase("paused");
  }

  function continueCircle() {
    setPhase(returnPhaseRef.current);
    if (returnPhaseRef.current === "speaking") {
      player.resume()?.catch(() => setPhase("error"));
    }
  }

  function repeatQuestion() {
    if (isOver && !ending) {
      endStory();
      return;
    }
    const lastSpoken = lastSpokenRef.current;
    if (lastSpoken) {
      const signal = startAction();
      speak(lastSpoken.audioBase64, lastSpoken.phaseAfter, signal);
    } else {
      ask(question);
    }
  }

  function finishCircle() {
    returnPhaseRef.current = getRestingPhase();
    startAction();
    setPhase("finished");
  }

  // Going home ends this circle and clears the note, so check first.
  function goHome() {
    const hasWork = turns.length > 0 || teacherNote.trim() !== "";
    const question = isInHistory
      ? "Go to Home? The story stays in Purani kahaniyan. The teacher note will be cleared."
      : "Go to Home? This story and the teacher note will be cleared.";
    if (!hasWork || window.confirm(question)) onHome();
  }

  // StoryCircle is still on the page here, so its state and refs survive
  // and "go back" returns to exactly the same story.
  if (isFinished) {
    return (
      <Celebration
        teamName={teamName}
        names={names}
        opening={opening?.sentence}
        turns={turns}
        ending={ending}
        onBack={() => setPhase(returnPhaseRef.current)}
        onOpenReport={() => setPhase("report")}
        onHome={goHome}
      />
    );
  }

  if (phase === "report") {
    return (
      <Report
        teamName={teamName}
        names={names}
        grade={grade}
        turns={turns}
        note={teacherNote}
        onNoteChange={setTeacherNote}
        onBack={() => setPhase("finished")}
        onDone={goHome}
      />
    );
  }

  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <header className="border-b border-snow-line bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-2">
          <div>
            <h1 className="text-xl font-semibold">Samvaad Gurukul</h1>
            <p className="text-xs font-semibold text-on-surface-variant">
              {getLine(language, "storyCircle", {})}
              {teamName && ` · ${teamName}`}
            </p>
          </div>
          <TeacherControls
            language={language}
            isPaused={isPaused}
            canPause={isRunning && !isBusy}
            canRepeat={isRunning && !isBusy}
            canGoNext={isRunning && !isOver && opening !== null}
            canFinish={isRunning}
            onPause={pauseCircle}
            onContinue={continueCircle}
            onRepeat={repeatQuestion}
            onNext={() => skipTurn("next")}
            onFinish={finishCircle}
          />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 grid-rows-[auto_1fr] gap-5 px-8 py-5 lg:grid-cols-12 lg:grid-rows-1">
        <section className="flex flex-col gap-4 lg:col-span-3">
          <div className="winter-card flex flex-col gap-4 rounded-2xl border border-snow-line bg-white/90 p-4 shadow-sm">
            {/* Keep the story's own scene, even if another topic is picked. */}
            <StoryScene topic={opening?.topic ?? topic} stickers={stickers} isSmall />
            {isBeforeFirstTurn && (
              <>
                <TopicPicker
                  topic={topic}
                  disabled={!canChangeStory}
                  onChange={setTopic}
                  language={language}
                />
                {opening && (
                  <div className="self-start">
                    <ActionButton
                      disabled={!canChangeStory}
                      onClick={startStory}
                    >
                      {getLine(language, "newStory", {})}
                    </ActionButton>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <section className="winter-card flex flex-col gap-4 rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm lg:col-span-9">
          <DiscussionCircle
            names={names}
            currentIndex={currentTurn?.childIndex}
            nextIndex={nextTurn?.childIndex}
            chintuMood={getChintuMood(phase)}
            isListening={isListening}
            question={question}
            lastTurn={lastTurn && { ...lastTurn, id: turns.length }}
            label={roundLabel}
            language={language}
          />
          <StatusPill
            text={getStatusText(phase, currentName, currentTurn?.isExtra, language)}
            tone={STATUS_TONES[phase]}
          />
          {phase === "quiet" && (
            <div
              aria-hidden="true"
              className="h-3 overflow-hidden rounded-full bg-primary-container"
            >
              <div
                className="quiet-bar h-full rounded-full bg-primary"
                style={{ animationDuration: `${QUIET_TIME_MS}ms` }}
              />
            </div>
          )}
          {["idle", "start-error", "error", "ending-waiting"].includes(phase) && (
            <button
              type="button"
              onClick={() =>
                isSetup ? startStory() : repeatQuestion()
              }
              className="min-h-14 cursor-pointer self-center rounded-full bg-primary px-8 font-semibold text-on-primary hover:opacity-95"
            >
              {phase === "idle" && getLine(language, "startStory", {})}
              {(phase === "error" || phase === "start-error") &&
                getLine(language, "tryAgain", {})}
              {phase === "ending-waiting" && getLine(language, "endingListen", {})}
            </button>
          )}
          {isSetup && (
            <div className="self-center">
              <ActionButton onClick={onChangeTeam}>
                {getLine(language, "changeTeam", {})}
              </ActionButton>
            </div>
          )}
          {!isSetup && (
            <div className="mt-auto flex flex-wrap items-center justify-center gap-8 pb-2">
              <ActionButton
                disabled={
                  !(isWaiting || isListening) ||
                  phase === "quiet" ||
                  phase === "teacher-alert"
                }
                onClick={giveQuietTime}
              >
                {getLine(language, "takeTime", {})}
              </ActionButton>
              <MicButton
                isRecording={isListening}
                disabled={!isWaiting && !isListening}
                onClick={isListening ? recorder.stop : recordTurn}
              />
              <ActionButton
                disabled={
                  !(isWaiting || isListening) || phase === "teacher-alert"
                }
                onClick={() => skipTurn("pass")}
              >
                {getLine(language, "pass", {})}
              </ActionButton>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
