"use client";

import { useEffect, useState } from "react";
import { speakLine } from "@/components/SpeechTool";
import { translateLine } from "@/components/TranslateTool";
import { StudioHeader } from "@/components/StudioHeader";
import { LANGUAGES } from "@/lib/languages";
import { PRESETS } from "@/lib/presets";
import { TOOLS } from "@/lib/tools/catalog";
import { writeWav } from "@/lib/tools/compose";
import { pngDpi } from "@/lib/tools/dpi";
import { runJob, type JobSettings } from "@/lib/tools/runJob";

interface TestResult {
  slug: string;
  status: "pass" | "fail" | "limit";
  detail: string;
}

const suite: { results: TestResult[]; current: string } = { results: [], current: "Waiting" };
const listeners = new Set<() => void>();
let started = false;

function publish(current: string) {
  suite.current = current;
  listeners.forEach((listener) => listener());
}

export default function SelfTestPage() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [current, setCurrent] = useState(suite.current);

  useEffect(() => {
    const sync = () => {
      setResults(suite.results.slice());
      setCurrent(suite.current);
    };
    listeners.add(sync);
    sync();
    if (new URLSearchParams(window.location.search).get("auto") === "1" && !started) {
      started = true;
      void runAll(
        (result) => {
          suite.results.push(result);
          listeners.forEach((listener) => listener());
        },
        (label) => publish(label),
      ).catch((caught) => publish(caught instanceof Error ? caught.message : "The check stopped."));
    }
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const passed = results.filter((result) => result.status === "pass").length;
  const failed = results.filter((result) => result.status === "fail").length;
  const limits = results.filter((result) => result.status === "limit").length;

  return (
    <div className="min-h-dvh bg-black text-slate-100">
      <StudioHeader />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <h1 className="text-3xl font-semibold">Tool check</h1>
        <p className="mt-2 text-sm text-slate-400" data-current={current}>
          {current}
        </p>
        <p className="mt-4 text-sm" data-summary={`${passed} pass, ${failed} fail, ${limits} limit`}>
          {passed} pass, {failed} fail, {limits} limit
        </p>
        <ul className="mt-6 space-y-2">
          {results.map((result) => (
            <li key={result.slug} data-slug={result.slug} data-status={result.status} className="rounded-xl border border-white/10 px-3 py-2 text-sm">
              <span className={result.status === "fail" ? "text-rose-300" : result.status === "limit" ? "text-amber-200" : "text-emerald-300"}>{result.status}</span>
              <span className="ml-3 text-white">{result.slug}</span>
              <span className="ml-3 text-slate-400">{result.detail}</span>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

async function runAll(onResult: (result: TestResult) => void, onCurrent: (label: string) => void): Promise<TestResult[]> {
  const results: TestResult[] = [];
  const record = async (slug: string, run: () => Promise<string>, limit?: boolean) => {
    onCurrent(slug);
    try {
      const detail = await run();
      const result: TestResult = { slug, status: "pass", detail };
      results.push(result);
      onResult(result);
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message : "failed";
      const result: TestResult = { slug, status: limit ? "limit" : "fail", detail };
      results.push(result);
      onResult(result);
    }
  };

  onCurrent("Make test clip");
  const clip = await makeClip();
  const poster = await solidImage("#e11d48", "poster.png");
  const secondPoster = await solidImage("#2563eb", "second.png");
  const quiet = new AudioBuffer({ length: 48000, numberOfChannels: 1, sampleRate: 48000 });
  quiet.getChannelData(0).fill(0.01);
  const quietWav = new File([await writeWav(quiet)], "quiet.wav", { type: "audio/wav" });

  const video = async (slug: string, settings: JobSettings, check: (blobs: Blob[]) => Promise<string>) => {
    await record(slug, async () => check(await runJob(slug, [clip], settings, () => undefined)));
  };

  await video("compress", {}, async (blobs) => expectMedia(blobs[0], { duration: 1, audio: true }));
  await video("resize", { resize: "square" }, async (blobs) => expectMedia(blobs[0], { width: 1080, height: 1080 }));
  await video("crop", { crop: "1:1" }, async (blobs) => expectMedia(blobs[0], { width: 90, height: 90 }));
  await video("rotate", { rotate: 90 }, async (blobs) => expectMedia(blobs[0], { width: 90, height: 160 }));
  await video("flip", { flip: "horizontal" }, async (blobs) => expectMedia(blobs[0], { duration: 1 }));
  await video("mute", {}, async (blobs) => expectMedia(blobs[0], { audio: false }));
  await video("trim", { trimStart: 0.1, trimEnd: 0.6 }, async (blobs) => expectMedia(blobs[0], { duration: 0.5, slack: 0.35 }));
  await video("split", { splitAt: 0.4 }, async (blobs) => {
    if (blobs.length !== 2) throw new Error("expected two files");
    const first = await probe(blobs[0]);
    const second = await probe(blobs[1]);
    near(first.duration, 0.4, 0.35);
    near(second.duration, 0.6, 0.4);
    return `parts ${first.duration.toFixed(2)}s and ${second.duration.toFixed(2)}s`;
  });
  await record("merge", async () => expectMedia((await runJob("merge", [clip, clip], {}, () => undefined))[0], { duration: 2, slack: 0.6 }));
  await record("loop", async () => expectMedia((await runJob("loop", [clip], { loops: 2 }, () => undefined))[0], { duration: 2, slack: 0.6 }));
  await record("reverse", async () => expectMedia((await runJob("reverse", [clip], {}, () => undefined))[0], { duration: 1, slack: 0.45, audio: true }));
  await video("speed", { speed: 2 }, async (blobs) => expectMedia(blobs[0], { duration: 0.5, slack: 0.35 }));
  await video("stop-motion", { stopEvery: 4 }, async (blobs) => expectMedia(blobs[0], { duration: 1, slack: 0.45 }));
  await video("convert", { container: "webm" }, async (blobs) => expectMedia(blobs[0], { duration: 1 }));
  await record("convert-mov", async () => expectMedia((await runJob("convert", [clip], { container: "mov" }, () => undefined))[0], { duration: 1 }));
  await video("filter", { filter: "grayscale" }, async (blobs) => expectMedia(blobs[0], { duration: 1 }));
  await video("adjust", { brightness: 1.2, contrast: 1.2, saturation: 1.4, vignette: 0.4 }, async (blobs) => expectMedia(blobs[0], { duration: 1 }));
  await video("add-text", { text: "JUST LISTED" }, async (blobs) => expectMedia(blobs[0], { duration: 1 }));
  await video("add-emoji", { emoji: "🔥" }, async (blobs) => expectMedia(blobs[0], { duration: 1 }));
  await video("add-shape", { shape: "arrow" }, async (blobs) => expectMedia(blobs[0], { duration: 1 }));
  await record("add-image", async () => expectMedia((await runJob("add-image", [clip, poster], {}, () => undefined))[0], { duration: 1 }));
  await record("add-audio", async () => {
    const info = await probe((await runJob("add-audio", [clip, quietWav], {}, () => undefined))[0]);
    if (!info.hasAudio) throw new Error("missing audio");
    if (info.peak > 0.08) throw new Error(`soundtrack stayed loud (${info.peak.toFixed(3)})`);
    return `replaced soundtrack, peak ${info.peak.toFixed(3)}`;
  });
  await video("volume", { volume: 0, fadeIn: 0, fadeOut: 0 }, async (blobs) => {
    const info = await probe(blobs[0]);
    if (!info.hasAudio) throw new Error("missing audio");
    if (info.peak > 0.02) throw new Error(`still loud (${info.peak.toFixed(3)})`);
    return `silent peak ${info.peak.toFixed(3)}`;
  });
  let gif: Blob | null = null;
  await record("gif-maker", async () => {
    gif = (await runJob("gif-maker", [clip], { gifFps: 8 }, () => undefined))[0];
    const frames = await gifFrameCount(gif);
    if (frames < 2) throw new Error(`only ${frames} frames`);
    return `${frames} frames`;
  });
  await record("gif-editor", async () => {
    if (!gif) throw new Error("GIF maker did not produce a file");
    const edited = (await runJob("gif-editor", [new File([gif], "clip.gif", { type: "image/gif" })], { gifSpeed: 2, gifWidth: 120 }, () => undefined))[0];
    const frames = await gifFrameCount(edited);
    if (frames < 2) throw new Error(`only ${frames} frames`);
    return `${frames} frames`;
  });
  await record("slideshow", async () => expectMedia((await runJob("slideshow", [poster, secondPoster], { slideSeconds: 1 }, () => undefined))[0], { duration: 2, slack: 0.5 }));
  await record("extract-audio", async () => expectWav((await runJob("extract-audio", [clip], {}, () => undefined))[0], 1));
  await record("cut-audio", async () => expectWav((await runJob("cut-audio", [clip], { trimStart: 0, trimEnd: 0.4 }, () => undefined))[0], 0.4));
  await record("merge-audio", async () => {
    const extracted = (await runJob("extract-audio", [clip], {}, () => undefined))[0];
    const file = new File([extracted], "a.wav", { type: "audio/wav" });
    return expectWav((await runJob("merge-audio", [file, file], {}, () => undefined))[0], 2);
  });
  await record("audio-convert", async () => expectWav((await runJob("audio-convert", [clip], { audioContainer: "wav" }, () => undefined))[0], 1));
  const mb = await import("mediabunny");
  for (const [codec, container] of [
    ["mp3", "mp3"],
    ["opus", "ogg"],
    ["flac", "flac"],
  ] as const) {
    if (await mb.canEncodeAudio(codec)) {
      await record(`audio-${container}`, async () => {
        const blob = (await runJob("audio-convert", [clip], { audioContainer: container }, () => undefined))[0];
        const info = await probe(blob);
        if (!info.hasAudio) throw new Error("missing audio");
        near(info.duration, 1, 0.4);
        return `${container} ${info.duration.toFixed(2)}s`;
      });
    } else {
      results.push({ slug: `audio-${container}`, status: "limit", detail: `this browser cannot encode ${codec}` });
      onResult(results[results.length - 1]);
    }
  }
  await record("meme", async () => {
    const blob = (await runJob("meme", [poster], { memeTop: "OPEN", memeBottom: "HOUSE" }, () => undefined))[0];
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (bytes[0] !== 0x89 || bytes[1] !== 0x50) throw new Error("not a PNG");
    return `${bytes.length} bytes`;
  });
  await record("image-convert", async () => {
    const jpeg = (await runJob("image-convert", [poster], { imageFormat: "jpeg" }, () => undefined))[0];
    const webp = (await runJob("image-convert", [poster], { imageFormat: "webp" }, () => undefined))[0];
    const bmp = (await runJob("image-convert", [poster], { imageFormat: "bmp" }, () => undefined))[0];
    const svg = (await runJob("image-convert", [poster], { imageFormat: "svg" }, () => undefined))[0];
    const jpegBytes = new Uint8Array(await jpeg.arrayBuffer());
    const webpBytes = new Uint8Array(await webp.arrayBuffer());
    const bmpBytes = new Uint8Array(await bmp.arrayBuffer());
    const svgText = await svg.text();
    if (jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) throw new Error("jpeg");
    if (ascii(webpBytes, 0, 4) !== "RIFF" || ascii(webpBytes, 8, 4) !== "WEBP") throw new Error("webp");
    if (bmpBytes[0] !== 0x42 || bmpBytes[1] !== 0x4d) throw new Error("bmp");
    if (!svgText.includes("<svg")) throw new Error("svg");
    return "jpeg webp bmp svg";
  });
  await record("dpi", async () => {
    const blob = (await runJob("dpi", [poster], { dpi: 300 }, () => undefined))[0];
    const dpi = pngDpi(new Uint8Array(await blob.arrayBuffer()));
    if (dpi === null || Math.abs(dpi - 300) > 1) throw new Error(`dpi ${dpi}`);
    return `${dpi} dpi`;
  });
  await record("captions-setup", async () => {
    if (PRESETS.length !== 3) throw new Error(`${PRESETS.length} presets`);
    if (LANGUAGES.length < 40) throw new Error(`${LANGUAGES.length} languages`);
    return `${PRESETS.length} presets, ${LANGUAGES.length} languages`;
  });
  await record("text-to-speech", async () => {
    await speakLine("Test.");
    return "played";
  }, true);
  await record("translate", () => translateLine("Hello", "en", "es"), true);

  const tested = new Set(results.map((result) => result.slug));
  for (const tool of TOOLS) {
    if (tool.kind !== "convert") continue;
    if (tool.slug === "convert") continue;
    if (!tested.has(tool.slug)) {
      const result: TestResult = { slug: tool.slug, status: "fail", detail: "no automated check" };
      results.push(result);
      onResult(result);
    }
  }
  onCurrent(results.some((result) => result.status === "fail") ? "Finished with failures" : "Finished");
  return results;
}

async function makeClip(): Promise<File> {
  const mb = await import("mediabunny");
  const canvas = document.createElement("canvas");
  canvas.width = 160;
  canvas.height = 90;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  const target = new mb.BufferTarget();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const video = new mb.CanvasSource(canvas, { codec: "avc", bitrate: mb.QUALITY_LOW });
  const audio = new mb.AudioBufferSource({ codec: "aac", bitrate: 128_000 });
  output.addVideoTrack(video);
  output.addAudioTrack(audio);
  await output.start();
  const colors = ["#e11d48", "#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#0891b2", "#be123c", "#0f766e"];
  for (let index = 0; index < colors.length; index++) {
    context.fillStyle = colors[index];
    context.fillRect(0, 0, 160, 90);
    context.fillStyle = "#fff";
    context.fillText(String(index), 12, 28);
    await video.add(index * 0.125, 0.125);
  }
  const tone = new AudioBuffer({ length: 48000, numberOfChannels: 1, sampleRate: 48000 });
  const data = tone.getChannelData(0);
  for (let index = 0; index < data.length; index++) data[index] = Math.sin((2 * Math.PI * 440 * index) / 48000) * 0.2;
  await audio.add(tone);
  await output.finalize();
  if (!target.buffer) throw new Error("empty clip");
  return new File([target.buffer], "clip.mp4", { type: "video/mp4" });
}

function solidImage(color: string, name: string): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("no canvas");
  context.fillStyle = color;
  context.fillRect(0, 0, 64, 64);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(new File([blob], name, { type: "image/png" })) : reject(new Error("png"))), "image/png");
  });
}

async function expectMedia(blob: Blob, expected: { duration?: number; width?: number; height?: number; audio?: boolean; slack?: number }): Promise<string> {
  const info = await probe(blob);
  if (!info.hasVideo) throw new Error("missing video");
  if (expected.audio !== undefined && info.hasAudio !== expected.audio) throw new Error(expected.audio ? "missing audio" : "audio was kept");
  if (expected.duration !== undefined) near(info.duration, expected.duration, expected.slack ?? 0.35);
  if (expected.width !== undefined && info.width !== expected.width) throw new Error(`width ${info.width}`);
  if (expected.height !== undefined && info.height !== expected.height) throw new Error(`height ${info.height}`);
  return `${info.width}x${info.height} ${info.duration.toFixed(2)}s`;
}

async function expectWav(blob: Blob, duration: number): Promise<string> {
  const bytes = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  if (ascii(bytes, 0, 4) !== "RIFF") throw new Error("not a wav");
  const info = await probe(blob);
  if (info.hasVideo) throw new Error("video was kept");
  near(info.duration, duration, 0.35);
  return `${info.duration.toFixed(2)}s wav`;
}

async function probe(blob: Blob): Promise<{ duration: number; width: number; height: number; hasAudio: boolean; hasVideo: boolean; peak: number }> {
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(blob), formats: mb.ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    const duration = await input.computeDuration();
    let peak = 0;
    if (audio) {
      const sink = new mb.AudioSampleSink(audio);
      for await (const sample of sink.samples(0, 0.3)) {
        const data = new Float32Array(sample.numberOfFrames * sample.numberOfChannels);
        sample.copyTo(data, { planeIndex: 0, format: "f32" });
        for (const value of data) peak = Math.max(peak, Math.abs(value));
        sample.close();
        break;
      }
    }
    return { duration, width: video?.displayWidth ?? 0, height: video?.displayHeight ?? 0, hasAudio: Boolean(audio), hasVideo: Boolean(video), peak };
  } finally {
    input.dispose();
  }
}

async function gifFrameCount(blob: Blob): Promise<number> {
  const bytes = new Uint8Array(await blob.slice(0, 6).arrayBuffer());
  if (ascii(bytes, 0, 6) !== "GIF89a") throw new Error("not a GIF");
  const Decoder = (window as unknown as { ImageDecoder?: new (init: { data: BufferSource; type: string }) => { tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null }; close: () => void } }).ImageDecoder;
  if (!Decoder) throw new Error("no ImageDecoder");
  const decoder = new Decoder({ data: await blob.arrayBuffer(), type: "image/gif" });
  await decoder.tracks.ready;
  const count = decoder.tracks.selectedTrack?.frameCount ?? 0;
  for (let index = 0; index < count; index++) {
    const decoded = await (decoder as unknown as { decode: (options: { frameIndex: number }) => Promise<{ image: { close: () => void } }> }).decode({ frameIndex: index });
    decoded.image.close();
  }
  decoder.close();
  return count;
}

function near(actual: number, expected: number, slack: number) {
  if (Math.abs(actual - expected) > slack) throw new Error(`duration ${actual.toFixed(2)}s, expected ${expected}s`);
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  let text = "";
  for (let index = 0; index < length; index++) text += String.fromCharCode(bytes[offset + index] ?? 0);
  return text;
}
