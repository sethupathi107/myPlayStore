import { Camera, Clapperboard, CodeXml, Gamepad2, GraduationCap, HeartPulse, Headphones, ListChecks, Map, MessagesSquare, Shapes, ShieldCheck, Wallet, Wrench } from "lucide-react";

const RULES = [
  { words: ["communic", "chat", "messag", "social", "mail"], Icon: MessagesSquare, hue: 205 },
  { words: ["develop", "code", "program", "terminal"], Icon: CodeXml, hue: 255 },
  { words: ["educat", "learn", "study", "school", "reference"], Icon: GraduationCap, hue: 42 },
  { words: ["financ", "money", "budget", "bank"], Icon: Wallet, hue: 150 },
  { words: ["game", "play", "puzzle"], Icon: Gamepad2, hue: 290 },
  { words: ["health", "fitness", "sport", "medic"], Icon: HeartPulse, hue: 350 },
  { words: ["map", "navigat", "travel", "weather"], Icon: Map, hue: 172 },
  { words: ["music", "audio", "podcast", "sound"], Icon: Headphones, hue: 320 },
  { words: ["photo", "camera", "image", "gallery"], Icon: Camera, hue: 22 },
  { words: ["productiv", "task", "note", "office"], Icon: ListChecks, hue: 222 },
  { words: ["secur", "privacy", "password", "auth"], Icon: ShieldCheck, hue: 160 },
  { words: ["util", "tool", "system", "file"], Icon: Wrench, hue: 235 },
  { words: ["video", "movie", "stream", "tv"], Icon: Clapperboard, hue: 0 },
];

export function getCategoryMeta(name) {
  const lower = String(name || "").toLowerCase();
  return RULES.find((rule) => rule.words.some((word) => lower.includes(word))) || { Icon: Shapes, hue: 200 };
}
