import { useState } from "react";

// The steps every quiz shares: answer, feedback, next, done.
export function useQuizRound(round) {
  const [index, setIndex] = useState(0);
  // "answering" | "feedback" | "done"
  const [phase, setPhase] = useState("answering");
  // Items to look at again at the end. Getting it right later keeps it here.
  const [toPractise, setToPractise] = useState([]);

  const current = round[index];
  const isLast = index === round.length - 1;

  function check(isCorrect) {
    if (!isCorrect && !toPractise.includes(current)) {
      setToPractise([...toPractise, current]);
    }
    setPhase("feedback");
  }

  function tryAgain() {
    setPhase("answering");
  }

  function goNext() {
    if (isLast) {
      setPhase("done");
      return;
    }
    setIndex(index + 1);
    setPhase("answering");
  }

  return { index, current, isLast, phase, toPractise, check, tryAgain, goNext };
}
