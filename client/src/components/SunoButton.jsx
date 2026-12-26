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
      className="min-h-14 shrink-0 cursor-pointer rounded-full border-2 border-marigold bg-marigold-soft px-6 font-semibold text-on-marigold-soft hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {(isMine && LABELS[speech.status]) || label}
    </button>
  );
}
