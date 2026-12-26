import { TOPICS } from "../data/topics.js";
import { getLine } from "../i18n/index.js";

export default function TopicPicker({ topic, disabled, onChange, language }) {
  return (
    <div
      role="group"
      aria-label={getLine(language, "storyTopic", {})}
      className="flex flex-wrap gap-2"
    >
      {TOPICS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === topic}
          disabled={disabled}
          onClick={() => onChange(id)}
          className={`min-h-12 cursor-pointer rounded-full border-2 px-4 text-sm font-semibold transition-colors duration-[120ms] disabled:cursor-not-allowed disabled:opacity-40 ${
            id === topic
              ? "border-primary bg-primary text-on-primary"
              : "border-outline-variant bg-surface-lowest hover:border-primary"
          }`}
        >
          {getLine(language, `topic${id[0].toUpperCase()}${id.slice(1)}`, {}) || label}
        </button>
      ))}
    </div>
  );
}
