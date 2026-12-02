"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from "react";
import type { Document } from "@tscaps/engine";
import type { CaptionPreset } from "@/lib/presets";

export function VideoStage({
  videoUrl,
  videoRef,
  timeRef,
  document,
  preset,
  frame,
  frameMode,
  onMove,
}: {
  videoUrl: string | null;
  videoRef: RefObject<HTMLVideoElement | null>;
  timeRef: RefObject<number>;
  document: Document | null;
  preset: CaptionPreset;
  frame: { width: number; height: number } | null;
  frameMode: "original" | "reel";
  onMove?: (x: number, y: number) => void;
}) {
  const [time, setTime] = useState(0);
  const [paused, setPaused] = useState(true);
  const stageRef = useRef<HTMLDivElement>(null);

  const dragCaption = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!onMove || !stageRef.current) return;
    event.stopPropagation();
    const frameBox = stageRef.current.getBoundingClientRect();
    const caption = event.currentTarget;
    const box = caption.getBoundingClientRect();
    const originX = event.clientX;
    const originY = event.clientY;
    const centerX = (box.left + box.width / 2 - frameBox.left) / frameBox.width;
    const centerY = (box.top + box.height / 2 - frameBox.top) / frameBox.height;
    const halfX = box.width / 2 / frameBox.width;
    const halfY = box.height / 2 / frameBox.height;
    const place = (pointer: PointerEvent) => {
      const frame = stageRef.current?.getBoundingClientRect();
      if (!frame || frame.width === 0 || frame.height === 0) return;
      onMove(
        clampAxis(centerX + (pointer.clientX - originX) / frame.width, halfX),
        clampAxis(centerY + (pointer.clientY - originY) / frame.height, halfY),
      );
    };
    const finish = (pointer: PointerEvent) => {
      place(pointer);
      caption.removeEventListener("pointermove", place);
      caption.removeEventListener("pointerup", finish);
      caption.removeEventListener("pointercancel", finish);
      window.removeEventListener("pointermove", place);
      window.removeEventListener("pointerup", finish);
    };
    caption.addEventListener("pointermove", place);
    caption.addEventListener("pointerup", finish);
    caption.addEventListener("pointercancel", finish);
    window.addEventListener("pointermove", place);
    window.addEventListener("pointerup", finish);
    try {
      caption.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is already gone still follows the window listeners.
    }
  };

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) {
        timeRef.current = video.currentTime;
        setTime(video.currentTime);
        setPaused(video.paused);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [timeRef, videoRef, videoUrl]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
  };

  const shown = frameMode === "reel" ? { width: 9, height: 16 } : (frame ?? { width: 16, height: 9 });
  const fit = frameMode === "reel" ? "object-cover" : "object-contain";

  return (
    <div className="flex h-full min-h-0 w-full items-center justify-center p-4 [container-type:size] lg:p-6">
      <div
        className="relative overflow-hidden rounded-[28px] bg-zinc-950 shadow-[0_30px_80px_rgba(0,0,0,0.45)] ring-1 ring-white/10 [container-type:size]"
        ref={stageRef}
        style={{
          aspectRatio: `${shown.width} / ${shown.height}`,
          width: `min(100cqw, calc(100cqh * ${shown.width} / ${shown.height}))`,
        }}
      >
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            className={`h-full w-full ${fit}`}
            playsInline
            onClick={toggle}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center px-8 text-center">
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-violet-300/80">Preview</p>
            <p className="mt-3 max-w-[14rem] text-sm leading-6 text-slate-400">Drop a clip. The words land on this frame.</p>
          </div>
        )}
        {document ? (
          <CaptionLayer document={document} preset={preset} time={time} onDrag={onMove ? dragCaption : undefined} />
        ) : (
          <SampleCaption preset={preset} onDrag={onMove ? dragCaption : undefined} />
        )}
        {videoUrl ? (
          <button
            type="button"
            onClick={toggle}
            className="absolute bottom-4 left-4 rounded-full bg-black/55 px-3 py-1.5 text-xs font-medium text-white backdrop-blur"
          >
            {paused ? "Play" : "Pause"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function SampleCaption({
  preset,
  onDrag,
}: {
  preset: CaptionPreset;
  onDrag?: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const alignment = preset.alignment;
  const translateX = alignment.horizontalAlign === "center" ? "-50%" : "0";
  const translateY = alignment.verticalAlign === "bottom" ? "-100%" : alignment.verticalAlign === "center" ? "-50%" : "0";
  return (
    <div className="pointer-events-none absolute inset-0">
      <div
        className={`absolute w-[92%] text-center text-[7cqh] leading-none text-white ${onDrag ? "pointer-events-auto cursor-grab touch-none active:cursor-grabbing" : ""}`}
        style={{
          left: `${alignment.horizontalOffset * 100}%`,
          top: `${alignment.verticalOffset * 100}%`,
          transform: `translate(${translateX}, ${translateY})`,
          fontFamily: preset.id === "hormozi" ? "Impact, Haettenschweiler, sans-serif" : "Segoe UI, sans-serif",
          textTransform: preset.id === "hormozi" ? "uppercase" : "none",
          letterSpacing: preset.id === "luxury" ? "0.08em" : "0",
          color: preset.id === "hormozi" ? "#ffe500" : "#ffffff",
          fontWeight: preset.id === "hormozi" ? 400 : 600,
        }}
        onPointerDown={onDrag}
        role={onDrag ? "button" : undefined}
        aria-label={onDrag ? "Drag caption" : undefined}
        tabIndex={onDrag ? 0 : undefined}
      >
        {preset.id === "storyteller" ? (
          <span className="rounded-md bg-white/15 px-[0.35em] py-[0.12em]">{preset.sample}</span>
        ) : (
          preset.sample
        )}
      </div>
    </div>
  );
}

function CaptionLayer({
  document,
  preset,
  time,
  onDrag,
}: {
  document: Document;
  preset: CaptionPreset;
  time: number;
  onDrag?: (event: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const segments = document.getActiveSegments(time);
  return (
    <div className="reel-captions pointer-events-none absolute inset-0">
      <style>{preset.css}</style>
      {segments.map((segment, index) => (
        <div
          key={segment.id}
          className={`${segment.getCssClasses(time).join(" ")} ${onDrag ? "pointer-events-auto cursor-grab touch-none active:cursor-grabbing" : ""}`}
          style={segmentStyle(segment, preset, time, index)}
          onPointerDown={onDrag}
          role={onDrag ? "button" : undefined}
          aria-label={onDrag ? "Drag caption" : undefined}
          tabIndex={onDrag ? 0 : undefined}
        >
          {segment.lines.map((line) => (
            <div
              key={line.id}
              className={line.getCssClasses(time).join(" ")}
              style={line.getCssVariables(time, { segTime: segment.time })}
            >
              {line.words.map((word, wordIndex) => (
                <span
                  key={word.id}
                  className={word.getCssClasses(time).join(" ")}
                  style={word.getCssVariables(time, { segTime: segment.time, indexInLine: wordIndex })}
                >
                  {word.text}
                </span>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function segmentStyle(
  segment: { getCssVariables: (time: number, ctx: { indexInSection: number }) => Record<string, string> },
  preset: CaptionPreset,
  time: number,
  index: number,
): CSSProperties {
  const alignment = preset.alignment;
  const translateX = alignment.horizontalAlign === "center" ? "-50%" : "0";
  const translateY =
    alignment.verticalAlign === "bottom" ? "-100%" : alignment.verticalAlign === "center" ? "-50%" : "0";
  return {
    position: "absolute",
    left: `${alignment.horizontalOffset * 100}%`,
    top: `${alignment.verticalOffset * 100}%`,
    width: "92%",
    transform: `translate(${translateX}, ${translateY})`,
    ...segment.getCssVariables(time, { indexInSection: index }),
    ...preset.inlineStyles,
  };
}

function clampAxis(value: number, half: number): number {
  const edge = Math.min(0.5, Math.max(0.04, half));
  return Math.min(1 - edge, Math.max(edge, value));
}
