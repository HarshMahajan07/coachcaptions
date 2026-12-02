import { encodeGif, type GifFrame } from "@/lib/tools/gifEncode";

type MediaBunny = typeof import("mediabunny");

const MAX_REVERSE_SECONDS = 20;
const MAX_JOIN_SECONDS = 90;

export async function concatMedia(
  files: File[],
  options: { loops?: number; dip?: boolean; slideSeconds?: number; onProgress?: (ratio: number) => void } = {},
): Promise<Blob> {
  if (files.length === 0) throw new Error("Choose at least one file.");
  const sequence = Array.from({ length: options.loops ?? 1 }, () => files).flat();
  const mb = await import("mediabunny");
  const firstSize = await frameSize(mb, sequence[0], options.slideSeconds ?? 2);
  const canvas = document.createElement("canvas");
  canvas.width = firstSize.width;
  canvas.height = firstSize.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not draw that video.");

  const audioParts: AudioBuffer[] = [];
  let timestamp = 0;
  const output = startVideoOutput(mb, canvas);
  const video = output.video;
  await output.output.start();

  for (let index = 0; index < sequence.length; index++) {
    const file = sequence[index];
    if (options.dip && index > 0) {
      context.fillStyle = "#000";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await video.add(timestamp, 0.15);
      timestamp += 0.15;
      audioParts.push(silence(0.15, audioParts[0]?.sampleRate ?? 48000));
    }
    const span = await writeFileFrames(mb, file, context, canvas.width, canvas.height, video, timestamp, options.slideSeconds ?? 2);
    timestamp += span.duration;
    if (span.audio) audioParts.push(span.audio);
    else audioParts.push(silence(span.duration, audioParts.find((part) => part.numberOfChannels > 0)?.sampleRate ?? 48000));
    options.onProgress?.((index + 1) / sequence.length);
    if (timestamp > MAX_JOIN_SECONDS) throw new Error("Keep joined clips under 90 seconds in the browser.");
  }

  const mixed = audioParts.length ? await joinAudio(audioParts) : null;
  if (mixed && output.audio) await output.audio.add(mixed);
  await output.output.finalize();
  return blobFrom(output.target, "video/mp4");
}

export async function reverseMedia(file: File, onProgress?: (ratio: number) => void): Promise<Blob> {
  const mb = await import("mediabunny");
  const input = openInput(mb, file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("That file has no video to reverse.");
    const duration = await track.computeDuration();
    if (duration > MAX_REVERSE_SECONDS) throw new Error("Reverse stays under 20 seconds in the browser.");
    const hasAudio = Boolean(await input.getPrimaryAudioTrack());
    const sink = new mb.VideoSampleSink(track);
    const scale = reverseScale(track.displayWidth, track.displayHeight);
    const width = even(track.displayWidth * scale);
    const height = even(track.displayHeight * scale);
    const scratch = document.createElement("canvas");
    scratch.width = width;
    scratch.height = height;
    const scratchContext = scratch.getContext("2d");
    if (!scratchContext) throw new Error("Could not draw that video.");

    const frames: ImageBitmap[] = [];
    const step = 1 / 12;
    let next = 0;
    for await (const sample of sink.samples()) {
      if (sample.timestamp + 0.001 < next) {
        sample.close();
        continue;
      }
      scratchContext.drawImage(await sampleToCanvas(sample, width, height), 0, 0);
      frames.push(await createImageBitmap(scratch));
      next += step;
      sample.close();
      if (frames.length > 240) {
        frames.forEach((frame) => frame.close());
        throw new Error("That clip has too many frames to reverse in the browser.");
      }
    }
    if (frames.length === 0) throw new Error("Could not read frames from that video.");
    onProgress?.(0.5);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not draw that video.");
    const output = startVideoOutput(mb, canvas, hasAudio);
    await output.output.start();
    frames.reverse();
    for (let index = 0; index < frames.length; index++) {
      context.drawImage(frames[index], 0, 0);
      await output.video.add(index * step, step);
      frames[index].close();
    }
    if (hasAudio && output.audio) {
      const sourceAudio = await readAudio(mb, input);
      await output.audio.add(sourceAudio ? reversedBuffer(sourceAudio) : silence(frames.length * step, 48000));
    }
    await output.output.finalize();
    onProgress?.(1);
    return blobFrom(output.target, "video/mp4");
  } finally {
    input.dispose();
  }
}

export async function replaceAudio(videoFile: File, audioFile: File, onProgress?: (ratio: number) => void): Promise<Blob> {
  const mb = await import("mediabunny");
  const soundtrack = await readAudioFile(mb, audioFile);
  if (!soundtrack) throw new Error("Could not read that audio file.");
  const input = openInput(mb, videoFile);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("Choose a video to add the sound to.");
    const duration = await track.computeDuration();
    const canvas = document.createElement("canvas");
    canvas.width = even(track.displayWidth);
    canvas.height = even(track.displayHeight);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not draw that video.");
    const output = startVideoOutput(mb, canvas);
    await output.output.start();
    const sink = new mb.VideoSampleSink(track);
    let timestamp = 0;
    for await (const sample of sink.samples()) {
      context.drawImage(await sampleToCanvas(sample, canvas.width, canvas.height), 0, 0);
      const span = Math.max(sample.duration, 1 / 30);
      await output.video.add(timestamp, span);
      timestamp += span;
      sample.close();
    }
    if (output.audio) await output.audio.add(sliceAudio(soundtrack, Math.max(timestamp, duration)));
    await output.output.finalize();
    onProgress?.(1);
    return blobFrom(output.target, "video/mp4");
  } finally {
    input.dispose();
  }
}

export async function slideshow(files: File[], seconds: number, onProgress?: (ratio: number) => void): Promise<Blob> {
  const images = files.filter((file) => isImage(file));
  if (images.length === 0) throw new Error("Choose one or more images.");
  return concatMedia(images, { slideSeconds: seconds, onProgress });
}

export async function gifFromVideo(file: File, fps: number, onProgress?: (ratio: number) => void): Promise<Blob> {
  const mb = await import("mediabunny");
  const input = openInput(mb, file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("Choose a video to turn into a GIF.");
    const scale = Math.min(1, 240 / track.displayWidth);
    const width = even(track.displayWidth * scale);
    const height = even(track.displayHeight * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not draw that video.");
    const sink = new mb.VideoSampleSink(track);
    const frames: GifFrame[] = [];
    const step = 1 / Math.max(1, Math.min(fps, 15));
    let next = 0;
    for await (const sample of sink.samples()) {
      if (sample.timestamp + 0.001 < next) {
        sample.close();
        continue;
      }
      context.drawImage(await sampleToCanvas(sample, width, height), 0, 0);
      frames.push({ rgba: context.getImageData(0, 0, width, height).data, width, height, delayMs: step * 1000 });
      next += step;
      sample.close();
      if (frames.length >= 40) break;
    }
    if (frames.length === 0) throw new Error("Could not read frames from that video.");
    onProgress?.(1);
    return new Blob([copyBytes(encodeGif(frames))], { type: "image/gif" });
  } finally {
    input.dispose();
  }
}

export async function writeWav(buffer: AudioBuffer): Promise<Blob> {
  const mb = await import("mediabunny");
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.WavOutputFormat(), target });
  const source = new mb.AudioBufferSource({ codec: "pcm-s16" });
  output.addAudioTrack(source);
  await output.start();
  await source.add(buffer);
  await output.finalize();
  return blobFrom(target, "audio/wav");
}

export async function readAudioFile(mb: MediaBunny, file: Blob): Promise<AudioBuffer | null> {
  const input = openInput(mb, file);
  try {
    return await readAudio(mb, input);
  } finally {
    input.dispose();
  }
}

async function writeFileFrames(
  mb: MediaBunny,
  file: File,
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  video: InstanceType<MediaBunny["CanvasSource"]>,
  timestamp: number,
  slideSeconds: number,
): Promise<{ duration: number; audio: AudioBuffer | null }> {
  if (isImage(file)) {
    const bitmap = await createImageBitmap(file);
    context.fillStyle = "#000";
    context.fillRect(0, 0, width, height);
    drawContain(context, bitmap, width, height);
    bitmap.close();
    await video.add(timestamp, slideSeconds);
    return { duration: slideSeconds, audio: null };
  }
  const input = openInput(mb, file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("One of those files has no video.");
    const sink = new mb.VideoSampleSink(track);
    let cursor = timestamp;
    for await (const sample of sink.samples()) {
      context.drawImage(await sampleToCanvas(sample, width, height), 0, 0);
      const span = Math.max(sample.duration || 0, 1 / 30);
      await video.add(cursor, span);
      cursor += span;
      sample.close();
    }
    const audio = await readAudio(mb, input);
    return { duration: cursor - timestamp, audio };
  } finally {
    input.dispose();
  }
}

function startVideoOutput(mb: MediaBunny, canvas: HTMLCanvasElement, withAudio = true) {
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new mb.CanvasSource(canvas, { codec: "avc", bitrate: mb.QUALITY_MEDIUM });
  output.addVideoTrack(video);
  const audio = withAudio ? new mb.AudioBufferSource({ codec: "aac", bitrate: 128_000 }) : null;
  if (audio) output.addAudioTrack(audio);
  return { output, video, audio, target };
}

async function frameSize(mb: MediaBunny, file: File, _slideSeconds: number): Promise<{ width: number; height: number }> {
  if (isImage(file)) {
    const bitmap = await createImageBitmap(file);
    const size = { width: even(Math.min(bitmap.width, 1280)), height: even(Math.min(bitmap.height, 1280)) };
    bitmap.close();
    return size;
  }
  const input = openInput(mb, file);
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("Choose a video or an image.");
    return { width: even(track.displayWidth), height: even(track.displayHeight) };
  } finally {
    input.dispose();
  }
}

async function readAudio(mb: MediaBunny, input: InstanceType<MediaBunny["Input"]>): Promise<AudioBuffer | null> {
  const track = await input.getPrimaryAudioTrack();
  if (!track) return null;
  const sink = new mb.AudioSampleSink(track);
  const chunks: Float32Array[] = [];
  let channels = 1;
  let rate = 48000;
  let frames = 0;
  for await (const sample of sink.samples()) {
    channels = sample.numberOfChannels;
    rate = sample.sampleRate;
    const interleaved = new Float32Array(sample.numberOfFrames * channels);
    sample.copyTo(interleaved, { planeIndex: 0, format: "f32" });
    chunks.push(interleaved);
    frames += sample.numberOfFrames;
    sample.close();
  }
  if (frames === 0) return null;
  const buffer = new AudioBuffer({ length: frames, numberOfChannels: channels, sampleRate: rate });
  let offset = 0;
  for (const chunk of chunks) {
    const chunkFrames = chunk.length / channels;
    for (let channel = 0; channel < channels; channel++) {
      const plane = buffer.getChannelData(channel);
      for (let frame = 0; frame < chunkFrames; frame++) plane[offset + frame] = chunk[frame * channels + channel];
    }
    offset += chunkFrames;
  }
  return buffer;
}

async function joinAudio(parts: AudioBuffer[]): Promise<AudioBuffer> {
  const rate = parts[0]?.sampleRate ?? 48000;
  const channels = Math.max(1, ...parts.map((part) => part.numberOfChannels));
  const matched: AudioBuffer[] = [];
  for (const part of parts) matched.push(await matchAudio(part, rate, channels));
  const length = matched.reduce((sum, part) => sum + part.length, 0);
  const joined = new AudioBuffer({ length: Math.max(1, length), numberOfChannels: channels, sampleRate: rate });
  let offset = 0;
  for (const part of matched) {
    for (let channel = 0; channel < channels; channel++) {
      joined.getChannelData(channel).set(part.getChannelData(Math.min(channel, part.numberOfChannels - 1)), offset);
    }
    offset += part.length;
  }
  return joined;
}

async function matchAudio(buffer: AudioBuffer, rate: number, channels: number): Promise<AudioBuffer> {
  if (buffer.sampleRate === rate && buffer.numberOfChannels === channels) return buffer;
  const offline = new OfflineAudioContext(channels, Math.max(1, Math.ceil(buffer.duration * rate)), rate);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start();
  return offline.startRendering();
}

function reversedBuffer(buffer: AudioBuffer): AudioBuffer {
  const reversed = new AudioBuffer({
    length: buffer.length,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
  });
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const source = buffer.getChannelData(channel);
    const target = reversed.getChannelData(channel);
    for (let index = 0; index < source.length; index++) target[index] = source[source.length - 1 - index];
  }
  return reversed;
}

function sliceAudio(buffer: AudioBuffer, duration: number): AudioBuffer {
  const length = Math.max(1, Math.min(buffer.length, Math.floor(duration * buffer.sampleRate)));
  const sliced = new AudioBuffer({ length, numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate });
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    sliced.getChannelData(channel).set(buffer.getChannelData(channel).subarray(0, length));
  }
  return sliced;
}

function silence(duration: number, sampleRate: number): AudioBuffer {
  return new AudioBuffer({
    length: Math.max(1, Math.floor(duration * sampleRate)),
    numberOfChannels: 1,
    sampleRate,
  });
}

async function sampleToCanvas(sample: import("mediabunny").VideoSample, width: number, height: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not draw that video.");
  sample.draw(context, 0, 0, width, height);
  return canvas;
}

function drawContain(context: CanvasRenderingContext2D, bitmap: ImageBitmap, width: number, height: number) {
  const scale = Math.min(width / bitmap.width, height / bitmap.height);
  const drawWidth = bitmap.width * scale;
  const drawHeight = bitmap.height * scale;
  context.drawImage(bitmap, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
}

function copyBytes(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

function reverseScale(width: number, height: number): number {
  const pixels = width * height;
  if (pixels <= 640 * 360) return 1;
  return Math.sqrt((640 * 360) / pixels);
}

function openInput(mb: MediaBunny, file: Blob) {
  return new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
}

function blobFrom(target: { buffer: ArrayBuffer | null }, type: string): Blob {
  if (!target.buffer) throw new Error("The export finished empty.");
  return new Blob([target.buffer], { type });
}

export function isImage(file: File): boolean {
  return file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);
}

function even(value: number): number {
  return Math.max(2, Math.round(value / 2) * 2);
}
