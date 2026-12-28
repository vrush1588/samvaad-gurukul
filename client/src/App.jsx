import { useState } from "react";
import Home from "./screens/Home.jsx";
import BookQuiz from "./screens/BookQuiz.jsx";
import Quiz from "./screens/Quiz.jsx";
import SpellBee from "./screens/SpellBee.jsx";
import StoryCircle from "./screens/StoryCircle.jsx";
import TeamSetup from "./screens/TeamSetup.jsx";
import sampleLessonPage from "./assets/sample-lesson.svg";
import { MAX_CHILDREN, getTeamNames } from "./state/team.js";

export default function App() {
  // Which screen is showing: "home" | "team" | "story" | "quiz" | demo games
  const [screen, setScreen] = useState("home");
  // Kept here because more than one screen needs them.
  // In memory only, so a page refresh clears the names.
  const [grade, setGrade] = useState(3);
  const [language, setLanguage] = useState("hi-IN");
  const [teamName, setTeamName] = useState("");
  // One entry per box on the Team Setup screen. Empty boxes stay "".
  const [names, setNames] = useState(() => Array(MAX_CHILDREN).fill(""));
  const [isDemoStory, setIsDemoStory] = useState(false);
  const [spellBeeRound, setSpellBeeRound] = useState(1);

  function goHome() {
    setScreen("home");
    setIsDemoStory(false);
  }

  function tryStory() {
    setTeamName("Sample session");
    setNames(
      Array.from({ length: MAX_CHILDREN }, (_, index) =>
        index < 2 ? `Player ${index + 1}` : "",
      ),
    );
    setIsDemoStory(true);
    setScreen("story");
  }

  if (screen === "team") {
    return (
      <TeamSetup
        grade={grade}
        language={language}
        teamName={teamName}
        names={names}
        onTeamNameChange={setTeamName}
        onNamesChange={setNames}
        onBack={goHome}
        onStart={() => setScreen("story")}
      />
    );
  }

  if (screen === "spellbee") {
    return (
      <SpellBee
        key={spellBeeRound}
        grade={grade}
        language={language}
        backLabel="Back to Home"
        onBack={goHome}
        onPlayAgain={() => setSpellBeeRound((round) => round + 1)}
        onHome={goHome}
      />
    );
  }

  if (screen === "book-demo") {
    return (
      <BookQuiz
        grade={grade}
        language={language}
        samplePage={sampleLessonPage}
        backLabel="Back to Home"
        onBack={goHome}
        onHome={goHome}
      />
    );
  }

  if (screen === "story") {
    return (
      <StoryCircle
        teamName={teamName.trim()}
        names={getTeamNames(names)}
        grade={grade}
        language={language}
        rounds={isDemoStory ? 1 : undefined}
        initialTopic={isDemoStory ? "jungle" : undefined}
        autoStart={isDemoStory}
        onChangeTeam={() => {
          setIsDemoStory(false);
          setScreen("team");
        }}
        onHome={goHome}
      />
    );
  }

  if (screen === "quiz") {
    return (
      <Quiz
        grade={grade}
        language={language}
        onHome={goHome}
      />
    );
  }

  return (
    <Home
      grade={grade}
      language={language}
      onGradeChange={setGrade}
      onLanguageChange={setLanguage}
      onStoryCircle={() => {
        setIsDemoStory(false);
        setTeamName("");
        setNames(Array(MAX_CHILDREN).fill(""));
        setScreen("team");
      }}
      onQuizZone={() => setScreen("quiz")}
      onTryStory={tryStory}
      onTrySpellBee={() => setScreen("spellbee")}
      onTryBookQuiz={() => setScreen("book-demo")}
    />
  );
}
