import { getLine } from "../i18n/index.js";

// Two ideas for a quiet child. They are pictures, not buttons: the child
// still answers by speaking, and may say something quite different.
export default function IdeaCards({ ideas, language }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
      <ul className="flex flex-wrap justify-center gap-4">
        {ideas.map((idea) => (
          <li
            key={idea.text}
            lang={language}
            className="sticker-pop flex items-center gap-3 rounded-2xl border-2 border-snow-line bg-white px-5 py-1 text-xl font-bold shadow-sm"
          >
            <span aria-hidden="true" className="text-4xl">
              {idea.emoji}
            </span>
            {idea.text}
          </li>
        ))}
      </ul>
      <p lang={language} className="font-semibold text-on-surface-variant">
        {getLine(language, "ownIdea", {})}
      </p>
    </div>
  );
}
