import ActionButton from "../components/ActionButton.jsx";
import { formatGrade } from "../state/grade.js";

function countLabel(count, one, many) {
  return `${count} ${count === 1 ? one : many}`;
}

// Alphabetical, never by number of turns: this is not a ranking.
function getChildSummaries(names, turns) {
  return [...names]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => {
      const ownTurns = turns.filter((turn) => turn.name === name);
      return {
        name,
        turnCount: ownTurns.length,
        // Always the latest turn, so nobody's words are judged "best".
        quote: ownTurns.at(-1)?.text,
      };
    });
}

function ChildCard({ child }) {
  return (
    <li className="winter-card flex flex-col gap-3 rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <h3 className="text-xl font-semibold text-primary">{child.name}</h3>
        <span className="shrink-0 rounded-full bg-primary-container px-4 py-1 font-mono font-semibold text-on-primary-container">
          {countLabel(child.turnCount, "turn", "turns")}
        </span>
      </div>
      {child.quote ? (
        <p className="wrap-anywhere">&ldquo;{child.quote}&rdquo;</p>
      ) : (
        <p className="text-on-surface-variant">No spoken turn this time.</p>
      )}
    </li>
  );
}

export default function Report({
  teamName,
  names,
  grade,
  turns,
  note,
  onNoteChange,
  onBack,
  onDone,
}) {
  // The teacher's own last turn is not a child's speaking turn.
  const childTurns = turns.filter((turn) => names.includes(turn.name));
  const children = getChildSummaries(names, childTurns);

  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <header className="border-b border-snow-line bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-2">
          <div>
            <h1 className="text-xl font-semibold">
              Teacher Report{teamName && ` · ${teamName}`}
            </h1>
            <p className="text-xs font-semibold text-on-surface-variant">
              {formatGrade(grade, "Grade")} · Story Circle Summary (No ranking or labels)
            </p>
          </div>
          <div className="flex flex-wrap gap-4">
            <ActionButton onClick={onBack}>Back to storybook</ActionButton>
            <ActionButton onClick={onDone}>Done</ActionButton>
          </div>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-start gap-6 px-8 py-6 lg:grid-cols-12">
        <section className="flex flex-col gap-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">Speaking Turns & Quotes</h2>
            <p className="text-sm font-semibold text-on-surface-variant">
              {countLabel(names.length, "child", "children")} ·{" "}
              {countLabel(childTurns.length, "turn", "turns")} total
            </p>
          </div>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {children.map((child) => (
              <ChildCard key={child.name} child={child} />
            ))}
          </ul>
        </section>

        <aside className="winter-card flex flex-col gap-4 rounded-2xl border border-snow-line bg-white/90 p-6 shadow-sm lg:col-span-4">
          <h2 className="text-xl font-semibold text-primary">
            <label htmlFor="teacher-note">Private Teacher Note</label>
          </h2>
          <p id="teacher-note-help" className="text-on-surface-variant">
            Not shown in the storybook. This note is not saved: it disappears
            when the page is closed or refreshed.
          </p>
          <textarea
            id="teacher-note"
            aria-describedby="teacher-note-help"
            rows={6}
            value={note}
            onChange={(event) => onNoteChange(event.target.value)}
            placeholder="Jot down observations for your next class..."
            className="w-full rounded-xl border-2 border-outline-variant bg-surface-low p-4 focus:border-primary focus:outline-none"
          />
        </aside>
      </main>
    </div>
  );
}
