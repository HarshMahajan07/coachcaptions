import type { Metadata } from "next";
import { ToolWorkspace } from "@/components/ToolWorkspace";
import { toolBySlug, TOOLS } from "@/lib/tools/catalog";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const tool = toolBySlug(slug);
  if (!tool) {
    return { title: "Tool — CoachCaptions" };
  }
  return {
    title: `${tool.name} without uploading — CoachCaptions`,
    description: `${tool.summary} Runs in your browser after loading — no video upload, no server compute, free, no watermark.`,
    alternates: { canonical: `https://caption.ananth.cloud/tools/${tool.slug}` },
  };
}

export default async function ToolPage({ params }: Props) {
  const { slug } = await params;
  return <ToolWorkspace slug={slug ?? ""} />;
}
