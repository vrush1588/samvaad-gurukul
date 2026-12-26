import { getLine } from "../i18n/index.js";

// How far the curve may push a seat in from the edge.
const CURVE_PX = 110;

// The first letter as a reader sees it, so "मीरा" gives "मी", not half of it.
function getFirstLetter(name) {
  const [first] = new Intl.Segmenter().segment(name);
  return first.segment.toUpperCase();
}

export default function ChildSeat({
  name,
  colour,
  seat,
  isCurrent,
  isNext,
  isListening,
  language,
}) {
  let ring = "border-white";
  if (isNext) ring = "border-dashed border-marigold";
  if (isCurrent) ring = "border-primary scale-110";

  return (
    <li
      aria-current={isCurrent ? "true" : undefined}
      className={`flex w-28 flex-col items-center gap-1 text-center md:absolute md:top-(--seat-top) md:-translate-y-1/2 ${
        seat.side === "left" ? "md:left-(--seat-inset)" : "md:right-(--seat-inset)"
      }`}
      style={{
        "--seat-top": `${seat.top}%`,
        "--seat-inset": `${seat.inset * CURVE_PX}px`,
      }}
    >
      <span
        aria-hidden="true"
        className={`flex h-18 w-18 items-center justify-center rounded-full border-4 text-3xl font-extrabold shadow-md transition-transform duration-300 motion-reduce:transition-none ${colour} ${ring} ${
          isCurrent && isListening ? "listening-glow" : ""
        }`}
      >
        {getFirstLetter(name)}
      </span>
      <span className="w-full pt-1 text-base leading-tight font-bold wrap-anywhere">
        {name}
      </span>
      {(isCurrent || isNext) && (
        <span
          className={`rounded-full px-3 py-0.5 text-sm leading-6 font-bold ${
            isCurrent
              ? "bg-primary text-on-primary"
              : "bg-marigold-soft text-on-marigold-soft"
          }`}
        >
          {getLine(language, isCurrent ? "seatNow" : "seatNext", {})}
        </span>
      )}
    </li>
  );
}
