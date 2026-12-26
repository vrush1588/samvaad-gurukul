export const MIN_CHILDREN = 2;
export const MAX_CHILDREN = 6;

// The names as typed, without empty boxes or extra spaces.
export function getTeamNames(boxes) {
  return boxes
    .map((name) => name.normalize("NFC").trim().replace(/\s+/g, " "))
    .filter((name) => name !== "");
}

// What the teacher still has to fix, or "" when the team is ready.
export function findTeamProblem(names) {
  if (names.length < MIN_CHILDREN) {
    const missing = MIN_CHILDREN - names.length;
    return `Please add ${missing} more ${missing === 1 ? "name" : "names"}. A circle needs at least ${MIN_CHILDREN} children.`;
  }
  // Turns are matched to children by name, so every name must be different.
  const lowerNames = names.map((name) => name.toLowerCase());
  const repeated = names.find(
    (name, index) => lowerNames.indexOf(name.toLowerCase()) !== index,
  );
  if (repeated) {
    return `Two children are called ${repeated}. Add a letter to one, like "${repeated} K".`;
  }
  return "";
}
