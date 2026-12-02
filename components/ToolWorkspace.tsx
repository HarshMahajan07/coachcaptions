"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SpeechTool } from "@/components/SpeechTool";
import { StudioHeader } from "@/components/StudioHeader";
import { TranslateTool } from "@/components/TranslateTool";
import { Recorder } from "@/components/Recorder";
import { downloadBlob } from "@/lib/exportReel";
import { FREE_LIMIT_MESSAGE, FREE_MAX_BYTES } from "@/lib/limits";
import { toolBySlug, type StudioTool } from "@/lib/tools/catalog";
import { runJob, type JobSettings } from "@/lib/tools/runJob";

export function ToolWorkspace({ slug }: { slug: string }) {
  const tool = toolBySlug(slug);
  const [files, setFiles] = useState<File[]>([]);
  const [partner, setPartner] = useState<File | null>(null);
  const [settings, setSettings] = useState<JobSettings>({
    resize: "reel",
    crop: "9:16",
    rotate: 90,
    flip: "horizontal",
    speed: 1.5,
    container: "mp4",
    audioContainer: "wav",
    filter: "vivid",
    brightness: 1.1,
    contrast: 1.1,
    saturation: 1.3,
    vignette: 0.45,
    text: "JUST LISTED",
    textColor: "#ffffff",
    emoji: "🔥",
    shape: "circle",
    trimStart: 0,
    trimEnd: 5,
    splitAt: 1,
    loops: 2,
    stopEvery: 4,
    volume: 0.5,
    fadeIn: 0.2,
    fadeOut: 0.2,
    gifFps: 8,
    gifSpeed: 1,
    slideSeconds: 2,
    imageFormat: "png",
    dpi: 300,
    memeTop: "TOP TEXT",
    memeBottom: "BOTTOM TEXT",
    gifWidth: 240,
  });
  const [phase, setPhase] = useState<"idle" | "running" | "done">("idle");
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [audioFormats, setAudioFormats] = useState<Array<[string, string]>>([["wav", "WAV"]]);

  useEffect(() => {
    if (slug !== "audio-convert") return;
    let cancel = false;
    void import("mediabunny").then(async (mb) => {
      const options: Array<[string, string]> = [["wav", "WAV"]];
      if (await mb.canEncodeAudio("mp3")) options.push(["mp3", "MP3"]);
      if (await mb.canEncodeAudio("opus")) options.push(["ogg", "Ogg"]);
      if (await mb.canEncodeAudio("flac")) options.push(["flac", "FLAC"]);
      if (!cancel) setAudioFormats(options);
    });
    return () => {
      cancel = true;
    };
  }, [slug]);

  if (!tool) {
    return (
      <div className="min-h-dvh bg-black text-white">
        <StudioHeader />
        <p className="px-6 py-16 text-slate-400">That tool is not in the studio.</p>
      </div>
    );
  }

  if (tool.kind === "record" && tool.capture) {
    return (
      <div className="min-h-dvh bg-black text-slate-100">
        <StudioHeader />
        <Recorder title={tool.name} summary={tool.summary} mode={tool.capture} />
      </div>
    );
  }

  if (tool.kind === "speech" || tool.kind === "translate") {
    return (
      <div className="min-h-dvh bg-black text-slate-100">
        <StudioHeader />
        <main className="mx-auto max-w-xl px-5 py-10">
          <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">{tool.category}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">{tool.name}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">{tool.summary}</p>
          <p className="mt-2 text-xs text-violet-300">
            Runs in your browser — no upload, no server compute.
          </p>
          {tool.kind === "speech" ? <SpeechTool /> : <TranslateTool />}
        </main>
      </div>
    );
  }

  const many = tool.input === "many";
  const ready = files.length > 0 && (tool.input === "pair-audio" || tool.input === "pair-image" ? Boolean(partner) : true);

  const run = async () => {
    if (!ready) return;
    if (files.some((file) => file.size > FREE_MAX_BYTES) || (partner && partner.size > FREE_MAX_BYTES)) {
      setError(FREE_LIMIT_MESSAGE);
      return;
    }
    setError(null);
    setPhase("running");
    setPercent(0);
    try {
      const chosen = partner ? [files[0], partner] : files;
      const blobs = await runJob(slug, chosen, settings, (ratio) => setPercent(Math.round(ratio * 100)));
      const stem = files[0].name.replace(/\.[^.]+$/, "") || "export";
      blobs.forEach((blob, index) => {
        const suffix = blobs.length > 1 ? `-part${index + 1}` : "";
        window.setTimeout(() => downloadBlob(blob, `${stem}-${slug}${suffix}.${extensionFor(blob)}`), index * 400);
      });
      setPhase("done");
    } catch (caught) {
      setPhase("idle");
      setError(caught instanceof Error ? caught.message : "Could not finish that export.");
    }
  };

  return (
    <div className="min-h-dvh bg-black text-slate-100">
      <StudioHeader />
      <main className="mx-auto max-w-xl px-5 py-10">
        <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">{tool.category}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{tool.name}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-400">{tool.summary}</p>
        <p className="mt-2 text-xs text-violet-300">
          Runs in your browser after loading — no video upload, no server compute, no watermark.{" "}
          <Link href="/editor" className="underline hover:text-white">
            Open caption studio →
          </Link>
        </p>

        <FileDrop
          label={files.length ? files.map((file) => file.name).join(", ") : many ? "Choose files" : "Choose a file"}
          accept={acceptFor(tool)}
          multiple={many}
          onPick={(picked) => {
            setFiles(picked);
            setPhase("idle");
            setError(null);
          }}
        />
        {tool.input === "pair-audio" || tool.input === "pair-image" ? (
          <FileDrop
            label={partner ? partner.name : tool.input === "pair-audio" ? "Choose the audio" : "Choose the image"}
            accept={tool.input === "pair-audio" ? "audio/*,video/*,.mp3,.wav,.m4a,.ogg,.mp4,.webm" : "image/*,.png,.jpg,.jpeg,.webp,.gif"}
            onPick={(picked) => {
              setPartner(picked[0] ?? null);
              setPhase("idle");
            }}
          />
        ) : null}

        <div className="mt-6 space-y-4">
          {slug === "resize" ? (
            <Select label="Frame" value={settings.resize ?? "reel"} onChange={(value) => patch(setSettings, { resize: value as JobSettings["resize"] })} options={[["reel", "Reel 9:16"], ["square", "Square 1:1"], ["landscape", "Landscape 16:9"], ["720", "720p"]]} />
          ) : null}
          {slug === "crop" ? (
            <Select label="Shape" value={settings.crop ?? "9:16"} onChange={(value) => patch(setSettings, { crop: value as JobSettings["crop"] })} options={[["9:16", "Vertical 9:16"], ["1:1", "Square"], ["16:9", "Wide 16:9"]]} />
          ) : null}
          {slug === "rotate" ? (
            <Select label="Turn" value={String(settings.rotate ?? 90)} onChange={(value) => patch(setSettings, { rotate: Number(value) as 90 | 180 | 270 })} options={[["90", "90° clockwise"], ["180", "180°"], ["270", "270° clockwise"]]} />
          ) : null}
          {slug === "flip" ? (
            <Select label="Direction" value={settings.flip ?? "horizontal"} onChange={(value) => patch(setSettings, { flip: value as JobSettings["flip"] })} options={[["horizontal", "Left to right"], ["vertical", "Upside down"]]} />
          ) : null}
          {slug === "speed" ? (
            <Select label="Pace" value={String(settings.speed ?? 1.5)} onChange={(value) => patch(setSettings, { speed: Number(value) })} options={[["0.5", "0.5× slower"], ["1.5", "1.5×"], ["2", "2×"]]} />
          ) : null}
          {slug === "loop" ? (
            <Select label="Repeats" value={String(settings.loops ?? 2)} onChange={(value) => patch(setSettings, { loops: Number(value) })} options={[["2", "2 times"], ["3", "3 times"], ["4", "4 times"], ["6", "6 times"]]} />
          ) : null}
          {slug === "stop-motion" ? (
            <Select label="Keep a frame every" value={String(settings.stopEvery ?? 4)} onChange={(value) => patch(setSettings, { stopEvery: Number(value) })} options={[["2", "2nd frame"], ["3", "3rd frame"], ["4", "4th frame"], ["6", "6th frame"]]} />
          ) : null}
          {slug === "convert" ? (
            <Select label="Format" value={settings.container ?? "mp4"} onChange={(value) => patch(setSettings, { container: value as JobSettings["container"] })} options={[["mp4", "MP4"], ["mov", "MOV"], ["webm", "WebM"]]} />
          ) : null}
          {slug === "audio-convert" ? (
            <Select label="Format" value={settings.audioContainer ?? "wav"} onChange={(value) => patch(setSettings, { audioContainer: value as JobSettings["audioContainer"] })} options={audioFormats} />
          ) : null}
          {slug === "filter" ? (
            <Select label="Look" value={settings.filter ?? "vivid"} onChange={(value) => patch(setSettings, { filter: value as JobSettings["filter"] })} options={[["vivid", "Vivid"], ["grayscale", "Black and white"], ["warm", "Warm"], ["cool", "Cool"], ["vintage", "Vintage"], ["fade", "Fade"]]} />
          ) : null}
          {slug === "adjust" ? (
            <div className="grid gap-3">
              <Range label="Brightness" min={0.6} max={1.6} step={0.05} value={settings.brightness ?? 1} onChange={(value) => patch(setSettings, { brightness: value })} />
              <Range label="Contrast" min={0.6} max={1.6} step={0.05} value={settings.contrast ?? 1} onChange={(value) => patch(setSettings, { contrast: value })} />
              <Range label="Saturation" min={0} max={2} step={0.05} value={settings.saturation ?? 1} onChange={(value) => patch(setSettings, { saturation: value })} />
              <Range label="Vignette" min={0} max={0.85} step={0.05} value={settings.vignette ?? 0} onChange={(value) => patch(setSettings, { vignette: value })} />
            </div>
          ) : null}
          {slug === "add-text" ? (
            <TextField label="Line of text" value={settings.text ?? ""} onChange={(value) => patch(setSettings, { text: value })} />
          ) : null}
          {slug === "add-emoji" ? (
            <TextField label="Emoji" value={settings.emoji ?? ""} onChange={(value) => patch(setSettings, { emoji: value })} />
          ) : null}
          {slug === "add-shape" ? (
            <Select label="Shape" value={settings.shape ?? "circle"} onChange={(value) => patch(setSettings, { shape: value as JobSettings["shape"] })} options={[["circle", "Circle"], ["box", "Box"], ["arrow", "Arrow"]]} />
          ) : null}
          {slug === "volume" ? (
            <div className="grid gap-3">
              <Range label="Volume" min={0} max={2} step={0.05} value={settings.volume ?? 1} onChange={(value) => patch(setSettings, { volume: value })} />
              <NumberField label="Fade in (seconds)" value={settings.fadeIn ?? 0} onChange={(value) => patch(setSettings, { fadeIn: value })} />
              <NumberField label="Fade out (seconds)" value={settings.fadeOut ?? 0} onChange={(value) => patch(setSettings, { fadeOut: value })} />
            </div>
          ) : null}
          {slug === "gif-maker" ? (
            <Select label="Frames per second" value={String(settings.gifFps ?? 8)} onChange={(value) => patch(setSettings, { gifFps: Number(value) })} options={[["5", "5"], ["8", "8"], ["12", "12"]]} />
          ) : null}
          {slug === "gif-editor" ? (
            <div className="grid gap-3">
              <NumberField label="Trim start (seconds)" value={settings.trimStart ?? 0} onChange={(value) => patch(setSettings, { trimStart: value })} />
              <NumberField label="Trim end (seconds, 0 keeps the rest)" value={settings.gifTrimEnd ?? 0} onChange={(value) => patch(setSettings, { gifTrimEnd: value })} />
              <NumberField label="Speed" value={settings.gifSpeed ?? 1} onChange={(value) => patch(setSettings, { gifSpeed: value })} />
              <NumberField label="Max width" value={settings.gifWidth ?? 240} onChange={(value) => patch(setSettings, { gifWidth: value })} />
            </div>
          ) : null}
          {slug === "slideshow" ? (
            <NumberField label="Seconds per photo" value={settings.slideSeconds ?? 2} onChange={(value) => patch(setSettings, { slideSeconds: value })} />
          ) : null}
          {slug === "image-convert" ? (
            <Select label="Format" value={settings.imageFormat ?? "png"} onChange={(value) => patch(setSettings, { imageFormat: value as JobSettings["imageFormat"] })} options={[["png", "PNG"], ["jpeg", "JPEG"], ["webp", "WebP"], ["bmp", "BMP"], ["svg", "SVG"]]} />
          ) : null}
          {slug === "dpi" ? (
            <NumberField label="DPI" value={settings.dpi ?? 300} onChange={(value) => patch(setSettings, { dpi: value })} />
          ) : null}
          {slug === "meme" ? (
            <div className="grid gap-3">
              <TextField label="Top line" value={settings.memeTop ?? ""} onChange={(value) => patch(setSettings, { memeTop: value })} />
              <TextField label="Bottom line" value={settings.memeBottom ?? ""} onChange={(value) => patch(setSettings, { memeBottom: value })} />
            </div>
          ) : null}
          {slug === "merge" ? (
            <label className="flex items-center gap-3 text-sm text-slate-300">
              <input type="checkbox" checked={Boolean(settings.dip)} onChange={(event) => patch(setSettings, { dip: event.target.checked })} />
              Dip to black between clips
            </label>
          ) : null}
          {slug === "trim" || slug === "cut-audio" ? (
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Start (seconds)" value={settings.trimStart ?? 0} onChange={(value) => patch(setSettings, { trimStart: value })} />
              <NumberField label="End (seconds)" value={settings.trimEnd ?? 5} onChange={(value) => patch(setSettings, { trimEnd: value })} />
            </div>
          ) : null}
          {slug === "split" ? <NumberField label="Split at (seconds)" value={settings.splitAt ?? 1} onChange={(value) => patch(setSettings, { splitAt: value })} /> : null}
        </div>

        <button type="button" disabled={!ready || phase === "running"} onClick={() => void run()} className="mt-8 w-full rounded-full bg-violet-500 py-4 text-sm font-semibold text-white shadow-glow disabled:cursor-not-allowed disabled:bg-violet-500/30">
          {phase === "running" ? "Working..." : phase === "done" ? "Run again" : "Export"}
        </button>
        {phase === "running" ? (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-violet-400" style={{ width: `${percent}%` }} />
          </div>
        ) : null}
        {error ? <p className="mt-4 text-sm text-rose-300">{error}</p> : null}
      </main>
    </div>
  );
}

function patch(setSettings: (update: (current: JobSettings) => JobSettings) => void, partial: Partial<JobSettings>) {
  setSettings((current) => ({ ...current, ...partial }));
}

function acceptFor(tool: StudioTool): string {
  if (tool.slug === "merge") return "video/*,image/*,.mp4,.mov,.webm,.png,.jpg,.jpeg,.webp";
  if (tool.slug === "slideshow") return "image/*,.png,.jpg,.jpeg,.webp,.gif";
  if (tool.slug === "merge-audio" || tool.input === "audio") return "audio/*,video/*,.mp3,.wav,.ogg,.flac,.m4a,.mp4,.webm";
  if (tool.input === "image") return "image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp";
  if (tool.input === "gif") return "image/gif,.gif";
  return "video/*,.mp4,.mov,.webm";
}

function extensionFor(blob: Blob): string {
  const type = blob.type;
  if (type.includes("gif")) return "gif";
  if (type.includes("png")) return "png";
  if (type.includes("jpeg")) return "jpg";
  if (type.includes("webp")) return "webp";
  if (type.includes("bmp")) return "bmp";
  if (type.includes("svg")) return "svg";
  if (type.includes("wav")) return "wav";
  if (type.includes("mpeg") || type.includes("mp3")) return "mp3";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("flac")) return "flac";
  if (type.includes("webm")) return "webm";
  if (type.includes("quicktime")) return "mov";
  return "mp4";
}

function FileDrop({
  label,
  accept,
  multiple,
  onPick,
}: {
  label: string;
  accept: string;
  multiple?: boolean;
  onPick: (files: File[]) => void;
}) {
  return (
    <label className="mt-4 flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed border-white/15 bg-white/[0.03] px-6 text-center hover:border-violet-400/70">
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        onChange={(event) => {
          const picked = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (picked.length) onPick(picked);
        }}
      />
      <span className="text-sm font-semibold">{label}</span>
      <span className="mt-2 text-sm text-slate-500">Up to 250 MB. Processed in this browser.</span>
    </label>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<[string, string]> }) {
  return (
    <label className="block text-sm text-slate-400">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-white outline-none focus:border-violet-400">
        {options.map(([optionValue, optionLabel]) => (
          <option key={optionValue} value={optionValue}>
            {optionLabel}
          </option>
        ))}
      </select>
    </label>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm text-slate-400">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-white outline-none focus:border-violet-400" />
    </label>
  );
}

function Range({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block text-sm text-slate-400">
      {label} · {value.toFixed(2)}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="mt-2 w-full" />
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block text-sm text-slate-400">
      {label}
      <input type="number" min={0} step={0.1} value={value} onChange={(event) => onChange(Number(event.target.value))} className="mt-1.5 w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-white outline-none focus:border-violet-400" />
    </label>
  );
}
