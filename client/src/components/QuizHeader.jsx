import ActionButton from "./ActionButton.jsx";

export default function QuizHeader({
  title,
  subtitle,
  index,
  count,
  backLabel = "Back to Quiz Zone",
  onBack,
}) {
  return (
    <header className="border-b border-snow-line bg-white/90">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-2">
        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-xs font-semibold text-on-surface-variant">
            {subtitle}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div
            aria-hidden="true"
            className="h-3 w-36 overflow-hidden rounded-full bg-primary-container"
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${((index + 1) / count) * 100}%` }}
            />
          </div>
          <p className="rounded-full bg-primary-container px-4 py-1 font-mono font-semibold text-on-primary-container">
            {index + 1}/{count}
          </p>
          <ActionButton onClick={onBack}>{backLabel}</ActionButton>
        </div>
      </div>
    </header>
  );
}
