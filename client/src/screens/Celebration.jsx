import chintuCelebrating from "../assets/chintu-celebrating.png";
import ActionButton from "../components/ActionButton.jsx";
import { getNameColour } from "../data/nameColours.js";

function StoryCard({ turn, colour, isEnding }) {
  return (
    <li className="winter-card flex flex-col justify-between gap-4 rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm">
      <p className="font-display text-xl font-bold wrap-anywhere">
        &ldquo;{turn.text}&rdquo;
      </p>
      <p
        className={`self-start rounded-full px-4 py-1 text-sm font-semibold ${colour}`}
      >
        {isEnding ? "Ending" : "Idea"} by {turn.name}
      </p>
    </li>
  );
}

export default function Celebration({
  teamName,
  names,
  opening,
  turns,
  ending,
  onBack,
  onOpenReport,
  onHome,
}) {
  const hasStory = turns.length > 0;
  const allNames = new Intl.ListFormat("en-IN").format(names);

  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <header className="border-b border-snow-line bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-2">
          <div>
            <h1 className="text-xl font-semibold">Samvaad Gurukul</h1>
            <p className="text-xs font-semibold text-on-surface-variant">
              Story Circle · Mini Storybook{teamName && ` · ${teamName}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            {/* Once the story has its ending, there is nothing to go back to. */}
            {!ending && (
              <ActionButton onClick={onBack}>Kahani mein wapas jao</ActionButton>
            )}
            <ActionButton onClick={onOpenReport}>Teacher Report</ActionButton>
            <ActionButton onClick={onHome}>Home</ActionButton>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-8 py-6">
        <section className="winter-card flex flex-wrap items-center gap-6 rounded-2xl border border-outline-variant bg-surface-lowest p-6 sm:flex-nowrap">
          <img
            src={chintuCelebrating}
            alt="Chintu the bear, celebrating with raised paws"
            className="h-40 w-40 shrink-0 rounded-2xl border-2 border-snow-line bg-winter-panel object-contain shadow-snow"
          />
          <div className="flex flex-col gap-2">
            <h2 className="font-display text-4xl font-bold text-primary">
              Thank you, {allNames}!
            </h2>
            <p className="text-lg font-medium text-on-surface-variant">
              {hasStory
                ? "Aap sabne milkar ek kahani banayi. Yeh raha aapka mini storybook:"
                : "Abhi kahani mein kisi ne kuch nahi joda. Wapas jaakar shuru kar sakte hain."}
            </p>
          </div>
        </section>

        {hasStory && (
          <section className="flex flex-col gap-4">
            <h3 className="text-2xl font-semibold">Hamari kahani</h3>
            <div className="winter-card flex flex-col gap-4 rounded-2xl border border-outline-variant bg-primary-container p-6 text-on-primary-container">
              <p className="font-display text-2xl font-bold wrap-anywhere">
                {opening}
              </p>
              <p className="text-sm font-semibold">Story started by Chintu</p>
            </div>
            <ol className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {turns.map((turn, index) => (
                // Turns are only ever added at the end, so the index is a safe key.
                <StoryCard
                  key={index}
                  turn={turn}
                  colour={getNameColour(names, turn.name)}
                  isEnding={
                    !ending && turns.length > 1 && index === turns.length - 1
                  }
                />
              ))}
            </ol>
            {ending && (
              <div className="winter-card flex flex-col gap-4 rounded-2xl border-2 border-marigold bg-marigold-soft p-6 text-on-marigold-soft">
                <p className="font-display text-2xl font-bold wrap-anywhere">
                  {ending}
                </p>
                <p className="text-sm font-semibold">
                  Happy ending by Chintu, from everyone&rsquo;s ideas
                </p>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
