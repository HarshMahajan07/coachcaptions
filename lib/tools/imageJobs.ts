import { pngDpi, withJpegDpi, withPngDpi } from "@/lib/tools/dpi";
import { encodeGif, type GifFrame } from "@/lib/tools/gifEncode";

export async function renderMeme(file: File, top: string, bottom: string): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not draw that image.");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  drawCaption(context, top, canvas.width, canvas.height * 0.12);
  drawCaption(context, bottom, canvas.width, canvas.height * 0.88);
  return canvasBlob(canvas, "image/png");
}

export async function convertImage(file: File, format: "png" | "jpeg" | "webp" | "bmp" | "svg"): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not draw that image.");
  context.drawImage(bitmap, 0, 0);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  bitmap.close();
  if (format === "bmp") return new Blob([copyBytes(encodeBmp(image))], { type: "image/bmp" });
  if (format === "svg") {
    const png = await canvasBlob(canvas, "image/png");
    const base64 = await blobBase64(png);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}"><image href="data:image/png;base64,${base64}" width="${canvas.width}" height="${canvas.height}"/></svg>`;
    return new Blob([svg], { type: "image/svg+xml" });
  }
  const mime = format === "jpeg" ? "image/jpeg" : format === "webp" ? "image/webp" : "image/png";
  return canvasBlob(canvas, mime, format === "jpeg" ? 0.92 : undefined);
}

export async function applyDpi(file: File, dpi: number): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return new Blob([copyBytes(withPngDpi(bytes, dpi))], { type: "image/png" });
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return new Blob([copyBytes(withJpegDpi(bytes, dpi))], { type: "image/jpeg" });
  const png = await convertImage(file, "png");
  return new Blob([copyBytes(withPngDpi(new Uint8Array(await png.arrayBuffer()), dpi))], { type: "image/png" });
}

export { pngDpi };

export async function editGif(file: File, options: { trimStart?: number; trimEnd?: number; speed?: number; width?: number }): Promise<Blob> {
  const Decoder = (window as unknown as { ImageDecoder?: new (init: { data: BufferSource; type: string }) => GifDecoder }).ImageDecoder;
  if (!Decoder) throw new Error("This browser can't open animated GIFs for editing.");
  const decoder = new Decoder({ data: await file.arrayBuffer(), type: "image/gif" });
  await decoder.tracks.ready;
  const track = decoder.tracks.selectedTrack;
  if (!track || track.frameCount < 1) throw new Error("That GIF has no frames.");
  const frames: GifFrame[] = [];
  const speed = options.speed && options.speed > 0 ? options.speed : 1;
  for (let index = 0; index < track.frameCount && frames.length < 80; index++) {
    const result = await decoder.decode({ frameIndex: index });
    const image = result.image;
    const start = (image.timestamp ?? 0) / 1_000_000;
    const delayMs = Math.max(20, (image.duration ?? 100_000) / 1000);
    const inside = start >= (options.trimStart ?? 0) && (options.trimEnd === undefined || start < options.trimEnd);
    if (!inside) {
      image.close();
      continue;
    }
    const scale = options.width ? Math.min(1, options.width / image.displayWidth) : 1;
    const width = Math.max(2, Math.round(image.displayWidth * scale));
    const height = Math.max(2, Math.round(image.displayHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not draw that GIF.");
    context.drawImage(image, 0, 0, width, height);
    image.close();
    frames.push({ rgba: context.getImageData(0, 0, width, height).data, width, height, delayMs: delayMs / speed });
  }
  decoder.close();
  if (frames.length === 0) throw new Error("That trim removed every frame.");
  return new Blob([copyBytes(encodeGif(frames))], { type: "image/gif" });
}

interface GifDecoder {
  tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null };
  decode: (options: { frameIndex: number }) => Promise<{ image: VideoFrame }>;
  close: () => void;
}

function copyBytes(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function drawCaption(context: CanvasRenderingContext2D, text: string, width: number, y: number) {
  const line = text.trim();
  if (!line) return;
  const fontSize = Math.max(18, Math.round(width * 0.08));
  context.font = `700 ${fontSize}px Impact, Haettenschweiler, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = Math.max(4, fontSize / 8);
  context.lineJoin = "round";
  context.strokeStyle = "#000";
  context.fillStyle = "#fff";
  context.strokeText(line, width / 2, y);
  context.fillText(line, width / 2, y);
}

function encodeBmp(image: ImageData): Uint8Array {
  const width = image.width;
  const height = image.height;
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixels = rowSize * height;
  const out = new Uint8Array(54 + pixels);
  out[0] = 0x42;
  out[1] = 0x4d;
  const view = new DataView(out.buffer);
  view.setUint32(2, out.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixels, true);
  for (let y = 0; y < height; y++) {
    const source = (height - 1 - y) * width * 4;
    const row = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      out[row + x * 3] = image.data[source + x * 4 + 2];
      out[row + x * 3 + 1] = image.data[source + x * 4 + 1];
      out[row + x * 3 + 2] = image.data[source + x * 4];
    }
  }
  return out;
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not save that image."))), type, quality);
  });
}

function blobBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? "");
      resolve(value.slice(value.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("Could not read that image."));
    reader.readAsDataURL(blob);
  });
}
