import { useEffect, useRef, useState } from "react";
import { fetchBookQuiz } from "../api.js";
import chintuWaving from "../assets/winter-chintu.webp";
import chintuThinking from "../assets/winter-thinking.webp";
import ActionButton from "../components/ActionButton.jsx";
import BookQuizGame from "../components/BookQuizGame.jsx";
import SnowyHills from "../components/SnowyHills.jsx";
import SpeechProblem from "../components/SpeechProblem.jsx";
import SunoButton from "../components/SunoButton.jsx";
import { useSpeech } from "../hooks/useSpeech.js";
import { LANGUAGES } from "../i18n/index.js";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
// The server sends one of these codes when it cannot use the page.
const PROBLEMS = {
  "wrong-type": "Please choose a JPG or PNG photo, or a PDF.",
  "too-big": "This file is too big. Please choose one under 10 MB.",
  "too-many-pages": "This PDF has more than one page. Please choose a one-page PDF.",
  unreadable: "Chintu could not read this page. Try a clear, straight photo.",
  "not-suitable": "This page does not look right for a children's quiz. Try another.",
  "too-slow": "Reading took too long. Please try again.",
  "slow-down": "Chintu needs a short rest. Please try again in a few minutes.",
  "daily-limit": "Chintu has read enough for today. Please come back tomorrow.",
};
const OTHER_PROBLEM =
  "Chintu could not make a quiz. Please check that the page language is right, and try again.";

export default function BookQuiz({
  grade,
  language,
  samplePage,
  backLabel = "Back to Quiz Zone",
  onBack,
  onHome,
}) {
  // "upload" | "reading" | "check" | "summary" | "playing"
  const [phase, setPhase] = useState("upload");
  const [file, setFile] = useState(null);
  const [pageLanguage, setPageLanguage] = useState(language);
  const [problem, setProblem] = useState("");
  // { summary, questions: [{ question, answer, others, evidence }] }
  const [quiz, setQuiz] = useState(null);
  const [roundNumber, setRoundNumber] = useState(1);
  const speech = useSpeech(pageLanguage);
  const actionRef = useRef(null);

  // Leaving the screen cancels the reading.
  useEffect(() => {
    return () => actionRef.current?.abort();
  }, []);

  function chooseFile(event) {
    const chosen = event.target.files[0] ?? null;
    const isTooBig = chosen !== null && chosen.size > MAX_FILE_BYTES;
    setFile(isTooBig ? null : chosen);
    setProblem(isTooBig ? PROBLEMS["too-big"] : "");
  }

  async function readPage(fileToRead = file, action = new AbortController()) {
    actionRef.current = action;
    setProblem("");
    setPhase("reading");
    try {
      const result = await fetchBookQuiz({
        file: fileToRead,
        grade,
        language: pageLanguage,
        signal: action.signal,
      });
      if (action.signal.aborted) return;
      setQuiz(result);
      setPhase("check");
    } catch (error) {
      if (action.signal.aborted) return;
      console.error("Reading the page failed:", error);
      setProblem(PROBLEMS[error.message] ?? OTHER_PROBLEM);
      setPhase("upload");
    }
  }

  async function readSamplePage() {
    const action = new AbortController();
    actionRef.current = action;
    setProblem("");
    setPhase("reading");
    try {
      const response = await fetch(samplePage, { signal: action.signal });
      if (!response.ok) throw new Error(`Sample page returned ${response.status}`);
      const svg = await response.blob();
      const url = URL.createObjectURL(svg);
      let png;
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        canvas.getContext("2d").drawImage(image, 0, 0);
        png = await new Promise((resolve, reject) => {
          canvas.toBlob((result) => {
            if (result) resolve(result);
            else reject(new Error("Could not prepare the sample page image."));
          }, "image/png");
        });
      } finally {
        URL.revokeObjectURL(url);
      }
      if (action.signal.aborted) return;
      const sampleFile = new File([png], "sample-lesson.png", {
        type: "image/png",
      });
      setFile(sampleFile);
      await readPage(sampleFile, action);
    } catch (error) {
      if (action.signal.aborted) return;
      console.error("Loading the sample lesson page failed:", error);
      setProblem(OTHER_PROBLEM);
      setPhase("upload");
    }
  }

  useEffect(() => {
    if (samplePage) void readSamplePage();
  }, [samplePage]);

  function startAgain() {
    actionRef.current?.abort();
    setFile(null);
    setQuiz(null);
    setPhase("upload");
  }

  function removeQuestion(item) {
    setQuiz({ ...quiz, questions: quiz.questions.filter((q) => q !== item) });
  }

  function startQuiz() {
    speech.stop();
    setPhase("playing");
  }

  if (phase === "playing") {
    return (
      <BookQuizGame
        // A new key starts a fresh round with the same questions, for free.
        key={roundNumber}
        questions={quiz.questions}
        language={pageLanguage}
        onBack={onBack}
        onPlayAgain={() => setRoundNumber(roundNumber + 1)}
        onHome={onHome}
      />
    );
  }

  return (
    <div className="winter-sky flex min-h-screen flex-col font-winter">
      <SnowyHills />
      <header className="relative border-b border-snow-line bg-white/90">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-8 py-2">
          <h1 className="text-xl font-semibold">Book Page Quiz</h1>
          <ActionButton onClick={onBack}>{backLabel}</ActionButton>
        </div>
      </header>

      <main className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col items-center gap-6 px-8 py-6 md:flex-row md:items-start md:justify-center">
        {phase === "upload" && (
          <img
            src={chintuWaving}
            alt="Chintu the bear in winter clothes, waving in the snow"
            className="chintu-float h-44 w-44 shrink-0 rounded-2xl border-2 border-snow-line object-cover shadow-md md:mt-16 md:h-64 md:w-64"
          />
        )}
        <section className="winter-card flex w-full max-w-3xl flex-col gap-5 rounded-2xl border border-snow-line bg-white/90 p-8 shadow-sm">
          {phase === "upload" && (
            <>
              <h2 className="text-3xl font-bold text-primary">
                Show Chintu a page from your book
              </h2>
              <label className="flex flex-col gap-2 font-semibold">
                One photo or a one-page PDF
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={chooseFile}
                  className="cursor-pointer rounded-xl border-2 border-dashed border-outline-variant bg-surface-low p-6 font-normal"
                />
              </label>
              <label className="flex flex-col gap-2 font-semibold">
                Language of the page
                <select
                  value={pageLanguage}
                  onChange={(event) => setPageLanguage(event.target.value)}
                  className="min-h-14 cursor-pointer rounded-xl border-2 border-snow-line bg-white px-4"
                >
                  {LANGUAGES.map(({ code, label }) => (
                    <option key={code} value={code} lang={code}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <p className="rounded-xl bg-primary-container p-4 text-sm text-on-primary-container">
                <span aria-hidden="true">📖 </span>
                Use printed book pages only. Please don&rsquo;t upload names,
                faces or homework.
                <br />
                Sarvam AI reads the page and may keep it for up to 45 days.
              </p>
              {samplePage && (
                <button
                  type="button"
                  onClick={readSamplePage}
                  className="min-h-12 cursor-pointer rounded-full border-2 border-primary px-6 font-semibold text-primary hover:bg-primary-container"
                >
                  Try the sample lesson page
                </button>
              )}
              <p role="alert" className="font-semibold text-on-marigold-soft empty:hidden">
                {problem}
              </p>
              <button
                type="button"
                disabled={!file}
                onClick={() => readPage()}
                className="min-h-14 cursor-pointer rounded-full bg-primary px-8 font-semibold text-on-primary hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Read my page
              </button>
            </>
          )}

          {phase === "reading" && (
            <div role="status" className="flex flex-col items-center gap-5 text-center">
              <img src={chintuThinking} alt="" className="h-44 w-44 object-contain" />
              <h2 className="text-3xl font-bold text-primary">
                Chintu is reading your page...
              </h2>
              <p className="text-on-surface-variant">This can take up to a minute.</p>
              <ActionButton onClick={startAgain}>Cancel</ActionButton>
            </div>
          )}

          {phase === "check" && (
            <>
              <h2 className="text-3xl font-bold text-primary">
                Teacher or parent, please check
              </h2>
              <p lang={pageLanguage} className="rounded-xl bg-surface-low p-4 text-lg">
                {quiz.summary}
              </p>
              <ul className="flex flex-col gap-3">
                {quiz.questions.map((item) => (
                  <li
                    key={item.question}
                    className="flex items-center justify-between gap-4 rounded-xl border border-outline-variant p-4"
                  >
                    <div lang={pageLanguage}>
                      <p className="text-lg font-bold">{item.question}</p>
                      <p className="font-semibold text-primary">✓ {item.answer}</p>
                      <p className="text-on-surface-variant">
                        {item.others.join(" · ")}
                      </p>
                      <p className="text-sm text-on-surface-variant">
                        &ldquo;{item.evidence}&rdquo;
                      </p>
                    </div>
                    {quiz.questions.length > 1 && (
                      <ActionButton onClick={() => removeQuestion(item)}>
                        Remove
                      </ActionButton>
                    )}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap justify-end gap-4">
                <ActionButton onClick={startAgain}>Another page</ActionButton>
                <button
                  type="button"
                  onClick={() => setPhase("summary")}
                  className="min-h-14 cursor-pointer rounded-full bg-primary px-8 font-semibold text-on-primary hover:opacity-95"
                >
                  Looks good, start
                </button>
              </div>
            </>
          )}

          {phase === "summary" && (
            <>
              <h2 className="text-3xl font-bold text-primary">
                What this page says
              </h2>
              <p lang={pageLanguage} className="text-2xl leading-relaxed">
                {quiz.summary}
              </p>
              <SpeechProblem speech={speech} />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <SunoButton speech={speech} text={quiz.summary} />
                <button
                  type="button"
                  onClick={startQuiz}
                  className="min-h-14 cursor-pointer rounded-full bg-primary px-8 font-semibold text-on-primary hover:opacity-95"
                >
                  Start the quiz
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
