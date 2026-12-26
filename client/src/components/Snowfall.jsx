import Snowflake from "./Snowflake.jsx";

const FLAKE_COUNT = 36;

// Made once, when this file loads, so the flakes do not jump to new places
// each time Home renders. The numbers only need to look scattered.
const FLAKES = Array.from({ length: FLAKE_COUNT }, (_, index) => {
  const seconds = 14 + ((index * 7) % 12);
  return {
    id: index,
    isCrystal: index % 3 === 0,
    left: `${(index * 61.8) % 100}%`,
    size: index % 3 === 0 ? 16 + ((index * 5) % 14) : 5 + ((index * 3) % 7),
    seconds,
    // A negative delay starts a flake part-way down, so snow is already
    // falling when the screen opens.
    delay: -((index * 5.3) % seconds),
    drift: `${((index * 37) % 90) - 45}px`,
  };
});

// Decoration only: hidden from screen readers and never in the way of a tap.
export default function Snowfall() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {FLAKES.map((flake) => (
        <span
          key={flake.id}
          className={`snow-fall absolute top-0 ${
            flake.isCrystal ? "text-snow-crystal" : "rounded-full bg-white shadow-snow"
          }`}
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            animationDuration: `${flake.seconds}s`,
            animationDelay: `${flake.delay}s`,
            "--drift": flake.drift,
          }}
        >
          {flake.isCrystal && <Snowflake className="h-full w-full" />}
        </span>
      ))}
    </div>
  );
}
