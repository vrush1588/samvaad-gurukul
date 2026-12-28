import { useEffect, useRef, useState } from "react";
import { fetchSpeech } from "../api.js";
import { useAudioPlayer } from "./useAudioPlayer.js";

// Reads any text aloud. status: "idle" | "loading" | "playing" | "error"
export function useSpeech(language) {
  const [status, setStatus] = useState("idle");
  // What is being read, so only the button that was pressed changes.
  const [spokenText, setSpokenText] = useState("");
  const player = useAudioPlayer();
  const actionRef = useRef(null);
  // Voices already fetched, so listening again is instant.
  const savedRef = useRef(new Map());

  useEffect(() => {
    return () => actionRef.current?.abort();
  }, []);

  function stop() {
    actionRef.current?.abort();
    player.stop();
    setStatus("idle");
  }

  async function playAudio(src, text) {
    actionRef.current?.abort();
    player.stop();
    const action = new AbortController();
    actionRef.current = action;
    setSpokenText(text);
    setStatus("playing");
    try {
      await player.play(src);
      if (!action.signal.aborted) setStatus("idle");
    } catch (error) {
      if (action.signal.aborted) return;
      console.error("Reading aloud failed:", error);
      setStatus("error");
    }
  }

  async function say(text) {
    actionRef.current?.abort();
    player.stop();
    const action = new AbortController();
    actionRef.current = action;
    setSpokenText(text);
    try {
      let audioBase64 = savedRef.current.get(text);
      if (!audioBase64) {
        setStatus("loading");
        audioBase64 = await fetchSpeech(text, language, action.signal);
        if (action.signal.aborted) return;
        savedRef.current.set(text, audioBase64);
      }
      setStatus("playing");
      await player.play(`data:audio/mpeg;base64,${audioBase64}`);
      if (!action.signal.aborted) setStatus("idle");
    } catch (error) {
      if (action.signal.aborted) return;
      console.error("Reading aloud failed:", error);
      setStatus("error");
    }
  }

  return { status, spokenText, say, playAudio, stop };
}
