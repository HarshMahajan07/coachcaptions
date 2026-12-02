const REEL_WIDTH = 1080;
const REEL_HEIGHT = 1920;
const TARGET_RATIO = REEL_WIDTH / REEL_HEIGHT;

export async function fitToVerticalReel(file: File, onProgress?: (ratio: number) => void): Promise<File> {
  const meta = await readDisplaySize(file);
  const ratio = meta.width / meta.height;
  if (Math.abs(ratio - TARGET_RATIO) / TARGET_RATIO < 0.02) {
    onProgress?.(1);
    return file;
  }

  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, QUALITY_HIGH } =
    await import("mediabunny");
  const input = new Input({
    source: new BlobSource(file),
    formats: ALL_FORMATS,
  });
  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target,
  });

  try {
    const conversion = await Conversion.init({
      input,
      output,
      video: {
        width: REEL_WIDTH,
        height: REEL_HEIGHT,
        fit: "cover",
        bitrate: QUALITY_HIGH,
        forceTranscode: true,
      },
    });

    if (!conversion.isValid) {
      throw new Error("This clip could not be framed as a 9:16 Reel.");
    }

    conversion.onProgress = (progress) => onProgress?.(progress);
    await conversion.execute();
  } finally {
    input.dispose();
  }

  if (!target.buffer) throw new Error("Vertical framing produced an empty file.");
  const stem = file.name.replace(/\.[^.]+$/, "") || "reel";
  return new File([target.buffer], `${stem}-9x16.mp4`, { type: "video/mp4" });
}

function readDisplaySize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;
      URL.revokeObjectURL(url);
      if (!width || !height) {
        reject(new Error("Could not measure the video frame."));
        return;
      }
      resolve({ width, height });
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not measure the video frame."));
    };
    video.src = url;
  });
}
