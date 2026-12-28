import bookQuizImage from "../assets/book_quiz_card_img.png";
import olympicsImage from "../assets/olympics.png";
import spellBeeImage from "../assets/spellbee.png";
import chintuWaving from "../assets/winter-chintu.webp";

const NAME_PARTS = [
  {
    word: "Samvaad",
    script: "संवाद",
    meaning: "Dialogue. Two or more people talking and listening to each other.",
    look: "bg-primary-container",
  },
  {
    word: "Guru",
    script: "गुरु",
    meaning: "Teacher. Someone who guides you as you learn.",
    look: "bg-scene-jungle",
  },
  {
    word: "Kul",
    script: "कुल",
    meaning: "Family. A gurukul is a place where learners live like one family.",
    look: "bg-marigold-soft",
  },
];

const GURUKUL_IDEAS = [
  {
    then: "Students sat together around their guru.",
    now: "Two to six children sit in a Story Circle around Chintu.",
  },
  {
    then: "Much of the learning was spoken: listen, repeat, ask.",
    now: "Children speak and listen. In Story Circle, they never need to type.",
  },
  {
    then: "The guru knew each student and guided them.",
    now: "Chintu calls each child by name and gives them a turn. The teacher stays in charge.",
  },
];

const PROMISES = [
  "Every child gets a turn, and may also pass.",
  "Story Circle has no scores and no wrong answers.",
  "Children choose from eleven languages.",
  "The app does not save children's voices.",
];

const QUIZZES = [
  {
    title: "Spell Bee",
    image: spellBeeImage,
    text: "Hear a word and a sentence, then spell the word with letter tiles.",
    why: "Trains careful listening and spelling.",
    detail: "10 words in each round, in English",
  },
  {
    title: "Olympiad Practice",
    image: olympicsImage,
    text: "Pick the right answer to science and reasoning questions made for each class.",
    why: "Gives calm practice in thinking a question through.",
    detail: "10 questions in each round, in English",
  },
  {
    title: "Book Page Quiz",
    image: bookQuizImage,
    text: "Show Chintu one printed book page. He gives a short summary and asks questions about it.",
    why: "Turns the child's own book into practice. An adult checks the questions first.",
    detail: "3 to 5 questions, in eleven languages",
  },
];

const CARD =
  "winter-card rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm";
const HEADING = "text-2xl font-extrabold text-primary";

export default function AboutPanel() {
  return (
    <div className="flex flex-col gap-6">
      <section className={`${CARD} flex flex-col items-center gap-6 md:flex-row`}>
        <img
          src={chintuWaving}
          alt="Chintu the bear waving hello in the snow"
          className="h-40 w-40 shrink-0 rounded-2xl border-2 border-snow-line object-cover"
        />
        <div>
          <h1 className="text-3xl font-extrabold text-primary">
            About Samvaad Gurukul
          </h1>
          <p className="mt-2 text-lg font-bold">
            Bolo, suno, seekho. Speak, listen, learn.
          </p>
          <p className="mt-2 text-on-surface-variant">
            A place where children from LKG to Class 5 learn by talking. They
            build stories together with Chintu, a friendly bear who listens to
            every child.
          </p>
        </div>
      </section>

      <section className={CARD}>
        <h2 className={HEADING}>Why we made this</h2>
        <div className="mt-3 flex max-w-3xl flex-col gap-3">
          <p>
            Many children stay quiet in class. Some are shy. Some are afraid of
            a wrong answer. Some think in one language and must answer in
            another.
          </p>
          <p>
            But children love to tell stories. So here they don&rsquo;t have to
            give the right answer. They only have to say what happens next, in a
            language they choose.
          </p>
        </div>
        <ul className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          {PROMISES.map((promise) => (
            <li
              key={promise}
              className="flex items-start gap-3 rounded-xl bg-winter-panel p-4 font-semibold"
            >
              <span aria-hidden="true" className="text-snow-icon">
                ❄
              </span>
              {promise}
            </li>
          ))}
        </ul>
      </section>

      <section className={CARD}>
        <h2 className={HEADING}>Quiz Zone: practice for one child</h2>
        <p className="mt-3 max-w-3xl">
          Story Circle is for a group. Quiz Zone is for a child who wants to
          practise alone. There is no timer and no leaderboard, and stars are
          for trying.
        </p>
        <ul className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          {QUIZZES.map(({ title, image, text, why, detail }) => (
            <li
              key={title}
              className="flex flex-col gap-2 rounded-xl bg-winter-panel p-4"
            >
              <img
                src={image}
                alt=""
                className="h-36 w-full rounded-lg object-cover"
              />
              <h3 className="mt-1 text-xl font-extrabold">{title}</h3>
              <p>{text}</p>
              <p className="font-semibold">{why}</p>
              <p className="mt-auto pt-2 text-sm font-bold text-primary">
                {detail}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className={CARD}>
        <h2 className={HEADING}>What the name means</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {NAME_PARTS.map(({ word, script, meaning, look }) => (
            <div key={word} className={`rounded-xl p-5 ${look}`}>
              <h3 className="text-xl font-extrabold">
                {word} <span lang="hi">· {script}</span>
              </h3>
              <p className="mt-2">{meaning}</p>
            </div>
          ))}
        </div>
      </section>

      <section className={CARD}>
        <h2 className={HEADING}>What is a gurukul?</h2>
        <p className="mt-3 max-w-3xl">
          A gurukul is a traditional Indian school. Students lived with or near
          their guru, helped with daily work, and learned together. We have
          borrowed three ideas from it.
        </p>
        <ul className="mt-5 flex flex-col gap-4">
          {GURUKUL_IDEAS.map(({ then, now }) => (
            <li key={then} className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-xl bg-marigold-soft p-4">
                <p className="text-sm font-bold text-on-marigold-soft">
                  In a gurukul
                </p>
                <p className="mt-1">{then}</p>
              </div>
              <div className="rounded-xl bg-primary-container p-4">
                <p className="text-sm font-bold text-primary">
                  In Samvaad Gurukul
                </p>
                <p className="mt-1">{now}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-5 max-w-3xl font-semibold">
          Chintu is a helper, not a guru. A teacher or parent should always be
          with the children.
        </p>
      </section>
    </div>
  );
}
