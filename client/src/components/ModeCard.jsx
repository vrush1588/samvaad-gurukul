import CardPicture from "./CardPicture.jsx";

// A big choice card. Without onClick it is shown but cannot be pressed.
export default function ModeCard({
  title,
  badge,
  text,
  hint,
  action,
  image,
  imageAlt,
  onClick,
}) {
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className="winter-card winter-ice flex cursor-pointer flex-col gap-3 rounded-2xl border-2 border-snow-line bg-white/90 p-6 max-sm:grid max-sm:grid-cols-[8rem_minmax(0,1fr)] max-sm:gap-x-4 max-sm:gap-y-1 max-sm:grid-rows-[repeat(5,auto)] max-sm:p-4 text-left shadow-md transition duration-200 enabled:hover:-translate-y-1 enabled:hover:border-primary enabled:hover:shadow-xl enabled:active:translate-y-0 disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transform-none"
    >
      <span className="self-start rounded-full bg-primary-container px-4 py-1 text-sm font-semibold text-on-primary-container max-sm:col-start-2 max-sm:justify-self-start max-sm:px-3 max-sm:py-0 max-sm:text-xs">
        {badge}
      </span>
      {image && <CardPicture image={image} alt={imageAlt} />}
      <span className="text-3xl font-bold text-primary max-sm:text-xl">{title}</span>
      <span className="text-lg font-medium max-sm:text-sm">{text}</span>
      <span className="text-on-surface-variant max-sm:text-sm">{hint}</span>
      <span className="mt-auto flex min-h-16 max-sm:min-h-0 max-sm:pt-1 w-full items-center justify-between border-t border-outline-variant pt-4 font-semibold text-primary">
        {action}
        {onClick && (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 max-sm:h-9 max-sm:w-9 items-center justify-center rounded-full bg-primary text-xl text-on-primary"
          >
            →
          </span>
        )}
      </span>
    </button>
  );
}
