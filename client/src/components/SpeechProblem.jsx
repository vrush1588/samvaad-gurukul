export default function SpeechProblem({ speech }) {
  if (speech.status !== "error") return null;
  return (
    <p className="text-sm font-semibold text-on-marigold-soft">
      Awaaz nahi aayi. Phir se Suno dabao.
    </p>
  );
}
