import chintuCelebrating from "../assets/chintu-celebrating.png";
import ActionButton from "./ActionButton.jsx";

// practiceItems: [{ title, hint, sunoButton }], the ones worth another look.
// Stars are for trying, so they never depend on right or wrong answers.
export default function QuizResult({
  questionCount,
  itemName,
  practiceTitle,
  practiceItems,
  message,
  onPlayAgain,
  onHome,
}) {
  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <header className="border-b border-snow-line bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-2">
          <div>
            <h1 className="text-xl font-semibold">Practice Complete!</h1>
            <p className="text-xs font-semibold text-on-surface-variant">
              Quiz Zone · Your Personal Effort
            </p>
          </div>
          <ActionButton onClick={onHome}>Home</ActionButton>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-6 px-8 py-6 lg:grid-cols-2">
        <section className="winter-card flex flex-col items-center gap-4 rounded-2xl border border-outline-variant bg-surface-lowest p-8 text-center">
          <img
            src={chintuCelebrating}
            alt="Chintu celebrating your effort"
            className="h-44 w-44 rounded-2xl border-2 border-snow-line bg-winter-panel object-contain shadow-snow"
          />
          <p className="rounded-full bg-marigold-soft px-4 py-1 text-sm font-semibold text-on-marigold-soft">
            {questionCount} Effort Stars Earned
          </p>
          <p aria-hidden="true" className="text-3xl text-marigold">
            {"★".repeat(questionCount)}
          </p>
          <h2 className="font-display text-4xl font-bold text-primary">
            Bahut badhiya koshish!
          </h2>
          <p className="text-lg text-on-surface-variant">
            You finished all {questionCount} {itemName} at your own pace.
          </p>
          <button
            type="button"
            onClick={onPlayAgain}
            className="min-h-14 w-full cursor-pointer rounded-full bg-primary px-8 font-semibold text-on-primary hover:opacity-95"
          >
            Phir se khelo
          </button>
        </section>

        <section className="winter-card flex flex-col gap-4 rounded-2xl border border-outline-variant bg-surface-lowest p-8">
          <h2 className="text-2xl font-semibold">{practiceTitle}</h2>
          <div role="status">{message}</div>
          {practiceItems.length === 0 ? (
            <p className="text-on-surface-variant">
              Aaj kuch bhi dohrana nahi hai. Shabaash!
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {practiceItems.map((item) => (
                <li
                  key={item.title}
                  className="flex items-center justify-between gap-4 rounded-xl border border-outline-variant bg-surface-low p-4"
                >
                  <div>
                    <p className="font-semibold text-primary">{item.title}</p>
                    <p className="text-on-surface-variant">{item.hint}</p>
                  </div>
                  {item.sunoButton}
                </li>
              ))}
            </ul>
          )}
          <p className="rounded-xl bg-primary-container p-4 text-on-primary-container">
            Every try makes you stronger!
          </p>
        </section>
      </main>
    </div>
  );
}
