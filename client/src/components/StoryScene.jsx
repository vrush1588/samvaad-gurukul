import STICKERS from "../data/stickers.json";
import { TOPICS } from "../data/topics.js";

// The scene is a 4 by 3 grid: one square for each of the 12 stickers, so two
// can never overlap. This order spreads them out instead of filling a row.
const SQUARES = [6, 9, 4, 3, 11, 1, 8, 5, 12, 2, 10, 7];

export default function StoryScene({ topic, stickers, isSmall = false }) {
  const { label, colour, pictures } = TOPICS.find(({ id }) => id === topic);
  // Older stories have stickers. The rest show their topic's own pictures.
  const items =
    stickers.length > 0
      ? stickers.map((id) => ({ key: id, emoji: STICKERS[id].emoji }))
      : pictures.map((emoji) => ({ key: emoji, emoji }));

  return (
    <div
      role="img"
      aria-label={`${label} scene`}
      className={`grid ${isSmall ? "h-40 lg:h-52" : "h-72"} grid-cols-4 grid-rows-3 rounded-xl p-3 transition-colors duration-500 ${colour}`}
    >
      {items.map(({ key, emoji }, index) => {
        const square = SQUARES[index] - 1;
        return (
          // The key never changes for a picture, so React keeps earlier ones as they
          // are and only the new one plays its pop-in.
          <span
            key={key}
            className={`sticker-pop flex items-center justify-center leading-none ${isSmall ? "text-4xl" : "text-5xl"}`}
            style={{
              gridColumn: (square % 4) + 1,
              gridRow: Math.floor(square / 4) + 1,
            }}
          >
            {emoji}
          </span>
        );
      })}
    </div>
  );
}
