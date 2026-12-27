import chintuCelebrating from "../assets/chintu-celebrating.png";
import chintuThinking from "../assets/winter-thinking.webp";
import correctEnglishAudio from "../assets/quiz-feedback-correct.wav";
import tryAgainEnglishAudio from "../assets/quiz-feedback-try-again.wav";
import correctHindiAudio from "../assets/quiz-feedback-correct-hi.wav";
import tryAgainHindiAudio from "../assets/quiz-feedback-try-again-hi.wav";
import correctMarathiAudio from "../assets/quiz-feedback-correct-mr.wav";
import tryAgainMarathiAudio from "../assets/quiz-feedback-try-again-mr.wav";
import ActionButton from "./ActionButton.jsx";

const FEEDBACK_BY_LANGUAGE = {
  "en-IN": {
    correct: {
      label: "That's right!",
      speech: "Shabaash! That's right!",
      audio: correctEnglishAudio,
    },
    retry: {
      label: "Good try!",
      speech: "Almost there! Let's look together.",
      audio: tryAgainEnglishAudio,
    },
  },
  "hi-IN": {
    correct: {
      label: "बिल्कुल सही!",
      speech: "शाबाश! बिल्कुल सही!",
      audio: correctHindiAudio,
    },
    retry: {
      label: "कोई बात नहीं, अच्छी कोशिश!",
      speech: "कोई बात नहीं, चलो साथ में देखते हैं।",
      audio: tryAgainHindiAudio,
    },
  },
  "mr-IN": {
    correct: {
      label: "अगदी बरोबर!",
      speech: "शाब्बास! अगदी बरोबर!",
      audio: correctMarathiAudio,
    },
    retry: {
      label: "काही हरकत नाही, छान प्रयत्न!",
      speech: "काही हरकत नाही, चला एकत्र पाहूया.",
      audio: tryAgainMarathiAudio,
    },
  },
};

function getFeedback(isCorrect, language) {
  const languageFeedback =
    FEEDBACK_BY_LANGUAGE[language] ?? FEEDBACK_BY_LANGUAGE["en-IN"];
  return languageFeedback[isCorrect ? "correct" : "retry"];
}

export function getFeedbackSpeech(isCorrect, language) {
  return getFeedback(isCorrect, language).speech;
}

export function getFeedbackAudio(isCorrect, language) {
  return getFeedback(isCorrect, language).audio;
}

export function getFeedbackLabel(isCorrect, language) {
  return getFeedback(isCorrect, language).label;
}

// Never a red cross or a harsh word: a wrong answer gets help and another try.
export default function QuizFeedback({
  isCorrect,
  answer,
  isLast,
  language,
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
          {getFeedbackLabel(isCorrect, language)}
        </p>
        <h2 className="font-display text-4xl font-bold">
          {getFeedbackSpeech(isCorrect, language)}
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
