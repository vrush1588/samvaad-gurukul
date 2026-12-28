import { useState } from "react";
import chintuWaving from "../assets/winter-chintu.webp";
import ActionButton from "../components/ActionButton.jsx";
import { LANGUAGES, getLine } from "../i18n/index.js";
import { formatGrade } from "../state/grade.js";
import {
  MAX_CHILDREN,
  MIN_CHILDREN,
  findTeamProblem,
  getTeamNames,
} from "../state/team.js";

function TextBox({ label, isOptional, value, onChange, ...inputProps }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-semibold text-on-surface-variant">
        {label}
        {isOptional && " (Optional)"}
      </span>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        // The browser should not remember or check children's names.
        autoComplete="off"
        spellCheck={false}
        className={`min-h-14 w-full rounded-2xl border-2 border-outline-variant bg-surface-low px-4 text-lg focus:border-primary focus:outline-none ${
          isOptional ? "border-dashed" : ""
        }`}
        {...inputProps}
      />
    </label>
  );
}

export default function TeamSetup({
  grade,
  language,
  teamName,
  names,
  onTeamNameChange,
  onNamesChange,
  onBack,
  onStart,
}) {
  // Stay quiet about mistakes until the teacher has tried to continue.
  const [hasTried, setHasTried] = useState(false);
  const teamNames = getTeamNames(names);
  const problem = findTeamProblem(teamNames);
  const languageLabel = LANGUAGES.find(({ code }) => code === language).label;

  // Makes a new list with one name changed. State is never edited in place.
  function changeName(changedIndex, value) {
    onNamesChange(
      names.map((name, index) => (index === changedIndex ? value : name)),
    );
  }

  function clearTeam() {
    onTeamNameChange("");
    onNamesChange(names.map(() => ""));
    setHasTried(false);
  }

  function handleSubmit(event) {
    // Without this the browser would reload the page.
    event.preventDefault();
    setHasTried(true);
    if (!problem) onStart();
  }

  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <header className="border-b border-snow-line bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-2">
          <div>
            <h1 className="text-xl font-semibold">
              {getLine(language, "storyCircleTeamSetup", {})}
            </h1>
            <p className="text-xs font-semibold text-on-surface-variant">
              Group of {MIN_CHILDREN}–{MAX_CHILDREN} · Speak together
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <p className="rounded-full bg-primary-container px-4 py-1 text-sm font-semibold text-on-primary-container">
              {formatGrade(grade, getLine(language, "grade", {}))} ·{" "}
              <span lang={language}>{languageLabel}</span>
            </p>
            <ActionButton onClick={onBack}>
              {getLine(language, "backToHome", {})}
            </ActionButton>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-6 px-8 py-6 max-sm:gap-4 max-sm:px-4 max-sm:py-4 lg:grid-cols-12">
        <aside className="winter-card flex flex-col items-center gap-4 rounded-2xl border border-outline-variant bg-surface-lowest p-6 text-center lg:col-span-4">
          <img
            src={chintuWaving}
            alt="Chintu the bear in winter clothes, waving to the team"
            className="h-44 w-44 max-sm:h-24 max-sm:w-24 rounded-2xl border-2 border-snow-line bg-winter-panel object-cover shadow-snow"
          />
          <h2 className="font-display text-3xl font-bold text-primary">
            Chintu&rsquo;s Circle
          </h2>
          <p className="text-on-surface-variant">
            Apni team ka naam rakho aur sab doston ke first names likho. Koi
            score nahi, sirf mazedaar kahani!
          </p>
          <p className="w-full rounded-xl bg-marigold-soft p-4 text-sm font-semibold text-on-marigold-soft">
            {MIN_CHILDREN} se {MAX_CHILDREN} bachche ek saath baith kar bol
            sakte hain.
          </p>
        </aside>

        <form
          onSubmit={handleSubmit}
          className="winter-card flex flex-col gap-6 rounded-2xl border border-outline-variant bg-surface-lowest p-8 lg:col-span-8"
        >
          <TextBox
            label={getLine(language, "teamName", {})}
            isOptional
            value={teamName}
            onChange={onTeamNameChange}
            maxLength={30}
          />

          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">
              {getLine(language, "childNames", {})}
            </legend>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p aria-hidden="true" className="font-semibold">
                {getLine(language, "childNames", {})} ({getLine(language, "upTo", {})} {MAX_CHILDREN})
              </p>
              <p className="text-sm font-semibold text-on-surface-variant">
                {teamNames.length} {getLine(language, "ofLabel", {})} {MAX_CHILDREN} {getLine(language, "added", {})}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {names.map((name, index) => (
                // The boxes never move, so the index is a safe key.
                <TextBox
                  key={index}
                  label={`${getLine(language, "speaker", {})} ${index + 1}`}
                  isOptional={index >= MIN_CHILDREN}
                  value={name}
                  onChange={(value) => changeName(index, value)}
                  placeholder={getLine(language, "firstName", {})}
                  maxLength={20}
                />
              ))}
            </div>
          </fieldset>

          <div role="alert">
            {hasTried && problem && (
              <p className="rounded-xl bg-marigold-soft p-4 font-semibold wrap-anywhere text-on-marigold-soft">
                {problem}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-4">
            <ActionButton onClick={clearTeam}>
              {getLine(language, "clearNames", {})}
            </ActionButton>
            <button
              type="submit"
              className="min-h-14 cursor-pointer rounded-full bg-primary px-8 font-semibold text-on-primary hover:opacity-95"
            >
              {getLine(language, "continueToStoryCircle", {})}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
