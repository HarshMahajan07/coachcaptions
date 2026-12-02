"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import type { Document } from "@tscaps/engine";

interface Cue {
  id: string;
  text: string;
  start: number;
  end: number;
}

export function CaptionTimeline({
  document,
  duration,
  timeRef,
  onSeek,
  onRetime,
  onRename,
}: {
  document: Document;
  duration: number;
  timeRef: RefObject<number>;
  onSeek: (seconds: number) => void;
  onRetime: (segmentId: string, start: number, end: number) => void;
  onRename: (segmentId: string, text: string) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [time, setTime] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ id: string; start: number; end: number } | null>(null);

  const cues = document
    .getSegments()
    .filter((segment) => segment.getText().trim().length > 0)
    .map((segment) => ({
      id: segment.id,
      text: segment.getText().replace(/\s+/g, " ").trim(),
      start: segment.time.start,
      end: segment.time.end,
    }));
  const visible = cues.map((cue) => (draft && draft.id === cue.id ? { ...cue, start: draft.start, end: draft.end } : cue));
  const selected = visible.find((cue) => cue.id === selectedId) ?? null;
  const pixelsPerSecond = Math.max(72, width / Math.max(duration, 0.1));
  const trackWidth = Math.max(width, duration * pixelsPerSecond);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const observer = new ResizeObserver(() => setWidth(scroller.clientWidth));
    observer.observe(scroller);
    setWidth(scroller.clientWidth);
    return () => observer.disconnect();
  }, []);

  const shownTime = useRef(0);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const next = timeRef.current ?? 0;
      const moved = Math.abs(next - shownTime.current) > 0.02;
      shownTime.current = next;
      setTime(next);
      const scroller = scrollerRef.current;
      if (moved && scroller && duration > 0) {
        const playhead = (next / duration) * trackWidth;
        const viewStart = scroller.scrollLeft;
        const viewEnd = viewStart + scroller.clientWidth;
        if (playhead < viewStart + 24 || playhead > viewEnd - 24) {
          scroller.scrollLeft = Math.max(0, playhead - scroller.clientWidth * 0.35);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, timeRef, trackWidth]);

  const seekFromPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const scroller = scrollerRef.current;
    if (!scroller || duration <= 0) return;
    const rect = scroller.getBoundingClientRect();
    const seconds = ((event.clientX - rect.left + scroller.scrollLeft) / trackWidth) * duration;
    onSeek(Math.min(duration, Math.max(0, seconds)));
  };

  const beginDrag = (event: ReactPointerEvent<HTMLElement>, cue: Cue, index: number, edge: "move" | "start" | "end") => {
    event.stopPropagation();
    event.preventDefault();
    const originX = event.clientX;
    const origin = { start: cue.start, end: cue.end };
    setSelectedId(cue.id);
    onSeek(cue.start);
    event.currentTarget.setPointerCapture(event.pointerId);
    const move = (pointer: PointerEvent) => {
      const delta = (pointer.clientX - originX) / pixelsPerSecond;
      const next =
        edge === "move"
          ? clampMove(origin.start + delta, origin.end - origin.start, index, cues, duration)
          : clampEdge(edge, origin, delta, index, cues, duration);
      setDraft({ id: cue.id, ...next });
    };
    const finish = (pointer: PointerEvent) => {
      const delta = (pointer.clientX - originX) / pixelsPerSecond;
      const next =
        edge === "move"
          ? clampMove(origin.start + delta, origin.end - origin.start, index, cues, duration)
          : clampEdge(edge, origin, delta, index, cues, duration);
      setDraft(null);
      if (Math.abs(next.start - origin.start) > 0.01 || Math.abs(next.end - origin.end) > 0.01) onRetime(cue.id, next.start, next.end);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
  };

  return (
    <div className="border-t border-white/10 bg-black px-4 py-3">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold text-slate-200">Caption timeline</p>
        <p className="font-mono text-[11px] text-slate-500">
          {formatClock(time)} / {formatClock(duration)}
        </p>
      </div>
      <div ref={scrollerRef} className="overflow-x-auto" onPointerDown={seekFromPointer}>
        <div className="relative h-16" style={{ width: trackWidth }}>
          <div className="absolute inset-x-0 top-0 h-px bg-white/10" />
          {rulerMarks(duration, pixelsPerSecond)}
          {visible.map((cue, index) => (
            <button
              key={cue.id}
              type="button"
              onPointerDown={(event) => beginDrag(event, cues[index], index, "move")}
              className={`absolute top-5 flex h-9 items-center overflow-hidden rounded-lg border px-2 text-left text-[11px] font-medium ${
                cue.id === selectedId ? "border-violet-300 bg-violet-500 text-white" : "border-white/10 bg-white/10 text-slate-100 hover:bg-white/15"
              }`}
              style={{ left: (cue.start / duration) * trackWidth, width: Math.max(28, ((cue.end - cue.start) / duration) * trackWidth) }}
            >
              <span
                className="absolute inset-y-0 left-0 w-2 cursor-ew-resize"
                onPointerDown={(event) => beginDrag(event, cues[index], index, "start")}
              />
              <span className="truncate px-2">{cue.text}</span>
              <span
                className="absolute inset-y-0 right-0 w-2 cursor-ew-resize"
                onPointerDown={(event) => beginDrag(event, cues[index], index, "end")}
              />
            </button>
          ))}
          <div className="pointer-events-none absolute inset-y-0 w-px bg-white" style={{ left: duration > 0 ? (time / duration) * trackWidth : 0 }} />
        </div>
      </div>
      {selected ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_7rem_7rem]">
          <label className="block text-[11px] text-slate-500">
            Caption
            <input
              key={selected.id}
              defaultValue={selected.text}
              onBlur={(event) => onRename(selected.id, event.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-violet-400"
            />
          </label>
          <TimeField label="In" value={selected.start} onCommit={(value) => onRetime(selected.id, value, selected.end)} />
          <TimeField label="Out" value={selected.end} onCommit={(value) => onRetime(selected.id, selected.start, value)} />
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-slate-500">Drag a caption to move it. Drag either edge to change when it starts or ends.</p>
      )}
    </div>
  );
}

function TimeField({ label, value, onCommit }: { label: string; value: number; onCommit: (value: number) => void }) {
  return (
    <label className="block text-[11px] text-slate-500">
      {label}
      <input
        key={`${label}-${value.toFixed(2)}`}
        type="number"
        min={0}
        step={0.1}
        defaultValue={value.toFixed(2)}
        onBlur={(event) => onCommit(Number(event.target.value))}
        className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-violet-400"
      />
    </label>
  );
}

function rulerMarks(duration: number, pixelsPerSecond: number) {
  const step = pixelsPerSecond > 140 ? 1 : pixelsPerSecond > 70 ? 2 : 5;
  const marks = [];
  for (let second = 0; second <= duration; second += step) {
    marks.push(
      <span key={second} className="absolute top-0 font-mono text-[10px] text-slate-600" style={{ left: second * pixelsPerSecond }}>
        {formatClock(second)}
      </span>,
    );
  }
  return marks;
}

function clampMove(start: number, span: number, index: number, cues: Cue[], duration: number) {
  const previous = index > 0 ? cues[index - 1].end : 0;
  const next = index < cues.length - 1 ? cues[index + 1].start : duration;
  const maxStart = Math.max(previous, next - span);
  const room = Math.min(Math.max(start, previous), maxStart);
  return { start: room, end: Math.min(next, room + span) };
}

function clampEdge(
  edge: "start" | "end",
  origin: { start: number; end: number },
  delta: number,
  index: number,
  cues: Cue[],
  duration: number,
) {
  const previous = index > 0 ? cues[index - 1].end : 0;
  const next = index < cues.length - 1 ? cues[index + 1].start : duration;
  if (edge === "start") {
    const start = Math.min(origin.end - 0.15, Math.max(previous, origin.start + delta));
    return { start, end: origin.end };
  }
  const end = Math.max(origin.start + 0.15, Math.min(next, origin.end + delta));
  return { start: origin.start, end };
}

function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const remain = whole % 60;
  return `${minutes}:${remain.toString().padStart(2, "0")}`;
}
