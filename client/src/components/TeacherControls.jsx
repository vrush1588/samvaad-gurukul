import { getLine } from "../i18n/index.js";

function ControlButton({ primary = false, children, ...buttonProps }) {
  const look = primary
    ? "border-primary bg-primary text-on-primary hover:opacity-95"
    : "border-outline-variant bg-surface-lowest hover:bg-surface-low";
  return (
    <button
      type="button"
      className={`min-h-14 cursor-pointer rounded-full border px-6 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${look}`}
      {...buttonProps}
    >
      {children}
    </button>
  );
}

export default function TeacherControls({
  language,
  isPaused,
  canPause,
  canHelp,
  canRepeat,
  canGoNext,
  canFinish,
  onPause,
  onContinue,
  onHelp,
  onRepeat,
  onNext,
  onFinish,
}) {
  return (
    <nav aria-label="Teacher controls" className="flex flex-wrap gap-2">
      <ControlButton disabled={!canHelp} onClick={onHelp}>
        {getLine(language, "teacherHelp", {})}
      </ControlButton>
      <ControlButton
        disabled={!isPaused && !canPause}
        onClick={isPaused ? onContinue : onPause}
      >
        {isPaused
          ? getLine(language, "continue", {})
          : getLine(language, "pause", {})}
      </ControlButton>
      <ControlButton disabled={!canRepeat} onClick={onRepeat}>
        {getLine(language, "repeat", {})}
      </ControlButton>
      <ControlButton disabled={!canGoNext} onClick={onNext}>
        {getLine(language, "next", {})}
      </ControlButton>
      <ControlButton primary disabled={!canFinish} onClick={onFinish}>
        {getLine(language, "finish", {})}
      </ControlButton>
    </nav>
  );
}
