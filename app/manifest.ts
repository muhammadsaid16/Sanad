import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "سند — مساعد شكاوى الاتصالات",
    short_name: "سند",
    description: "وثّق مشاكل الإنترنت وتابع الشكاوى محليًا على جهازك.",
    id: "/",
    lang: "ar",
    dir: "rtl",
    start_url: "/",
    display: "standalone",
    background_color: "#0b121b",
    theme_color: "#0b121b",
    icons: [
      { src: "/sanad-mark.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
