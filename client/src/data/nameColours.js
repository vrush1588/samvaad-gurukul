// Each child keeps one colour in the circle and through the storybook.
const NAME_COLOURS = [
  "bg-primary-container text-on-primary-container",
  "bg-marigold-soft text-on-marigold-soft",
  "bg-mic-coral-soft text-on-secondary-container",
  "bg-success-container text-on-success-container",
  "bg-primary text-on-primary",
  "bg-marigold text-on-marigold-soft",
];

// The teacher can take the last turn, and is not in the list of children.
export function getNameColour(names, name) {
  const index = names.indexOf(name);
  if (index === -1) return "bg-surface-low text-on-surface";
  return NAME_COLOURS[index % NAME_COLOURS.length];
}
