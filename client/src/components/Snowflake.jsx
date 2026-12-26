const ARMS = [0, 60, 120, 180, 240, 300];

export default function Snowflake({ className }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      {ARMS.map((angle) => (
        <path
          key={angle}
          d="M12 12V2M12 6l-2.5-2M12 6l2.5-2"
          transform={`rotate(${angle} 12 12)`}
        />
      ))}
    </svg>
  );
}
