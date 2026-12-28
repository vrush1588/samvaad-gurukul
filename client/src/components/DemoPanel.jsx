const VIDEO_URL =
  "https://x.com/Vrushali0988/status/2136886334023405700?5F=p--hIgn4Yavdv6N5X7E&s=20";
const VIDEO_ID = "2136886334023405700";

function TryCard({ title, description, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="winter-card flex min-h-52 flex-col items-start gap-3 rounded-2xl border-2 border-snow-line bg-white/90 p-6 text-left shadow-md transition hover:-translate-y-1 hover:border-primary hover:shadow-xl motion-reduce:transform-none"
    >
      <span className="rounded-full bg-primary-container px-4 py-1 text-sm font-bold text-on-primary-container">
        Try it
      </span>
      <span className="text-2xl font-extrabold text-primary">{title}</span>
      <span className="text-on-surface-variant">{description}</span>
      <span className="mt-auto font-bold text-primary">Open demo →</span>
    </button>
  );
}

export default function DemoPanel({
  onTryStory,
  onTrySpellBee,
  onTryBookQuiz,
}) {
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-3xl font-extrabold text-primary">Try a demo</h1>
        <p className="mt-2 text-on-surface-variant">
          Stories and book-page quizzes use live Sarvam APIs. Spell Bee opens
          the existing game.
        </p>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          <TryCard
            title="Try a story"
            description="Sample session with Player 1 and Player 2, Jungle, and one round."
            onClick={onTryStory}
          />
          <TryCard
            title="Try Spell Bee"
            description="Listen to a word and its sentence, then spell it with the letter tiles."
            onClick={onTrySpellBee}
          />
          <TryCard
            title="Try Book Page Quiz"
            description="Send the included sample lesson page to Document AI and get a real quiz."
            onClick={onTryBookQuiz}
          />
        </div>
      </section>

      <section className="winter-card rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm">
        <h2 className="text-2xl font-extrabold text-primary">How it works</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-primary-container p-5 text-on-primary-container">
            <h3 className="font-extrabold">A voice-first story</h3>
            <p className="mt-2 text-lg font-bold">
              Saaras → Sarvam 105B → Bulbul
            </p>
            <p className="mt-2 text-sm">
              Saaras turns speech into text, Sarvam 105B shapes Chintu&rsquo;s
              story reply, and Bulbul speaks it aloud.
            </p>
          </div>
          <div className="rounded-xl bg-scene-jungle p-5">
            <h3 className="font-extrabold text-primary">Book page to quiz</h3>
            <p className="mt-2 text-lg font-bold">Document AI → Sarvam 105B</p>
            <p className="mt-2 text-sm">
              Document AI reads the page. Sarvam 105B creates a summary and
              questions grounded in that page.
            </p>
          </div>
        </div>
      </section>

      <section className="winter-card rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm">
        <h2 className="text-2xl font-extrabold text-primary">Watch the demo</h2>
        <div className="mt-4 overflow-hidden rounded-xl bg-slate-950">
          <iframe
            title="Samvaad Gurukul video on X"
            src={`https://platform.twitter.com/embed/Tweet.html?id=${VIDEO_ID}`}
            className="h-[520px] w-full border-0"
            allowFullScreen
            loading="lazy"
          />
        </div>
        <a
          href={VIDEO_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block font-bold text-primary underline"
        >
          Open this video on X
        </a>
      </section>
    </div>
  );
}
