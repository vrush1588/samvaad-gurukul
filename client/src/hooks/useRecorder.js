import { useEffect, useRef } from "react";
import { createVoiceDetector } from "../state/voice.js";

const MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];
const MAX_RECORDING_MS = 25_000;
const CHECK_LEVEL_MS = 50;

function turnMicOff(stream) {
  stream.getTracks().forEach((track) => track.stop());
}

// Measures how loud the mic is, and says when the child has finished
// ("silence") or never began ("no-voice"). Returns a function to stop it.
function watchVoice(stream, detector, onEnd) {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  context.resume();
  const samples = new Float32Array(analyser.fftSize);
  const timer = setInterval(() => {
    if (context.state !== "running") return;
    analyser.getFloatTimeDomainData(samples);
    const total = samples.reduce((sum, sample) => sum + sample * sample, 0);
    const level = Math.sqrt(total / samples.length);
    const result = detector.update(level, context.currentTime * 1000);
    if (result === "done") onEnd("silence");
    if (result === "no-voice") onEnd("no-voice");
  }, CHECK_LEVEL_MS);

  return () => {
    clearInterval(timer);
    if (context.state !== "closed") context.close();
  };
}

export function useRecorder() {
  const recorderRef = useRef(null);
  const finishedRef = useRef(null);
  const timerRef = useRef(null);
  const stopWatchingRef = useRef(null);
  const endedByRef = useRef(null);
  const mountedRef = useRef(true);

  // If the screen goes away while recording, throw the audio away
  // and turn the microphone off.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancel();
    };
  }, []);

  // Resolves once the microphone is really on. Rejects if it is not allowed,
  // or if the signal was aborted while waiting for permission.
  async function start(signal) {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      throw new Error("This browser does not support recording.");
    }
    const mimeType = MIME_TYPES.find((type) =>
      MediaRecorder.isTypeSupported(type),
    );
    if (!mimeType) throw new Error("No supported recording format.");

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!mountedRef.current || signal?.aborted) {
      turnMicOff(stream);
      throw new Error("Recording was cancelled.");
    }

    try {
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks = [];
      const detector = createVoiceDetector();
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.start();
      const startedAt = Date.now();
      timerRef.current = setTimeout(() => finish("limit"), MAX_RECORDING_MS);

      recorderRef.current = recorder;
      finishedRef.current = new Promise((resolve, reject) => {
        recorder.onstop = () => {
          stopTimers();
          turnMicOff(stream);
          resolve({
            blob: new Blob(chunks, { type: recorder.mimeType || mimeType }),
            durationMs: Math.min(Date.now() - startedAt, MAX_RECORDING_MS),
            endedBy: endedByRef.current,
            isBrief: detector.isBrief(),
          });
        };
        recorder.onerror = () => {
          stopTimers();
          turnMicOff(stream);
          reject(new Error("Recording failed."));
        };
      });
      stopWatchingRef.current = watchVoice(stream, detector, finish);
    } catch (error) {
      cancel();
      turnMicOff(stream);
      throw error;
    }
  }

  function stopTimers() {
    clearTimeout(timerRef.current);
    stopWatchingRef.current?.();
    stopWatchingRef.current = null;
  }

  function finish(endedBy) {
    if (recorderRef.current?.state !== "recording") return;
    endedByRef.current = endedBy;
    recorderRef.current.stop();
  }

  // The child or teacher tapped the mic button to end the turn.
  function stop() {
    finish("tap");
  }

  // Stops and throws the audio away. waitForStop() then never resolves.
  function cancel() {
    stopTimers();
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") {
      recorder.onstop = null;
      recorder.stop();
      turnMicOff(recorder.stream);
    }
  }

  // Resolves with { blob, durationMs, endedBy, isBrief } when it ends.
  // isBrief: so little sound that it may only have been a noise.
  // endedBy: "silence" | "no-voice" | "tap" | "limit".
  function waitForStop() {
    return finishedRef.current;
  }

  return { start, stop, cancel, waitForStop };
}
