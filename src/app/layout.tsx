import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeProvider } from "next-themes";
import "./globals.css";

export const metadata: Metadata = {
  title: "Prisma — Creative Development & Digital Engineering",
  description:
    "Marko Malec’s independent development practice in Zagreb. Custom websites, full-stack applications, e-commerce and AI automation for businesses.",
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
