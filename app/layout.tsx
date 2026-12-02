import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CoachCaptions — Free on-device video studio (no upload)",
  description:
    "Caption, compress, crop, and edit video in your browser. Video never uploads — needs internet once to load, then runs on your device. No watermark, no paywall.",
  metadataBase: new URL("https://caption.ananth.cloud"),
  openGraph: {
    title: "CoachCaptions — Every edit stays on this device",
    description:
      "Free on-device captioning + video tools. No server upload, no server compute. Needs internet once to load.",
    url: "https://caption.ananth.cloud",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "CoachCaptions — on-device video studio",
    description: "Caption video without uploading it. Free, no watermark.",
  },
  alternates: {
    canonical: "https://caption.ananth.cloud",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-black text-slate-100 antialiased">{children}</body>
    </html>
  );
}
