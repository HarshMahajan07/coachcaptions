import type { Document } from "@tscaps/engine";
import { loadEngine } from "@/lib/engine";
import { fitToVerticalReel } from "@/lib/fitToVerticalReel";
import { buildPipeline } from "@/lib/layoutCaptions";
import type { CaptionPreset } from "@/lib/presets";

export type FrameMode = "original" | "reel";

export function exportSize(width: number, height: number, mode: FrameMode): { width: number; height: number } {
  if (mode === "reel") return { width: 1080, height: 1920 };
  const scale = Math.min(1, 1920 / Math.max(width, height));
  return { width: even(width * scale), height: even(height * scale) };
}

export async function exportReel(
  file: File,
  document: Document,
  preset: CaptionPreset,
  frame: { width: number; height: number; mode: FrameMode },
  onProgress: (percent: number) => void,
): Promise<Blob> {
  onProgress(1);
  const source =
    frame.mode === "reel"
      ? await fitToVerticalReel(file, (ratio) => {
          onProgress(Math.max(1, Math.round(ratio * 12)));
        })
      : file;

  const engine = await loadEngine();
  const pipeline = buildPipeline(engine, source, document, preset, exportSize(frame.width, frame.height, frame.mode));
  pipeline.setDocument(document);
  const result = await pipeline.runRenderingStep((event) => {
    if (event.stage !== "rendering") return;
    onProgress(12 + Math.round(event.inner.percent * 0.88));
  });

  if (!result.blob) throw new Error("Export finished without a video file.");
  onProgress(100);
  return result.blob;
}

function even(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
