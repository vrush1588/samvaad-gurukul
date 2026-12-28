import { useState } from "react";
import bookQuizImage from "../assets/book_quiz_card_img.png";
import olympicsImage from "../assets/olympics.png";
import spellBeeImage from "../assets/spellbee.png";
import chintuWaving from "../assets/winter-chintu.webp";
import ActionButton from "../components/ActionButton.jsx";
import ModeCard from "../components/ModeCard.jsx";
import { formatGrade } from "../state/grade.js";
import BookQuiz from "./BookQuiz.jsx";
import Olympiad from "./Olympiad.jsx";
import SpellBee from "./SpellBee.jsx";

export default function Quiz({ grade, language, onHome }) {
  // "choose" | "olympiad" | "spelling" | "book"
  const [mode, setMode] = useState("choose");
  const [roundNumber, setRoundNumber] = useState(1);

  if (mode === "book") {
    return (
      <BookQuiz
        grade={grade}
        language={language}
        onBack={() => setMode("choose")}
        onHome={onHome}
      />
    );
  }

  if (mode !== "choose") {
    const Game = mode === "olympiad" ? Olympiad : SpellBee;
    return (
      // A new key makes React throw away the old round and start a fresh one.
      <Game
        key={roundNumber}
        grade={grade}
        language={language}
        onBack={() => setMode("choose")}
        onPlayAgain={() => setRoundNumber(roundNumber + 1)}
        onHome={onHome}
      />
    );
  }

  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <header className="border-b border-snow-line bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-2">
          <div>
            <h1 className="text-xl font-semibold">Quiz Zone</h1>
            <p className="text-xs font-semibold text-on-surface-variant">
              No Timer, No Leaderboard
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <p className="rounded-full bg-primary-container px-4 py-1 text-sm font-semibold text-on-primary-container">
              {formatGrade(grade, "Grade")} · English
            </p>
            <ActionButton onClick={onHome}>Back to Home</ActionButton>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-8 py-6 max-sm:gap-4 max-sm:px-4 max-sm:py-4">
        <section className="winter-card flex items-center gap-6 rounded-2xl border border-snow-line bg-white/90 p-6 max-sm:gap-4 max-sm:p-4 shadow-sm">
          <img
            src={chintuWaving}
            alt="Chintu the bear in winter clothes, waving"
            className="h-32 w-32 max-sm:h-20 max-sm:w-20 shrink-0 rounded-2xl border-2 border-snow-line bg-winter-panel object-cover shadow-snow"
          />
          <div className="flex flex-col gap-2">
            <h2 className="font-display text-4xl max-sm:text-2xl font-bold text-primary">
              Aaj kya practice karna hai?
            </h2>
            <p className="text-lg max-sm:text-sm text-on-surface-variant">
              Apni speed se khelo. Har koshish pe effort stars milenge!
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 max-sm:gap-4 md:grid-cols-2 lg:flex-1 lg:grid-cols-3">
          <ModeCard
            title="Spell Bee"
            badge="10 words"
            text="Listen to the word and its sentence, then tap the letters to spell it."
            hint="Suno aur spelling banao."
            action="Start Spell Bee"
            image={spellBeeImage}
            imageAlt="Spell Bee letter blocks and microphone"
            onClick={() => setMode("spelling")}
          />
          <ModeCard
            title="Olympiad Practice"
            badge="10 questions"
            text="Read or listen to the question and pick from four clear options."
            hint="Multiple choice"
            action="Start Olympiad Practice"
            image={olympicsImage}
            imageAlt="Olympiad practice book and quiz symbols"
            onClick={() => setMode("olympiad")}
          />
          <ModeCard
            title="Book Page Quiz"
            badge="Your own book"
            text="Show Chintu a book page. Get a short summary and a quiz."
            hint="Ask a teacher or parent to help."
            action="Choose a page"
            image={bookQuizImage}
            imageAlt="A bear in a woolly cap reading a book, with question marks around him"
            onClick={() => setMode("book")}
          />
        </section>
      </main>
    </div>
  );
}
