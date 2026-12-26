import questions from "../data/quiz-questions.json";
import words from "../data/spelling-words.json";

// Returns a mixed-up copy. The original list is not changed.
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// A new round: this grade's questions, with questions and options mixed up.
export function makeOlympiadRound(grade) {
  const gradeQuestions = questions.filter((item) => item.grade === grade);
  return shuffle(gradeQuestions).map(({ question, answer, others }) => ({
    question,
    answer,
    options: shuffle([answer, ...others]),
  }));
}

// A new Spell Bee round: this grade's words, mixed up.
export function makeSpellingRound(grade) {
  return shuffle(words.filter((item) => item.grade === grade));
}
