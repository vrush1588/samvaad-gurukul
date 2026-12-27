import { useState } from "react";
import chintuThinking from "../assets/winter-thinking.webp";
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
import { makeOlympiadRound } from "../state/quiz.js";
import { formatGrade } from "../state/grade.js";

const LETTERS = ["A", "B", "C", "D"];

function getSpokenQuestion({ question, options }) {
  const choices = options.map((option, i) => `${LETTERS[i]}: ${option}.`);
  return `${question} ${choices.join(" ")}`;
}

function OptionCard({ letter, option, isChosen, onChoose }) {
  return (
    <label
      className={`winter-card flex min-h-24 cursor-pointer items-center gap-4 rounded-2xl border-2 p-6 shadow-sm transition-colors duration-[120ms] has-focus-visible:ring-4 has-focus-visible:ring-marigold ${
        isChosen
          ? "border-primary bg-primary-container text-on-primary-container"
          : "border-outline-variant bg-surface-lowest hover:border-primary"
      }`}
    >
      {/* A real radio button, hidden, so the keyboard works too. */}
      <input
        type="radio"
        name="answer"
        className="sr-only"
        checked={isChosen}
        onChange={onChoose}
      />
      <span
        aria-hidden="true"
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl font-semibold ${
          isChosen ? "bg-primary text-on-primary" : "bg-surface-low text-primary"
        }`}
      >
        {letter}
      </span>
      <span className="text-2xl font-semibold">{option}</span>
    </label>
  );
}

export default function Olympiad({
  grade,
  language,
  onBack,
  onPlayAgain,
  onHome,
}) {
  // The arrow function makes React mix the questions once, not on every draw.
  const [round] = useState(() => makeOlympiadRound(grade));
  const [chosen, setChosen] = useState("");
  const quiz = useQuizRound(round);
  const speech = useSpeech("en-IN");

  const { current, phase } = quiz;
  const isCorrect = chosen === current.answer;

  function checkAnswer(event) {
    event.preventDefault();
    if (!chosen) return;
    speech.stop();
    quiz.check(isCorrect);
    void speech.playAudio(
      getFeedbackAudio(isCorrect, language),
      getFeedbackSpeech(isCorrect, language),
    );
  }

  function tryAgain() {
    speech.stop();
    setChosen("");
    quiz.tryAgain();
  }

  function goNext() {
    speech.stop();
    setChosen("");
    quiz.goNext();
  }

  if (phase === "done") {
    return (
      <QuizResult
        questionCount={round.length}
        itemName="questions"
        practiceTitle="Questions to Look At Again"
        practiceItems={quiz.toPractise.map(({ question, answer }) => ({
          title: question,
          hint: `Right answer: ${answer}`,
          sunoButton: (
            <SunoButton
              speech={speech}
              text={`${question} ${answer}.`}
              about={question}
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
        title="Olympiad Practice"
        subtitle={`${formatGrade(grade, "Grade")} · Science & Reasoning`}
        index={quiz.index}
        count={round.length}
        onBack={onBack}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-8 py-6">
        <section className="winter-card flex flex-wrap items-center gap-6 rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm md:flex-nowrap">
          <img
            src={chintuThinking}
            alt="Chintu thinking about the question"
            className="h-28 w-28 shrink-0 rounded-2xl border-2 border-snow-line bg-winter-panel object-contain shadow-snow"
          />
          <div className="flex flex-1 flex-col gap-1">
            <p className="text-sm font-semibold text-primary">
              Question {quiz.index + 1}
            </p>
            <h2 id="question" className="text-3xl font-bold text-balance">
              {current.question}
            </h2>
            <div role="status">{phase === "answering" && <SpeechProblem speech={speech} />}</div>
          </div>
          {phase === "answering" && (
            <SunoButton speech={speech} text={getSpokenQuestion(current)} />
          )}
        </section>

        {phase === "answering" ? (
          <form onSubmit={checkAnswer} className="flex flex-1 flex-col gap-6">
            <div
              role="radiogroup"
              aria-labelledby="question"
              className="my-auto grid grid-cols-1 gap-4 md:grid-cols-2"
            >
              {current.options.map((option, i) => (
                <OptionCard
                  key={option}
                  letter={LETTERS[i]}
                  option={option}
                  isChosen={option === chosen}
                  onChoose={() => setChosen(option)}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={!chosen}
              className="min-h-14 cursor-pointer self-end rounded-full bg-primary px-8 font-semibold text-on-primary hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Check Answer
            </button>
          </form>
        ) : (
          <QuizFeedback
            isCorrect={isCorrect}
            answer={current.answer}
            isLast={quiz.isLast}
            language={language}
            sunoButton={
              <div className="flex flex-col items-end gap-1">
                <SunoButton speech={speech} text={current.answer} />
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
