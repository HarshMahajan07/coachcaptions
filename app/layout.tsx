import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CoachCaptions.ai",
  description: "Compress, crop, caption, merge, and record video in the browser. Nothing uploads.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="bg-black text-slate-100 antialiased">{children}</body>
    </html>
  );
}
