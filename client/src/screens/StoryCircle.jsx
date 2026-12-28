import { useEffect, useRef, useState } from "react";
import {
  fetchEnding,
  fetchIdeas,
  fetchSpeech,
  fetchStart,
  sendTurn,
} from "../api.js";
import ActionButton from "../components/ActionButton.jsx";
import DiscussionCircle from "../components/DiscussionCircle.jsx";
import IdeaCards from "../components/IdeaCards.jsx";
import MicButton from "../components/MicButton.jsx";
import StatusPill from "../components/StatusPill.jsx";
import StoryScene from "../components/StoryScene.jsx";
import TeacherControls from "../components/TeacherControls.jsx";
import TopicPicker from "../components/TopicPicker.jsx";
import { TOPICS } from "../data/topics.js";
import { useAudioPlayer } from "../hooks/useAudioPlayer.js";
import { useRecorder } from "../hooks/useRecorder.js";
import { getLine } from "../i18n/index.js";
import { isSmallGrade } from "../state/grade.js";
import { saveStory } from "../state/history.js";
import { ROUNDS, addPassed, getTurn, removePassed } from "../state/circle.js";
import Celebration from "./Celebration.jsx";
import Report from "./Report.jsx";

const HISTORY_LENGTH = 6;
// Shorter than this is an accidental tap, not a turn.
const MIN_RECORDING_MS = 500;
const QUIET_TIME_MS = 10_000;
// How often Chintu quietly listens again when he only heard a noise.
const MAX_NOISES = 2;
// If the ideas take longer than this, Chintu says "No hurry" instead.
const IDEAS_WAIT_MS = 5_000;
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
    case "explaining":
      return getLine(language, "statusExplaining", {});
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
  rounds = ROUNDS,
  initialTopic = TOPICS[0].id,
  autoStart = false,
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
  // | "explaining" | "paused" | "ending" | "ending-waiting" | "finished" | "report"
  const [phase, setPhase] = useState("idle");
  // True when the last problem was a usage limit, so "try again" would not help.
  const [isLimited, setIsLimited] = useState(false);
  const [topic, setTopic] = useState(initialTopic);
  // How this story began: { sentence, question, topic }. null before that.
  const [opening, setOpening] = useState(null);
  // Sticker ids on the scene, oldest first.
  const [stickers, setStickers] = useState([]);
  // What Chintu last said, and every real turn so far: { name, text }.
  // Both live in memory, so a page refresh clears them. Only the words of a
  // finished story are saved, in the history on Home.
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState([]);
  // Two ideas for a quiet child, and the question they belong to.
  const [ideas, setIdeas] = useState({ question: "", items: [] });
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
  // How many times in a row the mic only caught a noise.
  const noisesRef = useRef(0);
  // The question nobody has answered yet, without a name: { text, round }.
  // If a child passes, the next child gets this same question.
  const openQuestionRef = useRef(null);

  // Both are null once there is nobody left to speak.
  const currentTurn = getTurn(step, names.length, passed, rounds);
  const nextTurn = getTurn(step + 1, names.length, passed, rounds);
  const isOver = currentTurn === null && !isTeacherTurn;
  const currentName = isTeacherTurn
    ? TEACHER
    : names[currentTurn?.childIndex];
  const isWaiting = !isOver && WAITING_PHASES.includes(phase);
  const lastTurn = turns.at(-1);
  const isPaused = phase === "paused";
  const isFinished = phase === "finished";
  const isExplaining = phase === "explaining";
  // Worked out, not stored: a new question hides the old ideas by itself.
  const hasIdeas = ideas.items.length > 0 && ideas.question === question;
  // No story yet: choose a topic and press Start (or try again).
  const isSetup = phase === "idle" || phase === "start-error";
  const isRunning = !isSetup && !isFinished;
  const isBusy = BUSY_PHASES.includes(phase);
  // A new story is only possible until the first child has had a turn.
  const isBeforeFirstTurn = step === 0 && phase !== "teacher-alert";
  const isListening = phase === "recording";
  // Teacher help: only while a child is being asked or is answering.
  const canHelp =
    currentTurn !== null &&
    !isTeacherTurn &&
    phase !== "teacher-alert" &&
    (isWaiting ||
      isListening ||
      (phase === "speaking" &&
        lastSpokenRef.current?.phaseAfter !== "teacher-alert"));
  const canChangeStory =
    isSetup || isWaiting || isListening || phase === "speaking";

  let roundLabel = `${getLine(language, "roundLabel", {})} ${currentTurn?.round} ${getLine(language, "ofLabel", {})} ${rounds}`;
  if (currentTurn?.isExtra) {
    roundLabel += ` · ${getLine(language, "extraChance", {})}`;
  }
  if (isTeacherTurn) roundLabel = getLine(language, "teacherTurn", {});
  if (isOver) roundLabel = getLine(language, "storyEnd", {});

  // If the screen goes away, cancel whatever is still happening.
  useEffect(() => {
    return () => actionRef.current?.abort();
  }, []);

  // The demo story starts by itself. In dev, StrictMode runs this effect twice.
  // The timer lets the cleanup cancel the first run, so only one story starts.
  useEffect(() => {
    if (!autoStart) return;
    const timer = setTimeout(startStory, 0);
    return () => clearTimeout(timer);
  }, [autoStart]);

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
    setIsLimited(false);
    return actionRef.current.signal;
  }

  // Plays Chintu's voice, then moves to the phase that should follow.
  async function speak(audioBase64, phaseAfter, signal) {
    lastSpokenRef.current = { audioBase64, phaseAfter };
    setPhase("speaking");
    try {
      await player.play(`data:audio/mpeg;base64,${audioBase64}`);
      if (signal.aborted) return;
      setPhase(phaseAfter);
    } catch (error) {
      if (signal.aborted) return;
      console.error("Playing Chintu's voice failed:", error);
      setPhase(phaseAfter === "teacher-alert" ? phaseAfter : "error");
    }
  }

  // Two ideas from the AI for the child whose turn it is.
  function getIdeas(turn, signal) {
    return fetchIdeas({
      language,
      grade,
      opening,
      question: getAsk(turn),
      history: turns.slice(-HISTORY_LENGTH),
      signal: AbortSignal.any([signal, AbortSignal.timeout(IDEAS_WAIT_MS)]),
    });
  }

  // turn: whose question this is, so LKG and UKG also get two ideas with it.
  async function ask(text, turn) {
    const signal = startAction();
    lastSpokenRef.current = null;
    askedAgainRef.current = false;
    setQuestion(text);
    setPhase("loading");
    try {
      let choice = "";
      if (turn && !turn.isExtra && isSmallGrade(grade)) {
        try {
          const result = await getIdeas(turn, signal);
          if (signal.aborted) return;
          setIdeas({ question: text, items: result.ideas });
          choice = ` ${result.choice}`;
        } catch (error) {
          // Only a help. The question is still asked without it.
          if (signal.aborted) return;
          console.error("Getting ideas failed:", error);
        }
      }
      const audioBase64 = await fetchSpeech(text + choice, language, signal, grade);
      if (signal.aborted) return;
      await speak(audioBase64, "ready", signal);
    } catch (error) {
      if (signal.aborted) return;
      console.error("Getting Chintu's voice failed:", error);
      setIsLimited(Boolean(error.isLimit));
      setPhase("error");
    }
  }

  // One kind line that is not a new question. Then Chintu listens again,
  // even if his voice fails, so the child never loses the turn.
  async function sayAside(text, signal) {
    askedAgainRef.current = true;
    setPhase("loading");
    try {
      const audioBase64 = await fetchSpeech(text, language, signal, grade);
      if (signal.aborted) return;
      setPhase("speaking");
      await player.play(`data:audio/mpeg;base64,${audioBase64}`);
    } catch (error) {
      if (!signal.aborted) console.error("Asking again failed:", error);
    }
    if (!signal.aborted) setPhase("ready");
  }

  // The question for a turn, without a name. In a new round nobody has asked
  // yet, so it is one of our fixed questions.
  function getAsk(turn) {
    const open = openQuestionRef.current;
    if (open?.round === turn.round) return open.text;
    const kind = turn.round === 1 ? "develop" : "solve";
    return getLine(language, kind, { name: "" }).replace(/^,\s*/, "");
  }

  // What Chintu asks after a Pass. The AI asks after a spoken turn.
  function getQuestion(turn) {
    const name = names[turn.childIndex];
    if (turn.isExtra) return getLine(language, "extra", { name });
    return `${name}, ${getAsk(turn)}`;
  }

  // The AI writes every opening. If that fails there is no ready-made story,
  // only the chance to try again.
  async function startStory() {
    const signal = startAction();
    lastSpokenRef.current = null;
    askedAgainRef.current = false;
    openQuestionRef.current = null;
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
      setOpening({ sentence: result.opening, question: result.ask ?? result.question, topic });
      openQuestionRef.current = result.ask && { text: result.ask, round: 1 };
      const firstQuestion = `${result.opening} ${result.question}`;
      setQuestion(firstQuestion);
      setIdeas({ question: firstQuestion, items: result.ideas ?? [] });
      addSticker(result.sticker);
      await speak(result.audio_base64, "ready", signal);
    } catch (error) {
      if (signal.aborted) return;
      console.error("Starting a story failed:", error);
      setIsLimited(Boolean(error.isLimit));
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
    const upcoming = getTurn(step + 1, names.length, nowPassed, rounds);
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
    ask(kindWords + getQuestion(upcoming), upcoming);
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
      setIsLimited(Boolean(error.isLimit));
      setPhase("ending-waiting");
    }
  }

  // The child may not know what to say, so Chintu offers two ideas. They are
  // his ideas, not the child's, so they never go into turns.
  async function offerIdeas(signal) {
    setPhase("loading");
    let text = getLine(language, "noHurry", { name: currentName });
    try {
      // LKG and UKG already see two ideas, so Chintu says the same ones again.
      const items = hasIdeas
        ? ideas.items
        : (await getIdeas(currentTurn, signal)).ideas;
      if (signal.aborted) return;
      const [first, second] = items;
      setIdeas({ question, items });
      text = getLine(language, "ideas", {
        name: currentName,
        first: first.text,
        second: second.text,
      });
    } catch (error) {
      if (signal.aborted) return;
      console.error("Getting ideas failed:", error);
    }
    await sayAside(text, signal);
  }

  // Nobody spoke. Offer ideas once, then move on to the next child.
  // The extra chance is optional, so there silence simply means no.
  function handleSilence(signal) {
    if (isTeacherTurn) setPhase("teacher-quiet");
    else if (askedAgainRef.current || currentTurn.isExtra) skipTurn("silent");
    else offerIdeas(signal);
  }

  // No clear words. After a mere noise the child has not begun yet, so Chintu
  // says nothing and listens again. If someone really spoke, he asks once, then
  // waits for a tap, so a noisy room cannot make him ask forever.
  function handleUnclear(signal, isBrief) {
    if (isBrief && noisesRef.current < MAX_NOISES) {
      noisesRef.current += 1;
      setPhase("ready");
      return;
    }
    noisesRef.current = 0;
    if (isBrief) handleSilence(signal);
    else if (askedAgainRef.current) setPhase("retake");
    else {
      sayAside(getLine(language, "again", { name: currentName }), signal);
    }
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
      noisesRef.current = 0;
      // Silence is never sent anywhere.
      handleSilence(signal);
      return;
    }
    if (!recording.blob.size || recording.durationMs < MIN_RECORDING_MS) {
      handleUnclear(signal, recording.isBrief);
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
        round: currentTurn?.round ?? rounds,
        rounds,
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
      setIsLimited(Boolean(error.isLimit));
      setPhase("turn-error");
      return;
    }

    if (signal.aborted) return;

    if (result.retake) {
      handleUnclear(signal, recording.isBrief);
      return;
    }

    noisesRef.current = 0;
    askedAgainRef.current = false;
    setQuestion(result.reply);
    setIdeas({ question: result.reply, items: result.ideas ?? [] });
    if (result.teacher_alert) {
      // Private words: not kept in turns, and the circle stays on this child.
      await speak(result.audio_base64, "teacher-alert", signal);
      return;
    }

    setTurns((earlier) => [
      ...earlier,
      { name: currentName, text: result.transcript },
    ]);
    // ask is null when there is no new question, as at the end.
    openQuestionRef.current = result.ask && {
      text: result.ask,
      round: nextTurn.round,
    };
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

  // Teacher help: Chintu and the mic stop, and nothing is recorded or sent.
  function explain() {
    startAction();
    askedAgainRef.current = false;
    setPhase("explaining");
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
            canPause={isRunning && !isBusy && !isExplaining}
            canHelp={canHelp}
            canRepeat={isRunning && !isBusy}
            canGoNext={isRunning && !isOver && opening !== null}
            canFinish={isRunning}
            onPause={pauseCircle}
            onContinue={continueCircle}
            onHelp={explain}
            onRepeat={repeatQuestion}
            onNext={() => skipTurn("next")}
            onFinish={finishCircle}
          />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 grid-rows-[auto_1fr] gap-5 px-8 py-5 max-sm:px-4 lg:grid-cols-12 lg:grid-rows-1">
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
            text={
              isLimited
                ? getLine(language, "statusLimit", {})
                : getStatusText(phase, currentName, currentTurn?.isExtra, language)
            }
            tone={STATUS_TONES[phase]}
          />
          {hasIdeas && !isOver && (
            <IdeaCards ideas={ideas.items} language={language} />
          )}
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
          {isExplaining && (
            <button
              type="button"
              onClick={repeatQuestion}
              className="mt-auto min-h-20 cursor-pointer self-center rounded-full bg-primary px-16 text-2xl font-bold text-on-primary hover:opacity-95"
            >
              {getLine(language, "continue", {})}
            </button>
          )}
          {!isSetup && !isExplaining && (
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
