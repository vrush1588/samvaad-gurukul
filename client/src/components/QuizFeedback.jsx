import chintuCelebrating from "../assets/chintu-celebrating.png";
import chintuThinking from "../assets/winter-thinking.webp";
import ActionButton from "./ActionButton.jsx";

// Never a red cross or a harsh word: a wrong answer gets help and another try.
export default function QuizFeedback({
  isCorrect,
  answer,
  isLast,
  sunoButton,
  onTryAgain,
  onNext,
}) {
  return (
    <section
      className={`winter-card my-auto flex flex-wrap items-center justify-center gap-8 rounded-2xl border-2 bg-surface-lowest p-8 md:flex-nowrap ${
        isCorrect ? "border-success" : "border-marigold"
      }`}
    >
      <img
        src={isCorrect ? chintuCelebrating : chintuThinking}
        alt={isCorrect ? "Chintu celebrating" : "Chintu thinking with you"}
        className="h-48 w-48 shrink-0 rounded-2xl border-2 border-snow-line bg-winter-panel object-contain shadow-snow"
      />
      <div className="flex w-full flex-col items-start gap-4">
        <p
          className={`rounded-full px-4 py-1 text-sm font-semibold ${
            isCorrect
              ? "bg-success-container text-on-success-container"
              : "bg-marigold-soft text-on-marigold-soft"
          }`}
        >
          {isCorrect ? "Bilkul sahi!" : "Koi baat nahi, acchi koshish!"}
        </p>
        <h2 className="font-display text-4xl font-bold">
          {isCorrect
            ? "Shabaash! That's right!"
            : "Almost there! Let's look together."}
        </h2>
        <div
          className={`flex w-full flex-wrap items-center justify-between gap-4 rounded-xl p-4 ${
            isCorrect
              ? "bg-success-container text-on-success-container"
              : "bg-surface-low"
          }`}
        >
          <div>
            <p className="text-xs font-semibold">Right Answer</p>
            <p className="text-3xl font-bold wrap-anywhere">{answer}</p>
          </div>
          {sunoButton}
        </div>
        <div className="flex flex-wrap gap-4">
          {!isCorrect && (
            <ActionButton onClick={onTryAgain}>Try Again</ActionButton>
          )}
          <button
            type="button"
            onClick={onNext}
            className="min-h-14 cursor-pointer rounded-full bg-primary px-8 font-semibold text-on-primary hover:opacity-95"
          >
            {isLast ? "Finish" : "Next Question"}
          </button>
        </div>
      </div>
    </section>
  );
}
