"use client";

import { useParams } from "next/navigation";
import { ToolWorkspace } from "@/components/ToolWorkspace";

export default function ToolPage() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  return <ToolWorkspace slug={slug ?? ""} />;
}
