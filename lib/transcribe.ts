import type { AudioDecoder } from "@tscaps/engine";
import type { Document } from "@tscaps/engine";
import { loadEngine, yieldToMain } from "@/lib/engine";
import { documentFromWords, wordsFromDocument } from "@/lib/documentWords";

export interface TranscribeProgress {
  phase: "audio" | "model" | "listening";
  /** 0 to 1 when the engine reports it. */
  ratio: number | null;
}

/**
 * Segmented Web Audio decode runs through async `decodeAudioData` calls.
 * Each segment returns to the event loop before the next one starts, so the
 * spinner can paint while PCM is extracted. Whisper itself stays inside
 * `@tscaps/engine` and prefers WebGPU when the browser has it.
 */
class YieldingWebAudioDecoder implements AudioDecoder {
  constructor(
    private readonly inner: AudioDecoder,
    private readonly onAudioProgress: (ratio: number) => void,
  ) {}

  async decode(
    audio: Blob,
    targetSampleRate: number,
    onProgress?: (progress: number) => void,
  ): Promise<Float32Array> {
    await yieldToMain();
    return this.inner.decode(audio, targetSampleRate, (progress) => {
      this.onAudioProgress(progress);
      onProgress?.(progress);
    });
  }
}

export async function transcribeVideo(
  file: File,
  onProgress: (progress: TranscribeProgress) => void,
  language?: string | null,
): Promise<Document> {
  onProgress({ phase: "audio", ratio: 0 });
  await yieldToMain();

  const engine = await loadEngine();
  const decoder = new YieldingWebAudioDecoder(new engine.WebAudioAudioDecoder(8), (ratio) => {
    onProgress({ phase: "audio", ratio });
  });
  const transcriber = new engine.WhisperTranscriber(decoder, {
    model: "base",
    device: "auto",
  });

  transcriber.onProgress = (event) => {
    if (event.stage === "loading") {
      onProgress({ phase: "model", ratio: event.progress });
      return;
    }
    onProgress({ phase: "listening", ratio: event.progress ?? null });
  };

  const raw = await transcriber.transcribe(file, language ? { language } : undefined);
  const words = await wordsFromDocument(raw);
  if (words.length === 0) {
    throw new Error("No speech detected in that clip.");
  }
  return documentFromWords(words);
}
