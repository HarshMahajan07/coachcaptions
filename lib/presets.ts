import type { AlignmentConfig } from "@tscaps/engine";

export type PresetId = "hormozi" | "luxury" | "storyteller";

export interface CaptionPreset {
  id: PresetId;
  name: string;
  blurb: string;
  sample: string;
  css: string;
  alignment: AlignmentConfig;
  inlineStyles: Record<string, string>;
  segment: {
    separators: string[];
    maxChars: number;
    minChars: number;
    scale: number;
  };
  lines: {
    maxLines: number;
    minLines: number;
    maxWidthRatio: number;
  };
}

const sharedWordLayout = `
.line { display: block; }
.word { display: inline-block; }
`;

export const PRESETS: CaptionPreset[] = [
  {
    id: "hormozi",
    name: "The Hormozi",
    blurb: "Bold uppercase. Yellow punch word. Fast reveal.",
    sample: "STOP SCROLLING",
    css: `
.segment {
  font-family: Impact, Haettenschweiler, "Arial Black", sans-serif;
  font-weight: 400;
  font-size: 7.4cqh;
  line-height: 0.95;
  letter-spacing: 0.01em;
  text-transform: uppercase;
  text-align: center;
  color: var(--tscaps-primary-color, #ffffff);
}
${sharedWordLayout}
.line + .line { margin-top: 0.06em; }
.word {
  margin: 0 0.07em;
  animation-name: hormozi-pop;
  animation-duration: 0.08s;
  animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
  animation-fill-mode: both;
  animation-delay: var(--on-word-being-narrated-starts, 0s);
}
.word-being-narrated { color: var(--tscaps-highlight-color, #ffe500); }
@keyframes hormozi-pop {
  0% { opacity: 0; transform: translateY(0.28em) scale(0.9); }
  100% { opacity: 1; transform: none; }
}
`,
    alignment: {
      verticalAlign: "center",
      verticalOffset: 0.56,
      horizontalAlign: "center",
      horizontalOffset: 0.5,
    },
    inlineStyles: {
      "--tscaps-primary-color": "#ffffff",
      "--tscaps-highlight-color": "#ffe500",
    },
    segment: { separators: [".", "?", "!", ","], maxChars: 16, minChars: 4, scale: 1 },
    lines: { maxLines: 2, minLines: 1, maxWidthRatio: 0.86 },
  },
  {
    id: "luxury",
    name: "Luxury Real Estate",
    blurb: "Elegant sans, white type, a quiet fade.",
    sample: "Just listed",
    css: `
.segment {
  font-family: "Segoe UI", "Avenir Next", "Century Gothic", sans-serif;
  font-weight: 500;
  font-size: 4.3cqh;
  letter-spacing: 0.06em;
  line-height: 1.28;
  text-align: center;
  color: var(--tscaps-primary-color, #ffffff);
  animation-name: luxury-fade;
  animation-duration: 0.48s;
  animation-timing-function: ease;
  animation-fill-mode: both;
  animation-delay: var(--on-segment-starts, 0s);
}
${sharedWordLayout}
.line + .line { margin-top: 0.18em; }
.word { margin: 0 0.16em; }
@keyframes luxury-fade {
  0% { opacity: 0; transform: translateY(0.4em); }
  100% { opacity: 1; transform: none; }
}
`,
    alignment: {
      verticalAlign: "center",
      verticalOffset: 0.72,
      horizontalAlign: "center",
      horizontalOffset: 0.5,
    },
    inlineStyles: {
      "--tscaps-primary-color": "#ffffff",
    },
    segment: { separators: [".", "?", "!"], maxChars: 34, minChars: 8, scale: 1 },
    lines: { maxLines: 2, minLines: 1, maxWidthRatio: 0.78 },
  },
  {
    id: "storyteller",
    name: "Storyteller",
    blurb: "Bottom third. The spoken line stays highlighted.",
    sample: "Here's what happened",
    css: `
.segment {
  font-family: "Segoe UI", Roboto, Helvetica, sans-serif;
  font-weight: 600;
  font-size: 4.7cqh;
  line-height: 1.22;
  text-align: center;
  color: #f8fafc;
}
${sharedWordLayout}
.line {
  display: inline-block;
  padding: 0.14em 0.42em 0.16em;
  border-radius: 0.4em;
}
.line + .line { margin-top: 0.16em; }
.line-being-narrated {
  background: rgba(255, 255, 255, 0.16);
}
.word { margin: 0 0.11em; }
.word-being-narrated {
  color: #ffffff;
}
`,
    alignment: {
      verticalAlign: "bottom",
      verticalOffset: 0.9,
      horizontalAlign: "center",
      horizontalOffset: 0.5,
    },
    inlineStyles: {},
    segment: { separators: [".", "?", "!"], maxChars: 78, minChars: 16, scale: 1 },
    lines: { maxLines: 2, minLines: 1, maxWidthRatio: 0.84 },
  },
];

export function presetById(id: PresetId): CaptionPreset {
  const preset = PRESETS.find((item) => item.id === id);
  if (!preset) throw new Error(`Unknown caption preset: ${id}`);
  return preset;
}
