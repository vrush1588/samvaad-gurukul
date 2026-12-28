export const ROUNDS = 2;

// Code decides whose turn it is, never the AI. A "step" is one used turn.
// After all rounds, each child who passed gets one extra chance.
// Returns null when every turn is used and the story can end.
export function getTurn(step, childCount, passed, rounds = ROUNDS) {
  const roundTurns = rounds * childCount;
  if (step < roundTurns) {
    return {
      childIndex: step % childCount,
      round: Math.floor(step / childCount) + 1,
      isExtra: false,
    };
  }
  const childIndex = passed[step - roundTurns];
  if (childIndex === undefined) return null;
  return { childIndex, round: rounds, isExtra: true };
}

// Passing twice still gives only one extra chance, and so does passing on it.
export function addPassed(passed, { childIndex, isExtra }) {
  if (isExtra || passed.includes(childIndex)) return passed;
  return [...passed, childIndex];
}

// After a teacher alert, that child is not called back for an extra chance.
export function removePassed(passed, { childIndex, isExtra }) {
  if (isExtra) return passed;
  return passed.filter((index) => index !== childIndex);
}
