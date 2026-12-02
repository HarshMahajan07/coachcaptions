"use client";

import { useState } from "react";

export function SpeechTool() {
  const [text, setText] = useState("Open house this Saturday. Come walk through.");
  const [error, setError] = useState<string | null>(null);
  const [spoken, setSpoken] = useState(false);

  const speak = async () => {
    setError(null);
    setSpoken(false);
    try {
      await speakLine(text);
      setSpoken(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not speak that line.");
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
      <button type="button" disabled={!text.trim()} onClick={() => void speak()} className="w-full rounded-full bg-violet-500 py-4 text-sm font-semibold text-white disabled:bg-violet-500/30">
        Play voice
      </button>
      {spoken ? <p className="text-sm text-slate-400">Played with this computer's voice.</p> : null}
      {error ? <p className="text-sm text-rose-300">{error}</p> : null}
    </div>
  );
}

export function speakLine(text: string): Promise<void> {
  const line = text.trim();
  if (!line) return Promise.reject(new Error("Write a line to speak."));
  if (!window.speechSynthesis) return Promise.reject(new Error("This browser has no text-to-speech voice."));
  window.speechSynthesis.cancel();
  return new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(line);
    utterance.onend = () => resolve();
    utterance.onerror = () => reject(new Error("The voice could not play. Try again after clicking the page."));
    window.speechSynthesis.speak(utterance);
  });
}
