import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeProvider } from "next-themes";
import { identity } from "@/content/en";
import "./globals.css";

const alt = "A glass prism splitting a white beam of light into a rainbow";
const og = (w: number, h: number) => ({
  url: `/og/prism-${w}x${h}.jpg`,
  width: w,
  height: h,
  alt,
  type: "image/jpeg",
});

export const metadata: Metadata = {
  metadataBase: new URL(identity.url),
  title: { default: identity.title, template: "%s — Prisma" },
  description: identity.description,
  applicationName: identity.name,
  authors: [{ name: identity.person, url: identity.url }],
  creator: identity.person,
  publisher: identity.name,
  keywords: [
    "Marko Malec",
    "Prisma",
    "full-stack developer",
    "freelance web developer Zagreb",
    "web developer Croatia",
    "Next.js developer",
    "custom website development",
    "SaaS development",
    "e-commerce development",
    "AI agents",
    "automation",
    "creative development",
  ],
  category: "technology",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  // 1.91:1 first: LinkedIn, Facebook, Slack, Discord, iMessage and WhatsApp take the first image; square is the fallback for square cards.
  openGraph: {
    type: "website",
    url: "/",
    siteName: identity.name,
    locale: "en_US",
    title: identity.title,
    description: identity.description,
    images: [og(1200, 630), og(1200, 1200)],
  },
  twitter: {
    card: "summary_large_image",
    title: identity.title,
    description: identity.description,
    images: [og(1200, 600)],
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f3ed" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
  colorScheme: "dark light",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={GeistSans.variable + " " + GeistMono.variable}
    >
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          storageKey="prisma-theme"
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
