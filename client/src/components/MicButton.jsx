export default function MicButton({ isRecording, disabled, onClick }) {
  return (
    <button
      type="button"
      aria-label={isRecording ? "Stop recording" : "Start recording"}
      disabled={disabled}
      onClick={onClick}
      className={`relative flex h-20 w-20 cursor-pointer items-center justify-center rounded-full border-b-4 border-on-secondary-container bg-secondary text-on-secondary hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40 ${
        isRecording ? "ring-8 ring-secondary-container" : ""
      }`}
    >
      {isRecording && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-pulse rounded-full ring-8 ring-mic-coral motion-reduce:animate-none"
        />
      )}
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-8 w-8">
        {isRecording ? (
          <rect x="6" y="6" width="12" height="12" rx="2" />
        ) : (
          <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
        )}
      </svg>
    </button>
  );
}
