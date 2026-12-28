import { useEffect, useRef, useState } from "react";
import { LANGUAGES } from "../i18n/index.js";

const RECORDING_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];
const MAX_RECORDING_MS = 25_000;

// The first voice loop test. Not linked from the app.
export default function VoiceTest() {
  const [language, setLanguage] = useState("hi-IN");
  const [phase, setPhase] = useState("ready");
  const [status, setStatus] = useState("Choose a language, then tap Bolo.");
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [audioSrc, setAudioSrc] = useState("");
  const [timings, setTimings] = useState(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const timeoutRef = useRef(null);
  const audioRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      window.clearTimeout(timeoutRef.current);
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!audioSrc || !audioRef.current) {
      return;
    }

    audioRef.current.play().catch(() => {
      if (mountedRef.current) {
        setPhase("ready");
        setStatus("Reply ready. Press Play to hear Chintu.");
      }
    });
  }, [audioSrc]);

  async function sendRecording(blob, selectedLanguage, startedAt) {
    setPhase("thinking");
    setStatus("Thinking...");
    try {
      const duration = Math.max(
        1,
        Math.min(MAX_RECORDING_MS, Date.now() - startedAt),
      );
      const response = await fetch(
        `/api/turn?language_code=${encodeURIComponent(selectedLanguage)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": blob.type,
            "X-Recording-Duration-Ms": String(duration),
          },
          body: blob,
        },
      );
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(result?.detail || `Server returned ${response.status}`);
      }
      if (!result) {
        throw new Error("The server returned an invalid response.");
      }
      if (!mountedRef.current) {
        return;
      }

      setTranscript(result.transcript);
      setTimings(result.timings_ms);
      if (result.retake) {
        setPhase("retake");
        setStatus("Dobara boliye");
        return;
      }

      setReply(result.reply);
      setAudioSrc(`data:audio/mpeg;base64,${result.audio_base64}`);
      setPhase("speaking");
      setStatus("Chintu is speaking...");
    } catch (error) {
      if (mountedRef.current) {
        setPhase("error");
        setStatus(`Network or service error: ${error.message}`);
      }
    }
  }

  async function startRecording() {
    setPhase("requesting");
    setStatus("Starting microphone...");
    setTranscript("");
    setReply("");
    setAudioSrc("");
    setTimings(null);

    let stream;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error("This browser does not support microphone recording.");
      }
      const mimeType = RECORDING_MIME_TYPES.find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) {
        throw new Error("This browser has no recording format Saaras accepts.");
      }

      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks = [];
      const selectedLanguage = language;
      const startedAt = Date.now();

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };
      recorder.onerror = () => {
        window.clearTimeout(timeoutRef.current);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        if (!mountedRef.current) {
          return;
        }
        setPhase("error");
        setStatus("Recording failed. Check microphone access and try again.");
      };
      recorder.onstop = () => {
        window.clearTimeout(timeoutRef.current);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        if (!mountedRef.current) {
          return;
        }
        const recording = new Blob(chunks, {
          type: recorder.mimeType || mimeType,
        });
        if (!recording.size) {
          setPhase("retake");
          setStatus("Dobara boliye");
          return;
        }
        void sendRecording(recording, selectedLanguage, startedAt);
      };

      recorder.start();
      recorderRef.current = recorder;
      setPhase("recording");
      setStatus("Recording... Press Stop or wait up to 25 seconds.");
      timeoutRef.current = window.setTimeout(() => {
        if (recorder.state === "recording") {
          recorder.stop();
        }
      }, MAX_RECORDING_MS);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (mountedRef.current) {
        setPhase("error");
        setStatus(`Could not start recording: ${error.message}`);
      }
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
  }

  const isLocked = ["requesting", "recording", "thinking", "speaking"].includes(
    phase,
  );

  return (
    <main>
      <h1>Samvaad Gurukul</h1>
      <label htmlFor="language">Language</label>{" "}
      <select
        id="language"
        value={language}
        disabled={isLocked}
        onChange={(event) => setLanguage(event.target.value)}
      >
        {LANGUAGES.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>
      <p>
        <button
          type="button"
          disabled={["requesting", "thinking", "speaking"].includes(phase)}
          aria-pressed={phase === "recording"}
          onClick={phase === "recording" ? stopRecording : startRecording}
        >
          {phase === "recording" ? "Stop" : "Bolo"}
        </button>
      </p>
      <p role="status" aria-live="polite">
        {status}
      </p>
      {transcript && (
        <section>
          <h2>You said</h2>
          <p>{transcript}</p>
        </section>
      )}
      {reply && (
        <section>
          <h2>Chintu</h2>
          <p>{reply}</p>
          <audio
            ref={audioRef}
            controls
            src={audioSrc}
            onPlay={() => {
              setPhase("speaking");
              setStatus("Chintu is speaking...");
            }}
            onPause={() => {
              if (!audioRef.current?.ended) {
                setPhase("ready");
                setStatus("Paused. You can listen again or tap Bolo.");
              }
            }}
            onEnded={() => {
              setPhase("ready");
              setStatus("Ready.");
            }}
            onError={() => {
              setPhase("ready");
              setStatus("Audio could not be played. Try Play again.");
            }}
          />
        </section>
      )}
      {timings && (
        <section>
          <h2>Service times</h2>
          <ul>
            <li>Saaras: {timings.saaras ?? "not called"} ms</li>
            <li>Chat: {timings.chat ?? "not called"} ms</li>
            <li>Bulbul: {timings.bulbul ?? "not called"} ms</li>
          </ul>
        </section>
      )}
    </main>
  );
}
