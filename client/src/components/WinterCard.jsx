import CardPicture from "./CardPicture.jsx";

const LOOKS = {
  ice: "winter-ice border-snow-line",
  glow: "winter-glow border-winter-peach",
};

// Snow resting on the top edge of a card.
function SnowCap() {
  return (
    <svg
      viewBox="0 0 400 40"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute inset-x-0 top-0 h-9 w-full fill-white drop-shadow-sm"
    >
      <path d="M0 0H400V20C388 34 372 32 360 20C346 10 330 14 318 26C304 40 284 36 272 22C260 10 240 12 228 22C214 34 196 30 184 18C170 8 152 12 140 26C126 40 106 34 96 20C84 10 66 12 54 24C40 36 14 34 0 18Z" />
    </svg>
  );
}

// A big picture card on Home. look: "ice" or "glow". The badge is optional.
export default function WinterCard({
  title,
  badge,
  text,
  hint,
  action,
  image,
  look,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`winter-card group relative flex cursor-pointer flex-col gap-3 overflow-hidden rounded-2xl border-2 p-6 pt-11 max-sm:grid max-sm:grid-cols-[8rem_minmax(0,1fr)] max-sm:gap-x-4 max-sm:gap-y-1 max-sm:p-4 max-sm:grid-rows-[repeat(3,auto)] max-sm:pt-9 text-left shadow-md transition duration-200 hover:-translate-y-1 hover:border-primary hover:shadow-xl active:translate-y-0 motion-reduce:transform-none ${LOOKS[look]}`}
    >
      <SnowCap />
      {/* The words below say everything, so the picture is decoration. */}
      <CardPicture image={image} />
      <span className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-3xl font-extrabold text-primary max-sm:text-2xl lg:text-2xl">
          {title}
        </span>
        {badge && (
          <span className="rounded-full border border-snow-line bg-white px-4 py-1 text-sm font-bold text-on-primary-container max-sm:px-3 max-sm:py-0 max-sm:text-xs">
            {badge}
          </span>
        )}
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-lg font-bold max-sm:text-base max-sm:leading-snug lg:text-base">{text}</span>
        <span className="font-semibold text-on-surface-variant max-sm:hidden lg:text-sm">
          {hint}
        </span>
      </span>
      <span className="flex w-full items-center justify-between border-t border-snow-line pt-3 font-extrabold text-primary max-sm:pt-1">
        {action}
        <span
          aria-hidden="true"
          className="flex h-12 w-12 max-sm:h-9 max-sm:w-9 items-center justify-center rounded-full bg-primary winter-arrow text-xl text-on-primary"
        >
          →
        </span>
      </span>
    </button>
  );
}
