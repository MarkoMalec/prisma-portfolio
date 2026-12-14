import type { MetadataRoute } from "next";
import { identity } from "@/content/en";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: identity.url,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
      images: [`${identity.url}/og/prism-1200x630.jpg`],
    },
    { url: `${identity.url}/llms.txt`, lastModified: new Date(), priority: 0.5 },
  ];
}
