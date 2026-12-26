export default function LetterBoxes({ typed, length }) {
  return (
    <section className="my-auto">
      <p role="status" className="sr-only">
        {typed ? `You typed ${typed.split("").join(" ")}.` : "Nothing typed."}{" "}
        {length - typed.length} letters left.
      </p>
      <div aria-hidden="true" className="flex justify-center gap-2 sm:gap-3">
        {Array.from({ length }, (_, i) => (
          <div
            key={i}
            className={`flex h-20 w-full max-w-16 items-center justify-center rounded-3xl border-2 text-4xl font-bold uppercase text-primary ${
              typed[i]
                ? "border-primary bg-surface-lowest"
                : "border-dashed border-outline-variant bg-surface-low"
            }`}
          >
            {typed[i]}
          </div>
        ))}
      </div>
    </section>
  );
}
