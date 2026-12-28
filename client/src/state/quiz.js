import questions from "../data/quiz-questions.json";
import words from "../data/spelling-words.json";

const ROUND_SIZE = 10;

// Returns a mixed-up copy. The original list is not changed.
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A new round: ten random questions for this grade, with options mixed up.
export function makeOlympiadRound(grade) {
  const gradeQuestions = questions[String(grade)] ?? [];
  return shuffle(gradeQuestions)
    .slice(0, ROUND_SIZE)
    .map(({ question, answer, others }) => ({
      question,
      answer,
      options: shuffle([answer, ...others]),
    }));
}

// A new Spell Bee round: ten random words from this grade's bank.
export function makeSpellingRound(grade) {
  return shuffle(words[String(grade)] ?? []).slice(0, ROUND_SIZE);
}
