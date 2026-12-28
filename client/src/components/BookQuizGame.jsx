import { useState } from "react";
import { useQuizRound } from "../hooks/useQuizRound.js";
import { useSpeech } from "../hooks/useSpeech.js";
import { makeBookRound } from "../state/bookQuiz.js";
import QuizFeedback, {
  getFeedbackAudio,
  getFeedbackSpeech,
} from "./QuizFeedback.jsx";
import QuizHeader from "./QuizHeader.jsx";
import QuizResult from "./QuizResult.jsx";
import SpeechProblem from "./SpeechProblem.jsx";
import SunoButton from "./SunoButton.jsx";

// The quiz itself. It uses the same parts as the Olympiad quiz.
export default function BookQuizGame({
  questions,
  language,
  onBack,
  onPlayAgain,
  onHome,
}) {
  const [round] = useState(() => makeBookRound(questions));
  const [chosen, setChosen] = useState("");
  const quiz = useQuizRound(round);
  const speech = useSpeech(language);
  const { current } = quiz;
  const isCorrect = chosen === current.answer;

  // Tapping an option answers at once. Code compares it, not the AI.
  function choose(option) {
    const isRight = option === current.answer;
    setChosen(option);
    quiz.check(isRight);
    void speech.playAudio(
      getFeedbackAudio(isRight, language),
      getFeedbackSpeech(isRight, language),
    );
  }

  function moveOn(step) {
    speech.stop();
    setChosen("");
    step();
  }

  if (quiz.phase === "done") {
    return (
      <QuizResult
        questionCount={round.length}
        itemName="questions"
        practiceTitle="Questions to Look At Again"
        practiceItems={quiz.toPractise.map(({ question, answer }) => ({
          title: question,
          hint: `Right answer: ${answer}`,
          sunoButton: (
            <SunoButton speech={speech} text={`${question} ${answer}`} about={question} />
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
        title="Book Page Quiz"
        subtitle="Questions from your page"
        index={quiz.index}
        count={round.length}
        onBack={onBack}
      />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-8 py-6">
        <section className="winter-card flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm">
          <h2 lang={language} className="flex-1 text-3xl font-bold text-balance">
            {current.question}
          </h2>
          {quiz.phase === "answering" && (
            <SunoButton
              speech={speech}
              text={`${current.question} ${current.options.join(", ")}.`}
            />
          )}
        </section>
        <div role="status">
          <SpeechProblem speech={speech} />
        </div>
        {quiz.phase === "answering" ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {current.options.map((option) => (
              <button
                key={option}
                type="button"
                lang={language}
                onClick={() => choose(option)}
                className="winter-card min-h-24 cursor-pointer rounded-2xl border-2 border-outline-variant bg-surface-lowest p-6 text-left text-2xl font-semibold shadow-sm hover:border-primary"
              >
                {option}
              </button>
            ))}
          </div>
        ) : (
          <QuizFeedback
            isCorrect={isCorrect}
            answer={current.answer}
            isLast={quiz.isLast}
            language={language}
            sunoButton={<SunoButton speech={speech} text={current.answer} />}
            onTryAgain={() => moveOn(quiz.tryAgain)}
            onNext={() => moveOn(quiz.goNext)}
          />
        )}
      </main>
    </div>
  );
}
