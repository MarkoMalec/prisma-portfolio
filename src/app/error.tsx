"use client";
import { Label } from "@/components/brand";
import { identity } from "@/content/en";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="wrap flex flex-col items-start justify-center min-h-svh gap-10">
      <Label>Prisma</Label>
      <h1 className="text-6xl tracking-tighter">This page couldn’t load.</h1>
      <button className="solid" onClick={() => retry()}>
        Try again
      </button>
      <a className="text-link" href={"mailto:" + identity.email}>
        {identity.email}
      </a>
    </main>
  );
}
