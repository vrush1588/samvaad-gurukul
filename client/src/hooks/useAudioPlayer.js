import { useEffect, useRef } from "react";

export function useAudioPlayer() {
  // A ref remembers the audio element between redraws without causing one.
  const audioRef = useRef(null);

  // The returned function runs when the screen goes away: stop talking.
  useEffect(() => {
    return () => audioRef.current?.pause();
  }, []);

  // Resolves when the audio finishes. Rejects if it cannot be played.
  // After stop() it does neither, so the caller simply never continues.
  function play(src) {
    stop();
    const audio = new Audio(src);
    audioRef.current = audio;

    return new Promise((resolve, reject) => {
      audio.onended = resolve;
      audio.onerror = () => reject(new Error("Audio could not be played."));
      audio.play().catch(reject);
    });
  }

  function pause() {
    audioRef.current?.pause();
  }

  // Carries on from where pause() stopped.
  function resume() {
    return audioRef.current?.play();
  }

  function stop() {
    audioRef.current?.pause();
    audioRef.current = null;
  }

  return { play, pause, resume, stop };
}
