// To add a video, add one line. The id is the last part of the video's link.
const VIDEOS = [
  { site: "YouTube", id: "H_d_wjhakpc", title: "Samvaad Gurukul: full demo" },
  { site: "X", id: "2136886334023405700", title: "Samvaad Gurukul demo" },
];

// What is different for each site: the player, the link and the shape.
const SITES = {
  YouTube: {
    player: (id) => `https://www.youtube-nocookie.com/embed/${id}`,
    link: (id) => `https://youtu.be/${id}`,
    shape: "aspect-video rounded-xl",
  },
  X: {
    player: (id) => `https://platform.twitter.com/embed/Tweet.html?id=${id}`,
    link: (id) => `https://x.com/Vrushali0988/status/${id}`,
    shape: "h-[640px]",
  },
};

export default function DemoPanel() {
  return (
    <div className="flex flex-col gap-8">
      <section className="winter-card rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold text-primary">Watch the demo</h1>
        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {VIDEOS.map(({ site, id, title }) => (
            <article key={id} className="w-full max-w-[550px]">
              <h2 className="font-extrabold">{title}</h2>
              <div className="mt-2">
                <iframe
                  title={`${title}, video on ${site}`}
                  src={SITES[site].player(id)}
                  className={`w-full border-0 ${SITES[site].shape}`}
                  // YouTube shows an error if it cannot see which site it is on.
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  loading="lazy"
                />
              </div>
              <a
                href={SITES[site].link(id)}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block font-bold text-primary underline"
              >
                Open on {site}
              </a>
            </article>
          ))}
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
    </div>
  );
}
