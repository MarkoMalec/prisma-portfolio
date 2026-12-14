import Link from "next/link";
import { Label } from "@/components/brand";
export default function Missing() {
  return (
    <main className="wrap flex flex-col items-start justify-center min-h-svh gap-10">
      <Label>Prisma / 404</Label>
      <h1 className="text-6xl tracking-tighter">Page not found.</h1>
      <Link className="solid" href="/">
        Return to Prisma
      </Link>
    </main>
  );
}
