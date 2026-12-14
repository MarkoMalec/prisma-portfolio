"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";

const Rays = dynamic(() => import("./horizonx/light-rays-prism"), {
  ssr: false,
});
const Glass = dynamic(() => import("./horizonx/fluted-glass"), { ssr: false });

export function Material({ glass = false }: { glass?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [load, setLoad] = useState(false);
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, [glass]);
  return (
    <div ref={ref} className={glass ? "glass" : "diagram"} aria-hidden="true">
      {load &&
        (glass ? (
          <Glass light={resolvedTheme === "light"} />
        ) : (
          <Rays light={resolvedTheme === "light"} />
        ))}
    </div>
  );
}
