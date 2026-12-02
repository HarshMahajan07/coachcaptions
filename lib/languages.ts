export interface CaptionLanguage {
  /** Whisper language code. Empty string means auto-detect. */
  id: string;
  label: string;
}

/** Shown as one-tap chips. The full list lives in the menu. */
export const POPULAR_LANGUAGE_IDS = ["", "en", "es", "hi", "pt", "ar", "fr"] as const;

export const LANGUAGES: CaptionLanguage[] = [
  { id: "", label: "Auto-detect" },
  { id: "en", label: "English" },
  { id: "es", label: "Spanish" },
  { id: "hi", label: "Hindi" },
  { id: "pt", label: "Portuguese" },
  { id: "ar", label: "Arabic" },
  { id: "fr", label: "French" },
  { id: "de", label: "German" },
  { id: "zh", label: "Chinese" },
  { id: "ja", label: "Japanese" },
  { id: "ko", label: "Korean" },
  { id: "it", label: "Italian" },
  { id: "tr", label: "Turkish" },
  { id: "ru", label: "Russian" },
  { id: "id", label: "Indonesian" },
  { id: "vi", label: "Vietnamese" },
  { id: "th", label: "Thai" },
  { id: "pl", label: "Polish" },
  { id: "nl", label: "Dutch" },
  { id: "ur", label: "Urdu" },
  { id: "bn", label: "Bengali" },
  { id: "ta", label: "Tamil" },
  { id: "te", label: "Telugu" },
  { id: "pa", label: "Punjabi" },
  { id: "mr", label: "Marathi" },
  { id: "gu", label: "Gujarati" },
  { id: "ml", label: "Malayalam" },
  { id: "kn", label: "Kannada" },
  { id: "ms", label: "Malay" },
  { id: "sw", label: "Swahili" },
  { id: "he", label: "Hebrew" },
  { id: "fa", label: "Persian" },
  { id: "el", label: "Greek" },
  { id: "sv", label: "Swedish" },
  { id: "no", label: "Norwegian" },
  { id: "da", label: "Danish" },
  { id: "fi", label: "Finnish" },
  { id: "uk", label: "Ukrainian" },
  { id: "ro", label: "Romanian" },
  { id: "cs", label: "Czech" },
  { id: "hu", label: "Hungarian" },
  { id: "tl", label: "Filipino" },
];

export function languageLabel(id: string): string {
  return LANGUAGES.find((language) => language.id === id)?.label ?? "Auto-detect";
}
