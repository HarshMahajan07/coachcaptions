"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CaptionTimeline } from "@/components/CaptionTimeline";
import { StudioHeader } from "@/components/StudioHeader";
import type { Document } from "@tscaps/engine";
import { TranscriptEditor } from "@/components/TranscriptEditor";
import { VideoStage } from "@/components/VideoStage";
import { documentFromWords, renameSegment, replaceWordText, retimeSegment, wordsFromDocument } from "@/lib/documentWords";
import { captionsFromSrt } from "@/lib/importSrt";
import { clearUpload, peekUpload } from "@/lib/pendingUpload";
import { downloadBlob, exportReel, type FrameMode } from "@/lib/exportReel";
import { layoutCaptions } from "@/lib/layoutCaptions";
import { LANGUAGES, languageLabel, POPULAR_LANGUAGE_IDS } from "@/lib/languages";
import { exceedsFreeLimits, FREE_LIMIT_MESSAGE, FREE_MAX_SECONDS, isAcceptedVideo, estimateTranscribeSeconds, formatEstimate } from "@/lib/limits";
import { documentToSrt, documentToVtt, downloadText } from "@/lib/exportSubtitles";
import type { AlignmentConfig } from "@tscaps/engine";
import { PRESETS, presetById, type PresetId } from "@/lib/presets";
import { probeVideo } from "@/lib/probeVideo";
import { transcribeVideo, type TranscribeProgress } from "@/lib/transcribe";

type Phase = "idle" | "listening" | "styling" | "ready" | "exporting";

export function Editor() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const timeRef = useRef(0);
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [presetId, setPresetId] = useState<PresetId>("hormozi");
  const [languageId, setLanguageId] = useState("");
  const [clipSeconds, setClipSeconds] = useState<number | null>(null);
  const [frame, setFrame] = useState<{ width: number; height: number } | null>(null);
  const [frameMode, setFrameMode] = useState<FrameMode>("original");
  const [placement, setPlacement] = useState<{ x: number; y: number } | null>(null);
  const [document, setDocument] = useState<Document | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [listenProgress, setListenProgress] = useState<TranscribeProgress | null>(null);
  const [exportPercent, setExportPercent] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 4600);
  }, []);

  const replaceVideo = useCallback((next: File | null, url: string | null) => {
    setVideoUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return url;
    });
    setFile(next);
    setDocument(null);
    setClipSeconds(null);
    setFrame(null);
    setPlacement(null);
    setPhase("idle");
    timeRef.current = 0;
  }, []);

  const captionClip = useCallback(
    async (source: File, spokenLanguage: string, styleId: PresetId) => {
      setPhase("listening");
      setListenProgress({ phase: "listening", ratio: null });
      try {
        const flat = await transcribeVideo(source, setListenProgress, spokenLanguage || null);
        const laidOut = await layoutCaptions(source, flat, presetById(styleId));
        setDocument(laidOut);
        setPhase("ready");
      } catch (error) {
        setPhase("idle");
        showToast(error instanceof Error ? error.message : "Transcription failed.");
      } finally {
        setListenProgress(null);
      }
    },
    [showToast],
  );

  const applySrt = useCallback(
    async (srtFile: File) => {
      if (!file) {
        showToast("Choose a video first, then add the SRT.");
        return;
      }
      if (phase === "listening" || phase === "exporting" || phase === "styling") {
        showToast("Let this clip finish first.");
        return;
      }
      setPhase("listening");
      setListenProgress(null);
      try {
        const text = await srtFile.text();
        const laidOut = await captionsFromSrt(file, text, presetById(presetId));
        setDocument(laidOut);
        setPhase("ready");
      } catch (error) {
        setPhase(document ? "ready" : "idle");
        showToast(error instanceof Error ? error.message : "That SRT couldn't be read.");
      }
    },
    [document, file, phase, presetId, showToast],
  );

  const acceptFile = useCallback(
    async (next: File) => {
      if (phase === "listening" || phase === "exporting" || phase === "styling") {
        showToast("Let this clip finish first.");
        return;
      }
      if (!isAcceptedVideo(next)) {
        showToast("Upload an MP4 or MOV.");
        return;
      }
      try {
        const meta = await probeVideo(next);
        if (exceedsFreeLimits(next, meta.duration)) {
          showToast(FREE_LIMIT_MESSAGE);
          return;
        }
        const estimate = formatEstimate(estimateTranscribeSeconds(meta.duration, next.size));
        showToast(
          `On-device captioning estimates ${estimate} for ${formatClock(meta.duration)} on this device. Keep this tab open. Tip: trim long clips first in Tools > Trim.`
        );
        replaceVideo(next, URL.createObjectURL(next));
        setClipSeconds(meta.duration);
        setFrame({ width: meta.width, height: meta.height });
        setFrameMode(meta.width >= meta.height ? "original" : "reel");
        void captionClip(next, languageId, presetId);
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Could not open that video.");
      }
    },
    [captionClip, languageId, phase, presetId, replaceVideo, showToast],
  );

  useEffect(() => {
    const pending = peekUpload();
    if (!pending) return;
    const timer = window.setTimeout(() => {
      clearUpload();
      void acceptFile(pending);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [acceptFile]);

  const choosePreset = useCallback(
    async (id: PresetId) => {
      setPresetId(id);
      if (!file || !document) return;
      setPhase("styling");
      try {
        const words = await wordsFromDocument(document);
        const flat = await documentFromWords(words);
        const laidOut = await layoutCaptions(file, flat, presetById(id));
        setDocument(laidOut);
        setPhase("ready");
      } catch (error) {
        setPhase("ready");
        showToast(error instanceof Error ? error.message : "Could not apply that style.");
      }
    },
    [document, file, showToast],
  );

  const seekTo = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = seconds;
    timeRef.current = seconds;
  }, []);

  const retimeCue = useCallback(
    (segmentId: string, start: number, end: number) => {
      if (!document || !clipSeconds) return;
      const boundedStart = Math.max(0, Math.min(start, clipSeconds - 0.12));
      const boundedEnd = Math.max(boundedStart + 0.12, Math.min(end, clipSeconds));
      void retimeSegment(document, segmentId, boundedStart, boundedEnd).then(setDocument);
    },
    [clipSeconds, document],
  );

  const renameCue = useCallback(
    (segmentId: string, text: string) => {
      if (!document) return;
      void renameSegment(document, segmentId, text).then((next) => {
        if (next !== document) setDocument(next);
      });
    },
    [document],
  );

  const commitWord = useCallback(
    (wordId: string, text: string) => {
      if (!document) return;
      void replaceWordText(document, wordId, text).then((next) => {
        if (next !== document) setDocument(next);
      });
    },
    [document],
  );

  const exportVideo = useCallback(async () => {
    if (!file || !document) return;
    setPhase("exporting");
    setExportPercent(0);
    try {
      const blob = await exportReel(file, document, placedPreset(presetById(presetId), placement), {
        width: frame?.width ?? 1080,
        height: frame?.height ?? 1920,
        mode: frameMode,
      }, setExportPercent);
      const stem = file.name.replace(/\.[^.]+$/, "") || "video";
      downloadBlob(blob, `${stem}-captioned.mp4`);
      setPhase("ready");
    } catch (error) {
      setPhase("ready");
      showToast(error instanceof Error ? error.message : "Export failed.");
    }
  }, [document, file, frame, frameMode, placement, presetId, showToast]);

  const exportSubtitles = useCallback(
    async (kind: "srt" | "vtt") => {
      if (!file || !document) return;
      try {
        const text = kind === "srt" ? await documentToSrt(document) : await documentToVtt(document);
        const stem = file.name.replace(/\.[^.]+$/, "") || "video";
        downloadText(`${stem}.${kind}`, text, kind === "srt" ? "application/x-subrip;charset=utf-8" : "text/vtt;charset=utf-8");
        showToast(`${kind.toUpperCase()} downloaded — edit it anywhere.`);
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Subtitle export failed.");
      }
    },
    [document, file, showToast],
  );

  const busy = phase === "listening" || phase === "styling" || phase === "exporting";
  const preset = placedPreset(presetById(presetId), placement);

  return (
    <div className="flex h-dvh flex-col bg-black text-slate-100">
      <StudioHeader />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col border-b border-white/10 bg-zinc-950 lg:border-b-0 lg:border-r">
          <div className="flex items-center justify-between gap-3 px-4 pt-3 lg:px-6">
            <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Frame</p>
            <div className="flex rounded-full bg-white/10 p-1 text-xs">
              <button
                type="button"
                onClick={() => setFrameMode("original")}
                className={`rounded-full px-3 py-1 ${frameMode === "original" ? "bg-white text-black" : "text-slate-300"}`}
              >
                Original
              </button>
              <button
                type="button"
                onClick={() => setFrameMode("reel")}
                className={`rounded-full px-3 py-1 ${frameMode === "reel" ? "bg-white text-black" : "text-slate-300"}`}
              >
                Reel 9:16
              </button>
            </div>
          </div>
          <p className="px-4 pb-1 text-[11px] text-slate-500 lg:px-6">
            Drag the caption on the picture to move it.
            {placement ? (
              <button type="button" className="ml-2 text-violet-300" onClick={() => setPlacement(null)}>
                Reset place
              </button>
            ) : null}
          </p>
          <div className="min-h-[38vh] flex-1">
            <VideoStage
              videoUrl={videoUrl}
              videoRef={videoRef}
              timeRef={timeRef}
              document={document}
              preset={preset}
              frame={frame}
              frameMode={frameMode}
              onMove={(x, y) => setPlacement({ x, y })}
            />
          </div>
          {document && clipSeconds ? (
            <CaptionTimeline
              document={document}
              duration={clipSeconds}
              timeRef={timeRef}
              onSeek={seekTo}
              onRetime={retimeCue}
              onRename={renameCue}
            />
          ) : null}
        </section>

        <aside className="flex min-h-0 flex-1 flex-col bg-zinc-950 lg:w-[26.5rem] lg:flex-none">
          <div className="min-h-0 flex-1 space-y-8 overflow-y-auto px-4 py-6 lg:px-6">
            <Step index="01" title="Drop a clip" hint={`MP4 or MOV · up to ${FREE_MAX_SECONDS / 60} min`}>
              <label
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragOver(false);
                  const dropped = event.dataTransfer.files[0];
                  if (dropped) void acceptFile(dropped);
                }}
                className={`flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed px-6 text-center transition ${
                  dragOver ? "border-violet-400 bg-violet-500/10" : "border-white/15 bg-white/[0.03] hover:border-violet-400/70"
                }`}
              >
                <input
                  type="file"
                  accept=".mp4,.mov,video/mp4,video/quicktime"
                  className="sr-only"
                  onChange={(event) => {
                    const selected = event.target.files?.[0];
                    event.target.value = "";
                    if (selected) void acceptFile(selected);
                  }}
                />
                <span className="text-sm font-semibold text-white">{file ? "Drop another clip" : "Drop it. We'll caption it."}</span>
                <span className="mt-2 max-w-[18rem] text-sm leading-6 text-slate-400">
                  {file
                    ? `${file.name}${clipSeconds ? ` · ${formatClock(clipSeconds)}` : ""}`
                    : "MP4 or MOV. Captions start the moment it lands."}
                </span>
              </label>
              <label className={`mt-3 flex cursor-pointer items-center justify-center rounded-full border border-white/15 px-4 py-2.5 text-sm text-slate-200 transition hover:border-white/30 ${busy ? "pointer-events-none opacity-40" : ""}`}>
                Use an SRT instead
                <input
                  type="file"
                  accept=".srt,text/plain"
                  className="sr-only"
                  onChange={(event) => {
                    const selected = event.target.files?.[0];
                    event.target.value = "";
                    if (selected) void applySrt(selected);
                  }}
                />
              </label>
            </Step>

            <Step index="02" title="Language" hint={languageLabel(languageId)}>
              <div className="flex flex-wrap gap-2">
                {POPULAR_LANGUAGE_IDS.map((id) => {
                  const selected = id === languageId;
                  return (
                    <button
                      key={id || "auto"}
                      type="button"
                      disabled={busy}
                      onClick={() => setLanguageId(id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition disabled:opacity-40 ${
                        selected ? "bg-white text-black" : "bg-white/10 text-slate-200 hover:bg-white/15"
                      }`}
                    >
                      {languageLabel(id)}
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 block text-xs text-slate-500">
                More languages
                <select
                  value={languageId}
                  disabled={busy}
                  onChange={(event) => setLanguageId(event.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-sm text-white outline-none focus:border-violet-400"
                >
                  {LANGUAGES.map((language) => (
                    <option key={language.id || "auto"} value={language.id}>
                      {language.label}
                    </option>
                  ))}
                </select>
              </label>
              {phase === "listening" ? (
                <div className="mt-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-4">
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-violet-400/30 border-t-violet-300" />
                  <div>
                    <p className="text-sm font-medium">AI is listening...</p>
                    <p className="text-xs text-slate-500">
                      {listenProgress ? listenLabel(listenProgress) : "Reading the subtitle file"}
                    </p>
                  </div>
                </div>
              ) : file ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void captionClip(file, languageId, presetId)}
                  className="mt-3 w-full rounded-full bg-white px-4 py-3 text-sm font-semibold text-black transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-500"
                >
                  {document ? `Caption again in ${languageLabel(languageId)}` : "Caption this clip"}
                </button>
              ) : null}
            </Step>

            <Step index="03" title="Pick a look" hint="Tap one. It updates live.">
              {phase === "styling" ? <p className="mb-3 text-xs text-slate-400">Applying the look...</p> : null}
              <div className="grid grid-cols-3 gap-2">
                {PRESETS.map((item) => {
                  const selected = item.id === presetId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={busy}
                      onClick={() => void choosePreset(item.id)}
                      className={`rounded-2xl border p-2.5 text-left transition disabled:opacity-40 ${
                        selected ? "border-violet-400 bg-violet-500/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"
                      }`}
                    >
                      <div className="mb-2 flex h-14 items-end overflow-hidden rounded-xl bg-black px-2 pb-2">
                        <PresetSample id={item.id} text={item.sample} />
                      </div>
                      <p className="text-[11px] font-semibold leading-4">{item.name}</p>
                    </button>
                  );
                })}
              </div>
            </Step>

            {document ? (
              <Step index="04" title="Fix a word" hint="Or drag the caption on the timeline.">
                <TranscriptEditor document={document} timeRef={timeRef} onSeek={seekTo} onCommit={commitWord} />
              </Step>
            ) : null}
          </div>

          <div className="shrink-0 border-t border-white/10 px-4 py-4 lg:px-6">
            <button
              type="button"
              disabled={!document || busy}
              onClick={() => void exportVideo()}
              className="w-full rounded-full bg-violet-500 px-4 py-4 text-sm font-semibold text-white shadow-glow transition enabled:hover:bg-violet-400 disabled:cursor-not-allowed disabled:bg-violet-500/30 disabled:text-violet-100/50 disabled:shadow-none"
            >
              {phase === "exporting" ? "Rendering..." : frameMode === "reel" ? "Export Reel" : "Export video"}
            </button>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(["srt", "vtt"] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  disabled={!document || busy}
                  onClick={() => void exportSubtitles(kind)}
                  className="rounded-full border border-white/15 px-3 py-2.5 text-xs font-semibold text-slate-100 transition enabled:hover:border-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Download {kind.toUpperCase()}
                </button>
              ))}
            </div>
            {phase === "exporting" ? (
              <div className="mt-3">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-violet-400 transition-[width]" style={{ width: `${exportPercent}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-400">{exportPercent}% burned in</p>
              </div>
            ) : (
              <p className="mt-2 text-center text-[11px] text-slate-500">
                {frameMode === "reel" ? "9:16 MP4, captions burned in" : "Same frame as the video, captions burned in"}
                {document ? " · SRT/VTT for editors" : ""}
              </p>
            )}
          </div>
        </aside>
      </div>

      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <p className="pointer-events-auto max-w-md rounded-full border border-white/10 bg-zinc-900 px-4 py-3 text-center text-sm text-slate-100 shadow-2xl">
            {toast}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function placedPreset(preset: ReturnType<typeof presetById>, placement: { x: number; y: number } | null) {
  if (!placement) return preset;
  const alignment: AlignmentConfig = {
    verticalAlign: "center",
    verticalOffset: placement.y,
    horizontalAlign: "center",
    horizontalOffset: placement.x,
  };
  return { ...preset, alignment };
}

function Step({
  index,
  title,
  hint,
  children,
}: {
  index: string;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight">
          <span className="mr-2 font-mono text-[11px] text-violet-300/80">{index}</span>
          {title}
        </h2>
        <p className="text-[11px] text-slate-500">{hint}</p>
      </div>
      {children}
    </section>
  );
}

function PresetSample({ id, text }: { id: PresetId; text: string }) {
  if (id === "hormozi") {
    return (
      <span className="text-2xl uppercase tracking-tight text-yellow-300" style={{ fontFamily: "Impact, Haettenschweiler, sans-serif" }}>
        {text}
      </span>
    );
  }
  if (id === "luxury") {
    return <span className="text-sm font-medium tracking-[0.22em] text-white">{text}</span>;
  }
  return <span className="rounded-md bg-white/15 px-2 py-1 text-sm font-semibold text-white">{text}</span>;
}

function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  const remain = whole % 60;
  return `${minutes}:${remain.toString().padStart(2, "0")}`;
}

function listenLabel(progress: TranscribeProgress | null): string {
  if (!progress || progress.ratio === null) return "Reading the audio on your device";
  const percent = Math.round(progress.ratio * 100);
  if (progress.phase === "model") return `Loading the speech model · ${percent}%`;
  if (progress.phase === "audio") return `Reading the audio · ${percent}%`;
  return `Transcribing · ${percent}%`;
}
