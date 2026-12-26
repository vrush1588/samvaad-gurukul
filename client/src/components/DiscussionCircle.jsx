import chintuListening from "../assets/winter-listening.webp";
import chintuThinking from "../assets/winter-thinking.webp";
import { getNameColour } from "../data/nameColours.js";
import { getLine } from "../i18n/index.js";
import { getSeats } from "../state/seats.js";
import ChildSeat from "./ChildSeat.jsx";

// What a child just said, on the same side as their seat.
function ChildWords({ turn, colour, side, language }) {
  return (
    <blockquote
      className={`sticker-pop flex max-w-[85%] flex-col rounded-2xl px-5 py-3 shadow-sm ${colour} ${
        side === "right" ? "self-end rounded-br-none" : "self-start rounded-bl-none"
      }`}
    >
      <span className="text-sm font-bold">
        {turn.name} {getLine(language, "justAdded", {})}
      </span>
      <span lang={language} className="text-xl font-bold wrap-anywhere">
        &ldquo;{turn.text}&rdquo;
      </span>
    </blockquote>
  );
}

// Chintu in the middle with the children around him. It only draws what it
// is given: StoryCircle still decides whose turn it is.
// chintuMood: "speaking" | "thinking" | "listening"
export default function DiscussionCircle({
  names,
  currentIndex,
  nextIndex,
  chintuMood,
  isListening,
  question,
  lastTurn,
  label,
  language,
}) {
  const seats = getSeats(names.length);
  const isThinking = chintuMood === "thinking";

  return (
    <div className="relative flex flex-1 flex-col justify-center gap-6 md:min-h-[26rem]">
      <div
        aria-hidden="true"
        className="story-rug absolute inset-x-10 inset-y-0 hidden rounded-[50%] md:block"
      />

      <ul
        aria-label="Story Circle team"
        className="flex flex-wrap justify-center gap-4 md:absolute md:inset-0 md:block"
      >
        {names.map((name, index) => (
          <ChildSeat
            key={name}
            name={name}
            colour={getNameColour(names, name)}
            seat={seats[index]}
            isCurrent={index === currentIndex}
            // The same child can be last and also first for an extra chance.
            isNext={index === nextIndex && index !== currentIndex}
            isListening={isListening}
            language={language}
          />
        ))}
      </ul>

      <div className="relative flex flex-col items-center gap-3 md:mx-38">
        <p className="rounded-full bg-marigold-soft px-4 py-1 font-semibold text-on-marigold-soft">
          {label}
        </p>
        {lastTurn && (
          <ChildWords
            // A new key for each turn plays the pop-in again.
            key={lastTurn.id}
            turn={lastTurn}
            colour={getNameColour(names, lastTurn.name)}
            side={seats[names.indexOf(lastTurn.name)]?.side}
            language={language}
          />
        )}
        <img
          src={isThinking ? chintuThinking : chintuListening}
          alt={isThinking ? "Chintu the bear, thinking" : "Chintu the bear, listening"}
          className={`h-32 w-32 rounded-full border-4 border-white bg-winter-panel object-contain shadow-md ${
            chintuMood === "speaking" ? "speaking-glow" : ""
          }`}
        />
        <p
          lang={question ? language : undefined}
          className="speech-bubble relative rounded-2xl border-2 border-snow-line bg-white px-5 py-3 text-center text-xl font-bold text-balance text-on-primary-container shadow-sm"
        >
          {question || getLine(language, "chintuReady", {})}
        </p>
      </div>
    </div>
  );
}
