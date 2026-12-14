import { ArrowDown, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Label } from "./brand";
import { Sound } from "./sound";
import { Optics } from "./optics";
import { preload } from "react-dom";

export default function Hero() {
  // The plate is fetched by beam.ts only after three.js loads; start it with the HTML instead.
  // shortcut: follows the system theme, so a stored theme override that differs from it preloads the other plate.
  preload("/images/prism-dark.webp", {
    as: "image",
    fetchPriority: "high",
    media: "(prefers-color-scheme: dark)",
  });
  preload("/images/prism-light.webp", {
    as: "image",
    fetchPriority: "high",
    media: "(prefers-color-scheme: light)",
  });
  return (
    <section
      id="top"
      className="hero relative isolate overflow-hidden"
      aria-labelledby="headline"
    >
      <div className="photo">
        <Optics />
      </div>
      <div className="hero-inner wrap flex items-center">
        <div className="hero-copy">
          <Label>Creative development &amp; digital engineering</Label>
          <h1 id="headline">
            <span>Complexity,</span>{" "}
            <span>
              made clear<span className="point">.</span>
            </span>
          </h1>
          <p className="summary">
            I’m Marko Malec, an independent full-stack developer building custom
            websites, software and AI solutions.
          </p>
          <div className="actions flex items-center">
            <a className="solid" href="#work">
              Selected work <ArrowDownRight />
            </a>
            <a className="text-link" href="#contact">
              Start a project <ArrowUpRight />
            </a>
          </div>
        </div>
      </div>
      <div className="scale mono" aria-hidden="true">
        <div className="flex justify-between">
          <span>Visible spectrum</span>
          <span>λ / nm</span>
        </div>
        <div className="ruler" />
        <div className="flex justify-between">
          {[700, 620, 540, 460, 380].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
      </div>
      <div className="hero-foot wrap flex items-center justify-between">
        <a className="scroll mono flex items-center" href="#approach">
          <span>
            <ArrowDown size={16} />
          </span>
          Scroll to explore
        </a>
        <Sound />
      </div>
    </section>
  );
}
