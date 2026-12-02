import type { Document } from "@tscaps/engine";
import { documentFromWords, wordsFromDocument } from "@/lib/documentWords";
import { loadEngine } from "@/lib/engine";
import { layoutCaptions } from "@/lib/layoutCaptions";
import type { CaptionPreset } from "@/lib/presets";

export async function captionsFromSrt(video: File, srtText: string, preset: CaptionPreset): Promise<Document> {
  const trimmed = srtText.trim();
  if (!trimmed) throw new Error("That SRT file is empty.");
  const engine = await loadEngine();
  const raw = await new engine.SrtTranscriber(trimmed).transcribe(video);
  const words = await wordsFromDocument(raw);
  if (words.length === 0) throw new Error("That SRT didn't include any readable captions.");
  const flat = await documentFromWords(words);
  return layoutCaptions(video, flat, preset);
}
