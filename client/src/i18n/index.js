import en from "./en.json";
import bn from "./bn.json";
import gu from "./gu.json";
import hi from "./hi.json";
import kn from "./kn.json";
import ml from "./ml.json";
import mr from "./mr.json";
import od from "./od.json";
import pa from "./pa.json";
import ta from "./ta.json";
import te from "./te.json";

export const LANGUAGES = [
  { code: "hi-IN", label: "हिन्दी" },
  { code: "en-IN", label: "English" },
  { code: "bn-IN", label: "বাংলা" },
  { code: "gu-IN", label: "ગુજરાતી" },
  { code: "kn-IN", label: "ಕನ್ನಡ" },
  { code: "ml-IN", label: "മലയാളം" },
  { code: "mr-IN", label: "मराठी" },
  { code: "od-IN", label: "ଓଡ଼ିଆ" },
  { code: "pa-IN", label: "ਪੰਜਾਬੀ" },
  { code: "ta-IN", label: "தமிழ்" },
  { code: "te-IN", label: "తెలుగు" },
];

const LINES = {
  "hi-IN": hi,
  "en-IN": en,
  "bn-IN": bn,
  "gu-IN": gu,
  "kn-IN": kn,
  "ml-IN": ml,
  "mr-IN": mr,
  "od-IN": od,
  "pa-IN": pa,
  "ta-IN": ta,
  "te-IN": te,
};

// Fills the {name} gap in one of Chintu's fixed lines.
export function getLine(language, key, values) {
  const lines = LINES[language] || en;
  const line = lines[key] || en[key];
  return line.replace(/\{(\w+)\}/g, (_, gap) => values[gap]);
}
