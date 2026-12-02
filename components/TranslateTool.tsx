"use client";

import { useState } from "react";

const PAIRS = [
  ["en", "English"],
  ["es", "Spanish"],
  ["hi", "Hindi"],
  ["pt", "Portuguese"],
  ["fr", "French"],
  ["de", "German"],
] as const;

export function TranslateTool() {
  const [text, setText] = useState("Just listed. Open house this Saturday.");
  const [source, setSource] = useState("en");
  const [target, setTarget] = useState("es");
  const [result, setResult] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult("");
    try {
      setResult(await translateLine(text, source, target));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not translate that line.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 space-y-4">
      <label className="block text-sm text-slate-400">
        Line
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={4}
          className="mt-1.5 w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-white outline-none focus:border-violet-400"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Language label="From" value={source} onChange={setSource} />
        <Language label="To" value={target} onChange={setTarget} />
      </div>
      <button type="button" disabled={busy || !text.trim()} onClick={() => void run()} className="w-full rounded-full bg-violet-500 py-4 text-sm font-semibold text-white disabled:bg-violet-500/30">
        {busy ? "Translating..." : "Translate"}
      </button>
      {result ? <p className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm leading-6">{result}</p> : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
      <p className="text-sm leading-6 text-slate-500">
        Caption a whole clip in another language from the Captions editor. This box only translates text the browser can handle on device.
      </p>
    </div>
  );
}

function Language({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm text-slate-400">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-black px-3 py-2.5 text-white outline-none focus:border-violet-400">
        {PAIRS.map(([code, name]) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export async function translateLine(text: string, source: string, target: string): Promise<string> {
  if (source === target) return text.trim();
  const factory = (window as unknown as { Translator?: TranslatorFactory }).Translator;
  if (!factory) {
    throw new Error("This browser has no on-device translator. Use Captions and pick the language you want.");
  }
  const availability = await withTimeout(
    factory.availability({ sourceLanguage: source, targetLanguage: target }),
    8000,
    "The on-device translator didn't respond. Use Captions and pick the language you want.",
  );
  if (availability === "unavailable") throw new Error("That language pair isn't available in this browser.");
  const translator = await withTimeout(
    factory.create({ sourceLanguage: source, targetLanguage: target }),
    8000,
    "The on-device translator didn't finish loading. Use Captions and pick the language you want.",
  );
  return withTimeout(translator.translate(text.trim()), 8000, "The on-device translator didn't finish that line.");
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

interface TranslatorFactory {
  availability: (options: { sourceLanguage: string; targetLanguage: string }) => Promise<string>;
  create: (options: { sourceLanguage: string; targetLanguage: string }) => Promise<{ translate: (text: string) => Promise<string> }>;
}
