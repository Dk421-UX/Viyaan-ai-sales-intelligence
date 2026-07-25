import type { SupportedConversationLanguage } from "./conversation-intelligence.types.js";

const tamilUnicodeRegex = /[\u0B80-\u0BFF]/;
const tanglishTokens = [
  "enna",
  "venum",
  "iruka",
  "illa",
  "seri",
  "paakalaam",
  "site ku",
  "budget evlo",
  "advance",
  "booking pannalaam",
  "veedu",
  "plot",
  "villa"
];

export class LanguageDetector {
  detect(transcript: string): SupportedConversationLanguage {
    const lower = transcript.toLowerCase();
    const hasTamil = tamilUnicodeRegex.test(transcript);
    const hasLatin = /[a-z]/i.test(transcript);
    const hasTanglish = tanglishTokens.some((token) => lower.includes(token));

    if (hasTamil && hasLatin) return "mixed";
    if (hasTamil) return "ta";
    if (hasTanglish) return "tanglish";
    if (hasLatin) return "en";
    return "unknown";
  }
}
