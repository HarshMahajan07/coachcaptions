"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StudioHeader } from "@/components/StudioHeader";
import { CATEGORIES, TOOLS, type ToolCategory } from "@/lib/tools/catalog";

export function StudioHome() {
  const [category, setCategory] = useState<ToolCategory | "All">("All");
  const visible = useMemo(
    () => (category === "All" ? TOOLS : TOOLS.filter((tool) => tool.category === category)),
    [category],
  );

  return (
    <div className="min-h-dvh bg-black text-slate-100">
      <StudioHeader />
      <main className="mx-auto max-w-6xl px-5 pb-20 pt-12">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-300">Browser studio</p>
        <h1 className="mt-3 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Every edit stays on this device.</h1>
        <p className="mt-4 max-w-xl text-base leading-7 text-slate-400">
          Compress, crop, caption, record, and export. Same jobs as a full online editor, with a darker studio and no upload.
        </p>

        <div className="mt-6 rounded-3xl border border-violet-400/30 bg-violet-500/10 p-5">
          <p className="text-sm font-semibold text-white">Runs in your browser — your video never uploads.</p>
          <p className="mt-1 text-sm leading-6 text-slate-300">
            You need internet to open this page and download the speech model once. After that, captioning, compressing, cropping
            and exporting run <span className="font-semibold text-white">on your device with no server upload or server compute</span>.
            Your video never leaves your browser. No watermark, no paywall for basic tools.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2 text-xs">
            {["No video upload", "No server compute", "Internet needed once to load", "No watermark", "Free"].map((item) => (
              <li key={item} className="rounded-full bg-white/10 px-3 py-1.5 text-slate-200">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div id="tools" className="mt-8 flex flex-wrap gap-2">
          {CATEGORIES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              className={`rounded-full px-3 py-1.5 text-sm ${item === category ? "bg-white text-black" : "bg-white/10 text-slate-200 hover:bg-white/15"}`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((tool) => {
            const href = tool.kind === "editor" ? "/editor" : `/tools/${tool.slug}`;
            return (
              <Link key={tool.slug} href={href} className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-violet-400/70">
                <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">{tool.category}</p>
                <h2 className="mt-2 text-lg font-semibold">{tool.name}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">{tool.summary}</p>
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
