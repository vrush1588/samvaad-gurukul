const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const KEY_LOOK =
  "min-h-14 min-w-0 flex-1 cursor-pointer rounded-2xl text-xl font-semibold uppercase";

export default function LetterKeyboard({ onLetter, onBackspace, onCheck, canCheck }) {
  return (
    <section
      aria-label="Letter keys"
      className="flex flex-col gap-2 rounded-2xl border border-outline-variant bg-surface-lowest p-4"
    >
      {ROWS.map((row, rowIndex) => (
        <div
          key={row}
          className={`flex gap-1 ${rowIndex === 1 ? "px-[3%]" : ""}`}
        >
          {row.split("").map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => onLetter(letter)}
              className={`${KEY_LOOK} bg-surface-low hover:bg-primary-container`}
            >
              {letter}
            </button>
          ))}
          {rowIndex === 2 && (
            <>
              <button
                type="button"
                aria-label="Backspace"
                onClick={onBackspace}
                className={`${KEY_LOOK} bg-outline-variant hover:opacity-80`}
              >
                ⌫
              </button>
              <button
                type="button"
                disabled={!canCheck}
                onClick={onCheck}
                className="min-h-14 flex-2 cursor-pointer rounded-full bg-primary font-semibold text-on-primary hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Check
              </button>
            </>
          )}
        </div>
      ))}
    </section>
  );
}
