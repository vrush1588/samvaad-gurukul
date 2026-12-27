const LABELS = { loading: "Ruko...", playing: "Suno..." };

export default function SunoButton({ speech, text, label = "Suno", about }) {
  const isBusy = speech.status === "loading" || speech.status === "playing";

  const isMine = speech.spokenText === text;

  return (
    <button
      type="button"
      disabled={isBusy}
      aria-label={about ? `${label}: ${about}` : undefined}
      onClick={() => speech.say(text)}
      className="inline-flex min-h-14 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-marigold bg-marigold-soft px-6 font-semibold text-on-marigold-soft hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
      >
        <path d="M11 5 6 9H3v6h3l5 4V5Z" />
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M18.5 5.5a9 9 0 0 1 0 13" />
      </svg>
      <span>{(isMine && LABELS[speech.status]) || label}</span>
    </button>
  );
}
