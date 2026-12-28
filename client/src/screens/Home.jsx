import { useState } from "react";
import winterChintu from "../assets/winter-chintu.webp";
import winterQuiz from "../assets/winter-quiz.webp";
import winterStory from "../assets/winter-story.webp";
import HistoryDrawer from "../components/HistoryDrawer.jsx";
import Snowfall from "../components/Snowfall.jsx";
import Snowflake from "../components/Snowflake.jsx";
import SnowyHills from "../components/SnowyHills.jsx";
import WinterCard from "../components/WinterCard.jsx";
import AboutPanel from "../components/AboutPanel.jsx";
import DemoPanel from "../components/DemoPanel.jsx";
import FeedbackCard from "../components/FeedbackCard.jsx";
import { useOnline } from "../hooks/useOnline.js";
import { LANGUAGES, getLine } from "../i18n/index.js";
import { GRADE_OPTIONS } from "../state/grade.js";

const LIGHT_COLOURS = [
  "bg-light-gold",
  "bg-light-pink",
  "bg-light-blue",
  "bg-light-mint",
  "bg-light-purple",
];
const LIGHTS = Array.from(
  { length: 13 },
  (_, index) => LIGHT_COLOURS[index % LIGHT_COLOURS.length],
);

function LanguagePicker({ language, onChange }) {
  return (
    <label className="flex items-center gap-3 text-sm font-bold text-on-surface-variant">
      {getLine(language, "language", {})}
      <select
        value={language}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-12 cursor-pointer rounded-full border-2 border-snow-line bg-white px-4 text-base font-bold text-on-surface hover:border-primary"
      >
        {LANGUAGES.map(({ code, label }) => (
          <option key={code} value={code} lang={code}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

function SnowButton({ isSnowing, onClick, language }) {
  return (
    <button
      type="button"
      aria-label={getLine(language, "fallingSnow", {})}
      aria-pressed={isSnowing}
      onClick={onClick}
      className={`flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-2 transition-colors duration-[120ms] hover:border-primary ${
        isSnowing
          ? "border-marigold bg-marigold-soft text-snow-icon"
          : "border-snow-line bg-white text-on-surface-variant"
      }`}
    >
      <Snowflake className="h-6 w-6" />
    </button>
  );
}

function HistoryButton({ onClick, language }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-12 cursor-pointer items-center gap-2 rounded-full border-2 border-snow-line bg-white px-4 font-bold text-primary transition-colors duration-[120ms] hover:border-primary"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-6 w-6"
      >
        <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.4M3.5 3.9v4.5H8M12 7.5V12l3 2" />
      </svg>
      {getLine(language, "oldStories", {})}
    </button>
  );
}

function GradePicker({ grade, onChange, language }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-snow-line bg-winter-panel p-4">
      <p id="grade-label" className="text-sm font-bold text-on-surface-variant">
        {getLine(language, "selectGrade", {})}
      </p>
      <div role="group" aria-labelledby="grade-label" className="grid grid-cols-4 gap-2">
        {GRADE_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === grade}
            onClick={() => onChange(option.value)}
            className={`min-h-14 cursor-pointer rounded-[20px] border-2 text-xl font-extrabold transition-colors duration-[120ms] ${
              option.value === grade
                ? "border-primary bg-primary text-on-primary ring-4 ring-primary-container"
                : "border-snow-line bg-white hover:border-primary"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function FairyLights() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 flex justify-around px-6 pt-2"
    >
      {LIGHTS.map((colour, index) => (
        <span
          key={index}
          className={`fairy-light h-2.5 w-2.5 rounded-full ${colour}`}
          style={{ animationDelay: `${(index % 4) * -0.9}s` }}
        />
      ))}
    </div>
  );
}

export default function Home({
  grade,
  language,
  onGradeChange,
  onLanguageChange,
  onStoryCircle,
  onQuizZone,
}) {
  const isOnline = useOnline();
  const [isSnowing, setIsSnowing] = useState(true);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("home");

  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <SnowyHills />
      {isSnowing && <Snowfall />}
      {isHistoryOpen && (
        <HistoryDrawer onClose={() => setIsHistoryOpen(false)} />
      )}

      <header className="relative border-b border-snow-line bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-3 max-sm:gap-2 max-sm:px-4">
          <div className="flex items-center gap-4">
            <img
              src={winterChintu}
              alt=""
              className="h-12 w-12 rounded-full border-2 border-snow-line object-cover"
            />
            <div>
              <p className="text-2xl font-extrabold text-primary">
                Samvaad Gurukul
              </p>
              <p className="text-xs font-bold text-on-surface-variant">
                {getLine(language, "gradesCalm", {})}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 max-sm:gap-2">
            <HistoryButton
              language={language}
              onClick={() => setIsHistoryOpen(true)}
            />
            <SnowButton
              isSnowing={isSnowing}
              language={language}
              onClick={() => setIsSnowing(!isSnowing)}
            />
            <LanguagePicker language={language} onChange={onLanguageChange} />
          </div>
          <div
            role="tablist"
            aria-label="Home sections"
            className="flex rounded-full border-2 border-snow-line bg-white p-1"
          >
            {[
              { id: "home", label: "Home" },
              { id: "demo", label: "Demo" },
              { id: "about", label: "About" },
            ].map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`${id}-tab`}
                aria-controls="home-section-panel"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`min-h-10 rounded-full px-5 font-bold ${
                  activeTab === id
                    ? "bg-primary text-on-primary"
                    : "text-primary hover:bg-primary-container"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div role="status" className="relative">
        {!isOnline && (
          <p className="border-b border-marigold bg-marigold-soft px-8 py-3 text-center font-semibold text-on-marigold-soft">
            {getLine(language, "offline", {})}
          </p>
        )}
      </div>

      <main
        id="home-section-panel"
        role="tabpanel"
        aria-labelledby={`${activeTab}-tab`}
        className="relative mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-8 py-5 max-sm:gap-4 max-sm:px-4"
      >
        {activeTab === "about" && <AboutPanel />}
        {activeTab === "demo" && <DemoPanel />}
        {activeTab === "home" && (
          <>
            <section className="relative grid grid-cols-1 items-center gap-6 overflow-hidden rounded-2xl border-2 border-snow-line bg-white/90 p-5 pt-8 shadow-md max-sm:grid-cols-[6rem_minmax(0,1fr)] max-sm:gap-4 max-sm:p-4 max-sm:pt-8 lg:grid-cols-[auto_minmax(0,1fr)_20rem]">
              <FairyLights />
              <div className="chintu-float h-44 w-44 max-sm:h-24 max-sm:w-24 justify-self-center overflow-hidden rounded-2xl border-2 border-snow-line shadow-md">
                <img
                  src={winterChintu}
                  alt="Chintu the bear in a woolly cap and purple scarf, waving hello in the snow"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-col gap-4 max-sm:gap-2">
                <p className="self-start rounded-full border border-marigold bg-marigold-soft px-4 py-1 text-sm font-bold text-on-marigold-soft">
                  {getLine(language, "namaste", {})}
                </p>
                <h1 className="text-4xl leading-snug font-extrabold text-balance max-sm:text-xl max-sm:leading-snug lg:text-2xl lg:leading-snug xl:text-3xl xl:leading-snug">
                  {getLine(language, "tagline", {})}
                </h1>
                <p className="font-semibold text-on-surface-variant">
                  {getLine(language, "welcomeText", {})}
                </p>
              </div>
              <div className="max-sm:col-span-full">
                <GradePicker
                  grade={grade}
                  onChange={onGradeChange}
                  language={language}
                />
              </div>
            </section>

            <section className="grid grid-cols-1 gap-6 max-sm:gap-4 md:grid-cols-2 lg:flex-1">
              <WinterCard
                look="ice"
                image={winterStory}
                title={getLine(language, "storyCircle", {})}
                badge={getLine(language, "groupBadge", {})}
                text={getLine(language, "storyText", {})}
                hint={getLine(language, "storyHint", {})}
                action={getLine(language, "teamSetup", {})}
                onClick={onStoryCircle}
              />
              <WinterCard
                look="glow"
                image={winterQuiz}
                title={getLine(language, "quizZone", {})}
                text={getLine(language, "quizText", {})}
                hint={getLine(language, "quizHint", {})}
                action={getLine(language, "chooseMode", {})}
                onClick={onQuizZone}
              />
            </section>
          </>
        )}
        <FeedbackCard />
      </main>
    </div>
  );
}
