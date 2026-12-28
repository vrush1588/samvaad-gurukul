function shuffle(list) {
  return list
    .map((item) => ({ item, order: Math.random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ item }) => item);
}

// A new round from the checked questions, with everything mixed up.
export function makeBookRound(questions) {
  return shuffle(questions).map(({ question, answer, others }) => ({
    question,
    answer,
    options: shuffle([answer, ...others]),
  }));
}
