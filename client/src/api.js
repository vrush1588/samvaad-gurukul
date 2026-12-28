// Every request to our own server lives here. The server is the only one
// that talks to Sarvam.

async function postJson(url, body, signal) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const error = new Error(`Server returned ${response.status}`);
    // 429 means a usage limit was reached.
    error.isLimit = response.status === 429;
    throw error;
  }
  return response.json();
}

// JSON can only hold text, so the recording is turned into base64 text.
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",").pop());
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// grade is optional: Chintu speaks slower for LKG and UKG.
export async function fetchSpeech(text, language, signal, grade) {
  const result = await postJson(
    "/api/speak",
    { text, language_code: language, grade },
    signal,
  );
  return result.audio_base64;
}

// Asks for a new story. Returns { opening, question, sticker, audio_base64 }.
export function fetchStart({ language, grade, topic, firstName, signal }) {
  return postJson(
    "/api/start",
    { language, grade, topic, first_name: firstName },
    signal,
  );
}

export async function sendTurn({
  recording,
  language,
  opening,
  stickers,
  name,
  grade,
  history,
  round,
  rounds,
  nextTurn,
  signal,
}) {
  const body = {
    name,
    grade,
    opening: opening.sentence,
    opening_question: opening.question,
    stickers,
    history,
    round,
    total_rounds: rounds ?? 2,
    // nextTurn is null on the last turn: { name, round, isExtra }
    is_last_turn: nextTurn === null,
    next_name: nextTurn?.name,
    next_round: nextTurn?.round,
    next_is_extra: nextTurn?.isExtra,
    audio_base64: await blobToBase64(recording.blob),
    audio_type: recording.blob.type,
    duration_ms: recording.durationMs,
  };
  return postJson(`/api/turn?language_code=${language}`, body, signal);
}

// Two ideas for a child. Returns { ideas: [{ text, emoji }, ...], choice },
// where choice is both ideas as one line to speak.
export function fetchIdeas({ language, grade, opening, question, history, signal }) {
  return postJson(
    `/api/ideas?language_code=${language}`,
    { grade, opening: opening.sentence, question, history },
    signal,
  );
}

// Ends a story whose last turn was a Pass, so there is no recording to send.
export function fetchEnding({ language, grade, opening, history, signal }) {
  return postJson(
    `/api/ending?language_code=${language}`,
    { grade, opening: opening.sentence, history },
    signal,
  );
}

// Reads one book page. Returns { summary, questions }. The error's message is
// the server's short code, such as "unreadable".
export async function fetchBookQuiz({ file, grade, language, signal }) {
  const query = new URLSearchParams({ grade, language_code: language });
  const response = await fetch(`/api/book-quiz?${query}`, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
    signal,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(String(result.detail ?? response.status));
  return result;
}
