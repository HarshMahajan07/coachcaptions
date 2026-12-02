export type OutputContainer = "mp4" | "webm" | "mov" | "wav" | "mp3" | "ogg" | "flac";

type EngineVideo = import("mediabunny").ConversionVideoOptions;
type EngineAudio = import("mediabunny").ConversionAudioOptions;

export async function convertFile(options: {
  file: File;
  container: OutputContainer;
  video?: EngineVideo;
  audio?: EngineAudio;
  trim?: { start?: number; end?: number };
  onProgress?: (ratio: number) => void;
}): Promise<Blob> {
  const {
    ALL_FORMATS,
    BlobSource,
    BufferTarget,
    Conversion,
    FlacOutputFormat,
    Input,
    MovOutputFormat,
    Mp3OutputFormat,
    Mp4OutputFormat,
    OggOutputFormat,
    Output,
    WavOutputFormat,
    WebMOutputFormat,
  } = await import("mediabunny");

  const input = new Input({
    source: new BlobSource(options.file),
    formats: ALL_FORMATS,
  });
  const target = new BufferTarget();
  const format =
    options.container === "webm"
      ? new WebMOutputFormat()
      : options.container === "mov"
        ? new MovOutputFormat({ fastStart: "in-memory" })
        : options.container === "wav"
          ? new WavOutputFormat()
          : options.container === "mp3"
            ? new Mp3OutputFormat()
            : options.container === "ogg"
              ? new OggOutputFormat()
              : options.container === "flac"
                ? new FlacOutputFormat()
                : new Mp4OutputFormat({ fastStart: "in-memory" });
  const output = new Output({ format, target });

  try {
    const conversion = await Conversion.init({
      input,
      output,
      video: options.video,
      audio: options.audio,
      trim: options.trim,
      showWarnings: false,
    });
    if (!conversion.isValid) {
      const reason = conversion.discardedTracks[0]?.reason ?? "unsupported";
      throw new Error(`This file can't be processed (${reason}). Try an MP4 or MOV.`);
    }
    conversion.onProgress = (progress) => options.onProgress?.(progress);
    await conversion.execute();
  } finally {
    input.dispose();
  }

  if (!target.buffer) throw new Error("The export finished empty.");
  const type =
    options.container === "webm"
      ? "video/webm"
      : options.container === "mov"
        ? "video/quicktime"
        : options.container === "wav"
          ? "audio/wav"
          : options.container === "mp3"
            ? "audio/mpeg"
            : options.container === "ogg"
              ? "audio/ogg"
              : options.container === "flac"
                ? "audio/flac"
                : "video/mp4";
  return new Blob([target.buffer], { type });
}

export function readDisplaySize(file: File): Promise<{ width: number; height: number; duration: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      const duration = video.duration;
      URL.revokeObjectURL(url);
      if (!width || !height) {
        reject(new Error("Could not read that video."));
        return;
      }
      resolve({ width, height, duration: Number.isFinite(duration) ? duration : 0 });
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read that video."));
    };
    video.src = url;
  });
}
