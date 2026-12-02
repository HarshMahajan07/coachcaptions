import { StudioHome } from "@/components/StudioHome";

export default function Page() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "CoachCaptions",
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Any (Web Browser)",
    url: "https://caption.ananth.cloud",
    description:
      "Free browser video studio: auto-captions in 40+ languages, SRT/VTT export, compress, crop, trim and 37 tools. Needs internet once to load; video never uploads.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <StudioHome />
    </>
  );
}
