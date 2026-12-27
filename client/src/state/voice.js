// Decides, from how loud the mic is, when a child starts and stops talking.
// Only loudness numbers are used here, never the sound itself.

// How long a child must be quiet before their turn ends. Children stop to
// think, so this is long. Tapping the mic ends the turn at once.
const SILENCE_MS = 5_000;
// Less sound than this may only have been a noise.
const SHORT_VOICE_MS = 600;
// The mic may still catch the end of Chintu's own voice just after it opens.
const SETTLE_MS = 400;
// How long to wait for a child who has not said anything yet.
const NO_VOICE_MS = 8_000;
// A cough or a knock is shorter than this.
const MIN_VOICE_MS = 200;
// Room noise is judged from the latest seconds only.
const ROOM_MS = 8_000;
// A voice is at least this many times louder than the room.
const VOICE_TIMES_ROOM = 2;
const MIN_THRESHOLD = 0.008;
const MAX_THRESHOLD = 0.08;

// Talking has tiny gaps, so even while a child talks, the quietest moments
// show how loud the room itself is.
function getThreshold(moments, now) {
  const levels = moments
    .filter((moment) => now - moment.time <= ROOM_MS)
    .map((moment) => moment.level)
    .sort((a, b) => a - b);
  const room = levels[Math.floor(levels.length * 0.1)];
  return Math.min(Math.max(room * VOICE_TIMES_ROOM, MIN_THRESHOLD), MAX_THRESHOLD);
}

// When the latest talking was (null if none), and how much there was in all.
function findVoice(moments, threshold) {
  let voiceMs = 0;
  let totalMs = 0;
  let lastVoiceAt = null;
  for (const { time, ms, level } of moments) {
    if (time < SETTLE_MS) continue;
    if (level > threshold) {
      totalMs += ms;
      voiceMs = Math.min(voiceMs + ms, MIN_VOICE_MS);
      if (voiceMs >= MIN_VOICE_MS) lastVoiceAt = time;
    } else {
      voiceMs = Math.max(0, voiceMs - ms);
    }
  }
  return { lastVoiceAt, totalMs };
}

export function createVoiceDetector() {
  const moments = [];
  let lastLevels = [];
  let lastTime = 0;
  let heardMs = 0;

  // level: 0 (silent) to 1. time: milliseconds since the mic opened.
  // Returns "waiting" | "talking" | "done" | "no-voice".
  function update(level, time) {
    // The middle one of three levels, so a single click is ignored.
    lastLevels = [...lastLevels, level].slice(-3);
    const middle = [...lastLevels].sort((a, b) => a - b)[lastLevels.length >> 1];
    moments.push({ time, ms: Math.min(time - lastTime, 200), level: middle });
    lastTime = time;

    const { lastVoiceAt, totalMs } = findVoice(
      moments,
      getThreshold(moments, time),
    );
    heardMs = totalMs;
    if (lastVoiceAt !== null) {
      return time - lastVoiceAt >= SILENCE_MS ? "done" : "talking";
    }
    return time >= NO_VOICE_MS ? "no-voice" : "waiting";
  }

  // True if there was so little sound that it may only have been a noise.
  function isBrief() {
    return heardMs < SHORT_VOICE_MS;
  }

  return { update, isBrief };
}
