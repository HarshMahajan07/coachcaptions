"use client";

import { memo, useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { Document } from "@tscaps/engine";

export const TranscriptEditor = memo(function TranscriptEditor({
  document,
  timeRef,
  onSeek,
  onCommit,
}: {
  document: Document;
  timeRef: RefObject<number>;
  onSeek: (seconds: number) => void;
  onCommit: (wordId: string, text: string) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const words = document.getWords().filter((word) => word.text.trim().length > 0);

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const root = rootRef.current;
      const time = timeRef.current ?? 0;
      if (root) {
        for (const node of root.querySelectorAll<HTMLElement>("[data-start]")) {
          const start = Number(node.dataset.start);
          const end = Number(node.dataset.end);
          node.classList.toggle("is-spoken", time >= start && time < end);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [document, timeRef]);

  return (
    <div
      ref={rootRef}
      className="max-h-56 overflow-y-auto rounded-2xl border border-white/10 bg-black/40 p-4 text-[15px] leading-8 text-slate-200"
    >
      {words.map((word) => (
        <span key={word.id}>
          <span
            contentEditable
            suppressContentEditableWarning
            spellCheck
            role="textbox"
            data-start={word.time.start}
            data-end={word.time.end}
            className="cursor-text rounded px-0.5 outline-none hover:bg-white/5 focus:bg-violet-500/20"
            onClick={() => onSeek(word.time.start)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            onBlur={(event) => {
              const next = event.currentTarget.textContent ?? "";
              if (!next.trim()) {
                event.currentTarget.textContent = word.text;
                return;
              }
              onCommit(word.id, next);
            }}
          >
            {word.text}
          </span>{" "}
        </span>
      ))}
    </div>
  );
});
