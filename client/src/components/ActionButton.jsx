export default function ActionButton({ disabled, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="min-h-14 cursor-pointer rounded-full border-2 border-snow-line bg-white px-6 font-semibold text-primary transition-colors duration-[120ms] hover:bg-winter-panel disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
