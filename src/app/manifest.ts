import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "POR3",
    short_name: "POR3",
    description: "Torneos, comunidades y rankings de pádel.",
    id: "/",
    start_url: "/",
    scope: "/",
    orientation: "portrait",
    display: "standalone",
    background_color: "#071B35",
    theme_color: "#071B35",
    lang: "es",
    icons: [
      { src: "/brand/pwa/por3-app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/pwa/por3-app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/pwa/por3-app-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
