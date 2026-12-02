import type { AudioSample, ConversionAudioOptions, ConversionVideoOptions, VideoSample } from "mediabunny";
import { concatMedia, gifFromVideo, isImage, readAudioFile, replaceAudio, reverseMedia, slideshow, writeWav } from "@/lib/tools/compose";
import { convertFile, readDisplaySize } from "@/lib/tools/convertFile";
import { applyDpi, convertImage, editGif, renderMeme } from "@/lib/tools/imageJobs";

export interface JobSettings {
  resize?: "reel" | "square" | "landscape" | "720";
  crop?: "9:16" | "1:1" | "16:9";
  rotate?: 90 | 180 | 270;
  flip?: "horizontal" | "vertical";
  speed?: number;
  container?: "mp4" | "webm" | "mov";
  audioContainer?: "wav" | "mp3" | "ogg" | "flac";
  filter?: "grayscale" | "vivid" | "warm" | "cool" | "vintage" | "fade";
  brightness?: number;
  contrast?: number;
  saturation?: number;
  vignette?: number;
  text?: string;
  textColor?: string;
  emoji?: string;
  shape?: "circle" | "box" | "arrow";
  trimStart?: number;
  trimEnd?: number;
  splitAt?: number;
  loops?: number;
  stopEvery?: number;
  volume?: number;
  fadeIn?: number;
  fadeOut?: number;
  gifFps?: number;
  gifSpeed?: number;
  gifTrimEnd?: number;
  slideSeconds?: number;
  dip?: boolean;
  imageFormat?: "png" | "jpeg" | "webp" | "bmp" | "svg";
  dpi?: number;
  memeTop?: string;
  memeBottom?: string;
  gifWidth?: number;
}

export async function runJob(slug: string, files: File[], settings: JobSettings, onProgress: (ratio: number) => void): Promise<Blob[]> {
  const file = files[0];
  if (!file) throw new Error("Choose a file.");

  if (slug === "merge") return [await concatMedia(files, { dip: settings.dip, onProgress })];
  if (slug === "loop") return [await concatMedia([file], { loops: settings.loops ?? 2, onProgress })];
  if (slug === "reverse") return [await reverseMedia(file, onProgress)];
  if (slug === "slideshow") return [await slideshow(files, settings.slideSeconds ?? 2, onProgress)];
  if (slug === "gif-maker") return [await gifFromVideo(file, settings.gifFps ?? 8, onProgress)];
  if (slug === "gif-editor") {
    const gifEnd = settings.gifTrimEnd && settings.gifTrimEnd > 0 ? settings.gifTrimEnd : undefined;
    return [await editGif(file, { trimStart: settings.trimStart, trimEnd: gifEnd, speed: settings.gifSpeed ?? 1, width: settings.gifWidth })];
  }
  if (slug === "add-audio") {
    if (!files[1]) throw new Error("Choose an audio file.");
    return [await replaceAudio(file, files[1], onProgress)];
  }
  if (slug === "meme") return [await renderMeme(file, settings.memeTop ?? "TOP TEXT", settings.memeBottom ?? "BOTTOM TEXT")];
  if (slug === "image-convert") return [await convertImage(file, settings.imageFormat ?? "png")];
  if (slug === "dpi") return [await applyDpi(file, settings.dpi ?? 300)];
  if (slug === "merge-audio") return [await writeWav(await joinedAudio(files))];
  if (slug === "extract-audio" || slug === "cut-audio" || slug === "audio-convert") {
    const container = slug === "audio-convert" ? (settings.audioContainer ?? "wav") : "wav";
    const trim = slug === "cut-audio" ? trimRange(settings) : undefined;
    return [await convertFile({ file, container, video: { discard: true }, trim, onProgress })];
  }
  if (slug === "split") {
    const size = await readDisplaySize(file);
    const at = settings.splitAt ?? Math.min(1, size.duration / 2);
    if (at <= 0 || at >= size.duration) throw new Error("That split sits outside the clip.");
    const first = await convertFile({ file, container: "mp4", trim: { start: 0, end: at }, onProgress: (ratio) => onProgress(ratio * 0.5) });
    const second = await convertFile({ file, container: "mp4", trim: { start: at, end: size.duration }, onProgress: (ratio) => onProgress(0.5 + ratio * 0.5) });
    return [first, second];
  }

  const { AudioSample, QUALITY_HIGH, QUALITY_LOW } = await import("mediabunny");
  const size = await readDisplaySize(file).catch(() => null);
  const video: ConversionVideoOptions = {};
  const audio: ConversionAudioOptions = {};
  let trim: { start?: number; end?: number } | undefined;
  let container: "mp4" | "webm" | "mov" = settings.container ?? "mp4";
  let overlay: ImageBitmap | undefined;

  if (slug === "compress") {
    video.bitrate = QUALITY_LOW;
    video.forceTranscode = true;
    audio.bitrate = QUALITY_LOW;
    audio.forceTranscode = true;
  }
  if (slug === "resize") {
    const preset = settings.resize ?? "reel";
    if (preset === "reel") Object.assign(video, { width: 1080, height: 1920, fit: "cover" as const });
    if (preset === "square") Object.assign(video, { width: 1080, height: 1080, fit: "cover" as const });
    if (preset === "landscape") Object.assign(video, { width: 1920, height: 1080, fit: "cover" as const });
    if (preset === "720") Object.assign(video, { width: 1280, height: 720, fit: "contain" as const });
    video.forceTranscode = true;
  }
  if (slug === "crop" && size) {
    video.crop = centerCrop(size.width, size.height, settings.crop ?? "9:16");
    video.forceTranscode = true;
  }
  if (slug === "rotate") {
    video.rotate = settings.rotate ?? 90;
    video.allowRotationMetadata = false;
    video.forceTranscode = true;
  }
  if (slug === "mute") audio.discard = true;
  if (slug === "trim") trim = trimRange(settings);
  if (slug === "convert") container = settings.container ?? "mp4";

  const speed = settings.speed ?? 1;
  if (slug === "speed" && speed !== 1) {
    video.forceTranscode = true;
    audio.forceTranscode = true;
    video.process = (sample) => {
      sample.setTimestamp(sample.timestamp / speed);
      sample.setDuration(sample.duration / speed);
      return sample;
    };
    audio.process = (sample) => scaledSample(AudioSample, sample, 1, sample.timestamp / speed, speed);
  }

  if (slug === "stop-motion") {
    const every = Math.max(2, settings.stopEvery ?? 3);
    let index = 0;
    video.forceTranscode = true;
    video.process = (sample) => {
      index += 1;
      if (index % every !== 0) return null;
      sample.setDuration(sample.duration * every);
      return sample;
    };
  }

  if (slug === "volume") {
    const duration = size?.duration ?? 0;
    const loudness = settings.volume ?? 1;
    audio.forceTranscode = true;
    audio.process = (sample) => {
      const fade = fadeGain(sample.timestamp, duration, settings.fadeIn ?? 0, settings.fadeOut ?? 0);
      return scaledSample(AudioSample, sample, loudness * fade, sample.timestamp, 1);
    };
  }

  if (slug === "add-image") {
    if (!files[1] || !isImage(files[1])) throw new Error("Choose an image to place on the video.");
    overlay = await createImageBitmap(files[1]);
  }

  if (slug === "flip" || slug === "filter" || slug === "adjust" || slug === "add-text" || slug === "add-emoji" || slug === "add-shape" || slug === "add-image") {
    if (!size) throw new Error("Could not read that video.");
    video.forceTranscode = true;
    video.processedWidth = size.width;
    video.processedHeight = size.height;
    const painted = overlay;
    video.process = (sample) => paintFrame(sample, size.width, size.height, slug, settings, painted);
  }

  if (!video.bitrate && slug !== "convert" && slug !== "mute" && slug !== "trim" && slug !== "volume") video.bitrate = QUALITY_HIGH;

  try {
    return [await convertFile({ file, container, video, audio, trim, onProgress })];
  } finally {
    overlay?.close();
  }
}

async function joinedAudio(files: File[]): Promise<AudioBuffer> {
  const mb = await import("mediabunny");
  const buffers: AudioBuffer[] = [];
  for (const file of files) {
    const buffer = await readAudioFile(mb, file);
    if (!buffer) throw new Error("One of those files has no audio.");
    buffers.push(buffer);
  }
  if (buffers.length === 0) throw new Error("Choose at least one audio file.");
  const rate = buffers[0].sampleRate;
  const channels = Math.max(...buffers.map((buffer) => buffer.numberOfChannels));
  const renderedParts: AudioBuffer[] = [];
  for (const buffer of buffers) {
    const offline = new OfflineAudioContext(channels, Math.max(1, Math.ceil(buffer.duration * rate)), rate);
    const source = offline.createBufferSource();
    source.buffer = buffer;
    source.connect(offline.destination);
    source.start();
    renderedParts.push(await offline.startRendering());
  }
  const joined = new AudioBuffer({
    length: Math.max(1, renderedParts.reduce((sum, part) => sum + part.length, 0)),
    numberOfChannels: channels,
    sampleRate: rate,
  });
  let offset = 0;
  for (const rendered of renderedParts) {
    for (let channel = 0; channel < channels; channel++) {
      joined.getChannelData(channel).set(rendered.getChannelData(channel), offset);
    }
    offset += rendered.length;
  }
  return joined;
}

function trimRange(settings: JobSettings): { start: number; end: number } {
  const start = settings.trimStart ?? 0;
  const end = settings.trimEnd;
  if (end === undefined || end <= start) throw new Error("Set an end time later than the start.");
  return { start, end };
}

function fadeGain(time: number, duration: number, fadeIn: number, fadeOut: number): number {
  let gain = 1;
  if (fadeIn > 0 && time < fadeIn) gain *= time / fadeIn;
  if (fadeOut > 0 && duration > 0 && time > duration - fadeOut) gain *= Math.max(0, (duration - time) / fadeOut);
  return gain;
}

function scaledSample(AudioSampleCtor: typeof AudioSample, sample: AudioSample, gain: number, timestamp: number, speed: number): AudioSample {
  const frames = sample.numberOfFrames;
  const channels = sample.numberOfChannels;
  const source = new Float32Array(frames * channels);
  sample.copyTo(source, { planeIndex: 0, format: "f32" });
  const outFrames = Math.max(1, Math.floor(frames / speed));
  const data = new Float32Array(outFrames * channels);
  for (let frame = 0; frame < outFrames; frame++) {
    const sourceFrame = Math.min(frames - 1, Math.floor(frame * speed));
    for (let channel = 0; channel < channels; channel++) {
      data[frame * channels + channel] = source[sourceFrame * channels + channel] * gain;
    }
  }
  return new AudioSampleCtor({ data, format: "f32", numberOfChannels: channels, sampleRate: sample.sampleRate, timestamp });
}

function centerCrop(width: number, height: number, aspect: "9:16" | "1:1" | "16:9") {
  const target = aspect === "1:1" ? 1 : aspect === "16:9" ? 16 / 9 : 9 / 16;
  const current = width / height;
  if (current > target) {
    const cropWidth = even(height * target);
    return { left: even((width - cropWidth) / 2), top: 0, width: cropWidth, height: even(height) };
  }
  const cropHeight = even(width / target);
  return { left: 0, top: even((height - cropHeight) / 2), width: even(width), height: cropHeight };
}

function even(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2);
}

function paintFrame(
  sample: VideoSample,
  width: number,
  height: number,
  slug: string,
  settings: JobSettings,
  overlay?: ImageBitmap,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return canvas;

  if (slug === "flip" && settings.flip !== "vertical") {
    context.translate(width, 0);
    context.scale(-1, 1);
  }
  if (slug === "flip" && settings.flip === "vertical") {
    context.translate(0, height);
    context.scale(1, -1);
  }
  if (slug === "filter") context.filter = filterCss(settings.filter ?? "vivid");
  if (slug === "adjust") {
    const brightness = settings.brightness ?? 1;
    const contrast = settings.contrast ?? 1;
    const saturation = settings.saturation ?? 1;
    context.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturation})`;
  }

  sample.draw(context, 0, 0, width, height);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.filter = "none";

  if (slug === "adjust" && (settings.vignette ?? 0) > 0) {
    const strength = Math.min(0.85, settings.vignette ?? 0);
    const gradient = context.createRadialGradient(width / 2, height / 2, width * 0.2, width / 2, height / 2, width * 0.72);
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, `rgba(0,0,0,${strength})`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
  }

  if (slug === "add-text" && settings.text?.trim()) strokeText(context, settings.text.trim(), width / 2, height * 0.86, height, settings.textColor || "#ffffff");
  if (slug === "add-emoji") {
    context.font = `${Math.max(32, Math.round(height * 0.18))}px sans-serif`;
    context.textAlign = "left";
    context.textBaseline = "top";
    context.fillText(settings.emoji || "🔥", width * 0.08, height * 0.08);
  }
  if (slug === "add-shape") drawShape(context, settings.shape ?? "circle", width, height, settings.textColor || "#8b5cf6");
  if (slug === "add-image" && overlay) {
    const drawWidth = width * 0.28;
    const drawHeight = drawWidth * (overlay.height / overlay.width);
    context.drawImage(overlay, width - drawWidth - 16, 16, drawWidth, drawHeight);
  }
  return canvas;
}

function filterCss(filter: NonNullable<JobSettings["filter"]>): string {
  if (filter === "grayscale") return "grayscale(1)";
  if (filter === "warm") return "sepia(0.45) saturate(1.2)";
  if (filter === "cool") return "saturate(0.8) hue-rotate(16deg)";
  if (filter === "vintage") return "sepia(0.35) contrast(0.9) saturate(0.8)";
  if (filter === "fade") return "contrast(0.85) brightness(1.15) saturate(0.75)";
  return "saturate(1.45) contrast(1.05)";
}

function strokeText(context: CanvasRenderingContext2D, text: string, x: number, y: number, height: number, color: string) {
  const fontSize = Math.max(28, Math.round(height * 0.055));
  context.font = `700 ${fontSize}px Impact, Haettenschweiler, sans-serif`;
  context.fillStyle = color;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = Math.max(4, fontSize / 10);
  context.strokeStyle = "rgba(0,0,0,0.75)";
  context.strokeText(text, x, y);
  context.fillText(text, x, y);
}

function drawShape(context: CanvasRenderingContext2D, shape: NonNullable<JobSettings["shape"]>, width: number, height: number, color: string) {
  context.fillStyle = color;
  const size = Math.min(width, height) * 0.18;
  const x = width * 0.08;
  const y = height * 0.08;
  if (shape === "box") {
    context.fillRect(x, y, size, size * 0.7);
    return;
  }
  if (shape === "arrow") {
    context.beginPath();
    context.moveTo(x, y + size * 0.35);
    context.lineTo(x + size * 0.62, y + size * 0.35);
    context.lineTo(x + size * 0.62, y);
    context.lineTo(x + size, y + size * 0.5);
    context.lineTo(x + size * 0.62, y + size);
    context.lineTo(x + size * 0.62, y + size * 0.65);
    context.lineTo(x, y + size * 0.65);
    context.closePath();
    context.fill();
    return;
  }
  context.beginPath();
  context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
  context.fill();
}
