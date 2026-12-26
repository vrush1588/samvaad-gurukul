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
      className="winter-card winter-ice flex cursor-pointer flex-col gap-3 rounded-2xl border-2 border-snow-line bg-white/90 p-6 text-left shadow-md transition duration-200 enabled:hover:-translate-y-1 enabled:hover:border-primary enabled:hover:shadow-xl enabled:active:translate-y-0 disabled:cursor-not-allowed disabled:border-dashed motion-reduce:transform-none"
    >
      <span className="self-start rounded-full bg-primary-container px-4 py-1 text-sm font-semibold text-on-primary-container">
        {badge}
      </span>
      {image && <CardPicture image={image} alt={imageAlt} />}
      <span className="text-3xl font-bold text-primary">{title}</span>
      <span className="text-lg font-medium">{text}</span>
      <span className="text-on-surface-variant">{hint}</span>
      <span className="mt-auto flex min-h-16 w-full items-center justify-between border-t border-outline-variant pt-4 font-semibold text-primary">
        {action}
        {onClick && (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-xl text-on-primary"
          >
            →
          </span>
        )}
      </span>
    </button>
  );
}
