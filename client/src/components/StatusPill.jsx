const TONES = {
  calm: "border-outline-variant bg-surface-low",
  recording: "border-secondary bg-mic-coral-soft text-on-secondary-container",
  gentle: "border-marigold bg-marigold-soft text-on-marigold-soft",
};

export default function StatusPill({ text, tone = "calm" }) {
  return (
    <p
      role="status"
      className={`rounded-xl border p-4 text-center text-lg font-medium ${TONES[tone]}`}
    >
      {text}
    </p>
  );
}
