// The ids must match TOPIC_PLACES in server/main.py ("surprise" is a mix).
// The pictures fill the scene when a story has no stickers.
export const TOPICS = [
  { id: "jungle", label: "Jungle", colour: "bg-scene-jungle", pictures: ["🌳", "🌼", "🌴", "🦋"] },
  { id: "school", label: "School", colour: "bg-scene-school", pictures: ["🏫", "🎒", "✏️", "📚"] },
  { id: "space", label: "Space", colour: "bg-scene-space", pictures: ["🚀", "🌙", "⭐", "🪐"] },
  { id: "fair", label: "Village fair", colour: "bg-scene-fair", pictures: ["🎡", "🎈", "🎪", "🪁"] },
  { id: "surprise", label: "Surprise", colour: "bg-scene-surprise", pictures: ["🎁", "🌈", "✨", "🎈"] },
];
