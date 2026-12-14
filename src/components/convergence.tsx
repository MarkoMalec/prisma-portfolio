"use client";

import { useEffect, useRef } from "react";

export function Convergence() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const stage = canvas.parentElement!;
    let disposed = false;
    let release: (() => void) | undefined;

    function fallback() {
      release?.();
      release = undefined;
      stage.removeAttribute("data-rendered");
    }

    async function prepare() {
      try {
        const { createConvergence } = await import("@/lib/convergence");
        if (disposed) return;
        release = createConvergence(canvas);
        if (!release) fallback();
      } catch {
        fallback();
      }
    }

    const preload = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        preload.disconnect();
        void prepare();
      },
      { rootMargin: "500px" },
    );
    stage.dataset.rendered = "pending";
    canvas.addEventListener("webglcontextlost", fallback);
    preload.observe(stage);
    return () => {
      disposed = true;
      preload.disconnect();
      canvas.removeEventListener("webglcontextlost", fallback);
      fallback();
    };
  }, []);

  return (
    <div className="closing-line" aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
