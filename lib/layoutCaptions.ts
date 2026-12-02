import type { Document } from "@tscaps/engine";
import { loadEngine, yieldToMain } from "@/lib/engine";
import type { CaptionPreset } from "@/lib/presets";

type EngineModule = typeof import("@tscaps/engine");

export function buildPipeline(
  engine: EngineModule,
  video: Blob,
  document: Document,
  preset: CaptionPreset,
  resolution: { width: number; height: number } = { width: 1080, height: 1920 },
) {
  return new engine.RenderPipelineBuilder()
    .withInputVideo(video)
    .withTranscriber(new engine.PassthroughTranscriber(document))
    .withCss(preset.css)
    .withAlignment(preset.alignment)
    .withInlineStyles(preset.inlineStyles)
    .withDefaultSegmentSplitterConfig(preset.segment)
    .withDefaultLineSplitterConfig(preset.lines)
    .withOutputFormat("mp4")
    .withOutputResolution(resolution.width, resolution.height)
    .withQuality("high")
    .build();
}

export async function layoutCaptions(video: Blob, source: Document, preset: CaptionPreset): Promise<Document> {
  await yieldToMain();
  const engine = await loadEngine();
  const pipeline = buildPipeline(engine, video, source, preset);
  pipeline.setDocument(source);
  pipeline.runSegmentSplittingStep();
  await pipeline.runSemanticTaggingStep();
  pipeline.runEffectsStep();
  await pipeline.runLineSplittingStep();
  pipeline.runStructuralTaggingStep();
  const laidOut = pipeline.getDocument();
  if (!laidOut) throw new Error("Caption layout did not produce a transcript.");
  return laidOut;
}
