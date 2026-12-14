import type { MetadataRoute } from "next";
import { identity } from "@/content/en";

// Search engines and AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended…) are all welcome.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${identity.url}/sitemap.xml`,
    host: identity.url,
  };
}
