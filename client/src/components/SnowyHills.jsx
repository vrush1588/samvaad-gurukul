export default function SnowyHills() {
  return (
    <svg
      viewBox="0 0 1440 220"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 h-48 w-full"
    >
      <path
        className="fill-snow-hill"
        d="M0 90C220 10 430 60 660 100S1160 20 1440 80V220H0Z"
      />
      <path
        className="fill-white"
        d="M0 150C260 90 480 190 740 150S1220 100 1440 150V220H0Z"
      />
    </svg>
  );
}
