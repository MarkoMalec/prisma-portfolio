import type { MetadataRoute } from "next";
import { identity } from "@/content/en";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: identity.title,
    short_name: identity.name,
    description: identity.description,
    start_url: "/",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#09090b",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/og/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/og/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
