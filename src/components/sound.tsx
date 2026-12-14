"use client";
import { useEffect, useRef, useState } from "react";

// A quiet chord whose harmonics drift out of phase. Nothing plays until requested.
export function Sound() {
  const engine = useRef<{ context: AudioContext; gain: GainNode } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) {
        void engine.current?.context.suspend();
        setPlaying(false);
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      void engine.current?.context.close();
    };
  }, []);
  async function toggle() {
    try {
      if (!engine.current) {
        const context = new AudioContext(),
          gain = context.createGain();
        gain.gain.value = 0;
        gain.connect(context.destination);
        [110, 164.81, 220.3, 277.18, 329.3, 493.88].forEach((hz, i) => {
          const osc = context.createOscillator(),
            level = context.createGain(),
            lfo = context.createOscillator(),
            depth = context.createGain();
          osc.frequency.value = hz;
          lfo.frequency.value = 0.036 + i * 0.011;
          level.gain.value = 0.18 / (i + 1);
          depth.gain.value = level.gain.value * 0.83;
          lfo.connect(depth).connect(level.gain);
          osc.connect(level).connect(gain);
          lfo.start();
          osc.start();
        });
        engine.current = { context, gain };
      }
      const { context, gain } = engine.current;
      await context.resume();
      gain.gain.setTargetAtTime(
        playing ? 0 : 0.32,
        context.currentTime,
        playing ? 0.06 : 0.6,
      );
      setPlaying(!playing);
    } catch {
      setError(true);
    }
  }
  return (
    <button
      aria-pressed={playing}
      className="sound mono flex items-center"
      onClick={toggle}
      disabled={error}
    >
      <span aria-hidden="true" className="bars flex items-center">
        {[5, 12, 19, 9, 15, 7, 4].map((n, i) => (
          <i key={i} style={{ height: n, animationDelay: -i * 0.24 + "s" }} />
        ))}
      </span>
      {error ? "Audio unavailable" : playing ? "Sound on" : "Sound off"}
    </button>
  );
}
