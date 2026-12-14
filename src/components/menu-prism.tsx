import { useEffect, useRef } from "react";

export function MenuPrism({ active }: { active: number | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef(active);
  useEffect(() => {
    target.current = active;
  }, [active]);
  useEffect(() => {
    const canvas = ref.current!;
    const stage = canvas.parentElement!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let generation = 0;
    let dispose: (() => void) | undefined;
    function reset() {
      generation++;
      dispose?.();
      dispose = undefined;
      canvas.hidden = true;
    }
    async function start() {
      reset();
      if (
        motion.matches ||
        !window.WebGL2RenderingContext ||
        navigator.hardwareConcurrency <= 2
      ) {
        stage.toggleAttribute("data-static", true);
        return;
      }
      const version = generation;
      try {
        const { createMenuPrism } = await import("@/lib/menu-prism");
        if (version !== generation) return;
        dispose = createMenuPrism(canvas, () => target.current);
        canvas.hidden = !dispose;
        stage.toggleAttribute("data-static", !dispose);
      } catch {
        if (version === generation) fallback();
      }
    }
    function fallback() {
      reset();
      stage.toggleAttribute("data-static", true);
    }
    void start();
    motion.addEventListener("change", start);
    canvas.addEventListener("webglcontextlost", fallback);
    return () => {
      motion.removeEventListener("change", start);
      canvas.removeEventListener("webglcontextlost", fallback);
      reset();
    };
  }, []);
  return (
    <div className="menu-art" aria-hidden="true">
      <div className="menu-optics">
        <canvas ref={ref} />
      </div>
    </div>
  );
}
