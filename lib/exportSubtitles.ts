import type { Document } from "@tscaps/engine";
import { wordsFromDocument, type CaptionWord } from "@/lib/documentWords";

/**
 * Serialize caption words to SRT / VTT.
 * Uses word timings grouped by gaps to form cues.
 */
function pad(num: number, len = 2) {
  return String(num).padStart(len, "0");
}

function srtTime(seconds: number) {
  const s = Math.max(0, seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(sec)},${pad(ms, 3)}`;
}

function vttTime(seconds: number) {
  const s = Math.max(0, seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const ms = Math.floor((s % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(sec)}.${pad(ms, 3)}`;
}

interface Cue {
  start: number;
  end: number;
  text: string;
}

function groupCues(words: CaptionWord[]): Cue[] {
  if (!words.length) return [];
  const cues: Cue[] = [];
  let current: CaptionWord[] = [words[0]];
  const flush = () => {
    if (!current.length) return;
    cues.push({
      start: current[0].start,
      end: current[current.length - 1].end,
      text: current.map((w) => w.text).join(" "),
    });
    current = [];
  };
  for (let i = 1; i < words.length; i++) {
    const prev = words[i - 1];
    const next = words[i];
    const gap = next.start - prev.end;
    const chars = current.reduce((n, w) => n + w.text.length + 1, 0);
    if (gap > 0.6 || chars > 84 || current.length >= 12) {
      flush();
    }
    current.push(next);
  }
  flush();
  return cues;
}

export async function documentToSrt(document: Document): Promise<string> {
  const words = await wordsFromDocument(document);
  const cues = groupCues(words);
  if (!cues.length) throw new Error("No captions to export yet.");
  return cues
    .map((cue, i) => `${i + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text}`)
    .join("\n\n") + "\n";
}

export async function documentToVtt(document: Document): Promise<string> {
  const words = await wordsFromDocument(document);
  const cues = groupCues(words);
  if (!cues.length) throw new Error("No captions to export yet.");
  return (
    "WEBVTT\n\n" +
    cues.map((cue) => `${vttTime(cue.start)} --> ${vttTime(cue.end)}\n${cue.text}`).join("\n\n") +
    "\n"
  );
}

export function downloadText(filename: string, text: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
