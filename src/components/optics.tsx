"use client";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef } from "react";

export function Optics() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const stage = el.parentElement!;
    const button = control.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let generation = 0,
      watchdog = 0,
      dispose: (() => void) | undefined;
    const reset = () => {
      generation++;
      window.clearTimeout(watchdog);
      dispose?.();
      dispose = undefined;
      button.hidden = true;
      button.removeAttribute("aria-disabled");
    };
    function fallback() {
      reset();
      stage.dataset.ready = "static";
    }
    async function activate() {
      reset();
      if (
        reduce.matches ||
        !window.WebGL2RenderingContext ||
        navigator.hardwareConcurrency <= 2
      )
        return fallback();
      const version = generation;
      // Abandon a stalled load permanently so it cannot start over a lit plate.
      watchdog = window.setTimeout(fallback, 6500);
      try {
        const { createBeam } = await import("@/lib/beam");
        if (version !== generation) return;
        dispose = createBeam(el, button, () => window.clearTimeout(watchdog));
        if (!dispose) fallback();
      } catch {
        if (version === generation) fallback();
      }
    }
    el.addEventListener("webglcontextlost", fallback);
    void activate();
    reduce.addEventListener("change", activate);
    return () => {
      reset();
      el.removeEventListener("webglcontextlost", fallback);
      reduce.removeEventListener("change", activate);
    };
  }, []);
  return (
    <>
      <div className="exposure" aria-hidden="true">
        <div className="backdrop">
          <div className="plate dark-plate" />
          <div className="plate light-plate" />
        </div>
        <canvas className="beam" ref={canvas} />
      </div>
      <div className="incident mono">
        <button
          ref={control}
          hidden
          type="button"
          aria-label="Replay light animation"
          title="Replay light animation"
        >
          <RotateCcw size={14} />
        </button>
        Incident light
        <span />
      </div>
    </>
  );
}
