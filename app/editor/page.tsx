import type { Metadata } from "next";
import { Editor } from "@/components/Editor";

export const metadata: Metadata = {
  title: "Free Video Caption Generator (No Upload) — CoachCaptions",
  description:
    "Auto-caption MP4/MOV in 40+ languages in your browser, export SRT/VTT or burned-in Reels. Needs internet once to load; video never uploads.",
  alternates: { canonical: "https://caption.ananth.cloud/editor" },
};

export default function EditorPage() {
  return <Editor />;
}
