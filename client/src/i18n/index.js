import en from "./en.json";
import gu from "./gu.json";
import hi from "./hi.json";
import kn from "./kn.json";
import mr from "./mr.json";
import pa from "./pa.json";
import ta from "./ta.json";

export const LANGUAGES = [
  { code: "hi-IN", label: "हिन्दी" },
  { code: "en-IN", label: "English" },
  { code: "gu-IN", label: "ગુજરાતી" },
  { code: "kn-IN", label: "ಕನ್ನಡ" },
  { code: "mr-IN", label: "मराठी" },
  { code: "pa-IN", label: "ਪੰਜਾਬੀ" },
  { code: "ta-IN", label: "தமிழ்" },
];

const LINES = {
  "hi-IN": hi,
  "en-IN": en,
  "gu-IN": gu,
  "kn-IN": kn,
  "mr-IN": mr,
  "pa-IN": pa,
  "ta-IN": ta,
};

// Fills the {name} gap in one of Chintu's fixed lines.
export function getLine(language, key, values) {
  const lines = LINES[language] || en;
  return lines[key].replace(/\{(\w+)\}/g, (_, gap) => values[gap]);
}
