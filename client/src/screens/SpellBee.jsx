import { useEffect, useState } from "react";
import chintuListening from "../assets/winter-listening.webp";
import LetterBoxes from "../components/LetterBoxes.jsx";
import LetterKeyboard from "../components/LetterKeyboard.jsx";
import QuizFeedback, {
  getFeedbackAudio,
  getFeedbackSpeech,
} from "../components/QuizFeedback.jsx";
import QuizHeader from "../components/QuizHeader.jsx";
import QuizResult from "../components/QuizResult.jsx";
import SpeechProblem from "../components/SpeechProblem.jsx";
import SunoButton from "../components/SunoButton.jsx";
import { useQuizRound } from "../hooks/useQuizRound.js";
import { useSpeech } from "../hooks/useSpeech.js";
import { makeSpellingRound } from "../state/quiz.js";
import { formatGrade } from "../state/grade.js";

// One short word alone is easy to mishear ("school" sounds like "cool"),
// so Chintu says it twice, like a real spelling bee.
function getSpokenWord(word) {
  return `Your word is ${word}. ${word}.`;
}

export default function SpellBee({
  grade,
  language,
  backLabel,
  onBack,
  onPlayAgain,
  onHome,
}) {
  const [round] = useState(() => makeSpellingRound(grade));
  const [typed, setTyped] = useState("");
  const quiz = useQuizRound(round);
  const speech = useSpeech("en-IN");

  const { current, phase } = quiz;
  const { word, sentence } = current;
  const isFull = typed.length === word.length;
  const isCorrect = typed === word;

  function addLetter(letter) {
    // "now" is the newest value, even when two taps come very fast.
    setTyped((now) => (now.length < word.length ? now + letter : now));
  }

  function removeLetter() {
    setTyped((now) => now.slice(0, -1));
  }

  function checkSpelling() {
    if (!isFull) return;
    speech.stop();
    quiz.check(isCorrect);
    void speech.playAudio(
      getFeedbackAudio(isCorrect, language),
      getFeedbackSpeech(isCorrect, language),
    );
  }

  function tryAgain() {
    speech.stop();
    setTyped("");
    quiz.tryAgain();
  }

  function goNext() {
    speech.stop();
    setTyped("");
    quiz.goNext();
  }

  // A real keyboard works too. No dependency list on purpose: the listener
  // is replaced after every draw, so it always sees the newest letters.
  useEffect(() => {
    if (phase !== "answering") return;

    function handleKey(event) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[a-z]$/i.test(event.key)) {
        addLetter(event.key.toLowerCase());
      } else if (event.key === "Backspace") {
        removeLetter();
      } else if (event.key === "Enter" && isFull && !event.repeat) {
        // Stop Enter from also pressing the last button that was tapped.
        event.preventDefault();
        checkSpelling();
      }
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  if (phase === "done") {
    return (
      <QuizResult
        questionCount={round.length}
        itemName="words"
        practiceTitle="Words to Practise Again"
        practiceItems={quiz.toPractise.map((item) => ({
          title: item.word.toUpperCase(),
          hint: item.tip,
          sunoButton: (
            <SunoButton
              speech={speech}
              text={getSpokenWord(item.word)}
              about={item.word}
            />
          ),
        }))}
        message={<SpeechProblem speech={speech} />}
        onPlayAgain={onPlayAgain}
        onHome={onHome}
      />
    );
  }

  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <QuizHeader
        title="Spell Bee"
        subtitle={`${formatGrade(grade, "Grade")} · The word is hidden until you check`}
        index={quiz.index}
        count={round.length}
        backLabel={backLabel}
        onBack={onBack}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-8 py-6">
        {phase === "answering" ? (
          <>
            <section className="winter-card flex flex-wrap items-center gap-6 rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm lg:flex-nowrap">
              <img
                src={chintuListening}
                alt="Chintu the bear, listening"
                className="h-28 w-28 shrink-0 rounded-2xl border-2 border-snow-line bg-winter-panel object-contain shadow-snow"
              />
              <div className="flex flex-1 flex-col gap-1">
                <h2 className="text-xl font-semibold">
                  Word {quiz.index + 1} · {word.length} letters
                </h2>
                <p className="text-on-surface-variant">
                  Tap &ldquo;Suno&rdquo; to hear the word, or &ldquo;Sentence
                  sunao&rdquo; for a clue.
                </p>
                <div role="status">
                  <SpeechProblem speech={speech} />
                </div>
              </div>
              <div className="flex flex-wrap gap-4">
                <SunoButton speech={speech} text={getSpokenWord(word)} />
                <SunoButton
                  speech={speech}
                  text={sentence}
                  label="Sentence sunao"
                />
              </div>
            </section>

            <LetterBoxes typed={typed} length={word.length} />

            <LetterKeyboard
              onLetter={addLetter}
              onBackspace={removeLetter}
              onCheck={checkSpelling}
              canCheck={isFull}
            />
          </>
        ) : (
          <QuizFeedback
            isCorrect={isCorrect}
            answer={word.toUpperCase()}
            isLast={quiz.isLast}
            language={language}
            sunoButton={
              <div className="flex flex-col items-end gap-1">
                <SunoButton speech={speech} text={getSpokenWord(word)} />
                <SpeechProblem speech={speech} />
              </div>
            }
            onTryAgain={tryAgain}
            onNext={goNext}
          />
        )}
      </main>
    </div>
  );
}
