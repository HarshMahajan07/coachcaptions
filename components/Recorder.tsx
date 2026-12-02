"use client";

import { useEffect, useRef, useState } from "react";
import { downloadBlob } from "@/lib/exportReel";

export function Recorder({
  title,
  summary,
  mode,
}: {
  title: string;
  summary: string;
  mode: "screen" | "camera" | "audio";
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const start = async () => {
    setError(null);
    try {
      const stream =
        mode === "screen"
          ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
          : await navigator.mediaDevices.getUserMedia(mode === "audio" ? { audio: true } : { video: true, audio: true });
      if (videoRef.current && mode !== "audio") {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "video/webm" });
        const extension = blob.type.includes("audio") && !blob.type.includes("video") ? "webm" : "webm";
        downloadBlob(blob, `${mode}-recording.${extension}`);
        stream.getTracks().forEach((track) => track.stop());
        if (videoRef.current) videoRef.current.srcObject = null;
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        if (recorder.state === "recording") recorder.stop();
        setRecording(false);
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Recording was blocked.");
    }
  };

  const stop = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    setRecording(false);
  };

  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <p className="text-[11px] uppercase tracking-[0.16em] text-slate-500">Capture</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">{summary}</p>
      {mode === "audio" ? (
        <div className="mt-8 flex h-36 items-center justify-center rounded-3xl border border-white/10 bg-white/[0.03] text-sm text-slate-400">
          {recording ? "Listening..." : "Mic stays off until you record."}
        </div>
      ) : (
        <video ref={videoRef} muted playsInline className="mt-8 aspect-video w-full rounded-3xl bg-zinc-950 object-cover" />
      )}
      <button
        type="button"
        onClick={() => void (recording ? stop() : start())}
        className="mt-6 w-full rounded-full bg-violet-500 py-4 text-sm font-semibold text-white shadow-glow"
      >
        {recording ? "Stop and save" : "Start recording"}
      </button>
      {error ? <p className="mt-4 text-sm text-rose-300">{error}</p> : null}
    </main>
  );
}
