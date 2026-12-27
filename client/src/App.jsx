import { useState } from "react";
import Home from "./screens/Home.jsx";
import Quiz from "./screens/Quiz.jsx";
import StoryCircle from "./screens/StoryCircle.jsx";
import TeamSetup from "./screens/TeamSetup.jsx";
import { MAX_CHILDREN, getTeamNames } from "./state/team.js";

export default function App() {
  // Which screen is showing: "home" | "team" | "story" | "quiz"
  const [screen, setScreen] = useState("home");
  // Kept here because more than one screen needs them.
  // In memory only, so a page refresh clears the names.
  const [grade, setGrade] = useState(3);
  const [language, setLanguage] = useState("hi-IN");
  const [teamName, setTeamName] = useState("");
  // One entry per box on the Team Setup screen. Empty boxes stay "".
  const [names, setNames] = useState(() => Array(MAX_CHILDREN).fill(""));

  if (screen === "team") {
    return (
      <TeamSetup
        grade={grade}
        language={language}
        teamName={teamName}
        names={names}
        onTeamNameChange={setTeamName}
        onNamesChange={setNames}
        onBack={() => setScreen("home")}
        onStart={() => setScreen("story")}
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
        onChangeTeam={() => setScreen("team")}
        onHome={() => setScreen("home")}
      />
    );
  }

  if (screen === "quiz") {
    return (
      <Quiz
        grade={grade}
        language={language}
        onHome={() => setScreen("home")}
      />
    );
  }

  return (
    <Home
      grade={grade}
      language={language}
      onGradeChange={setGrade}
      onLanguageChange={setLanguage}
      onStoryCircle={() => setScreen("team")}
      onQuizZone={() => setScreen("quiz")}
    />
  );
}
