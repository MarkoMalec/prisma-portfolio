"use client";
import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function Motion() {
  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap
        .timeline({ defaults: { ease: "power3.out" } })
        .from(".incident", { opacity: 0, duration: 0.5 }, 0.38)
        .from(
          ".hero-copy h1>span",
          { yPercent: 23, opacity: 0.2, stagger: 0.09, duration: 0.85 },
          0,
        )
        .from(
          ".summary,.actions,.scale,.hero-foot",
          { opacity: 0.12, y: 12, duration: 0.8, stagger: 0.065 },
          0.12,
        );
      gsap.from(".statement span", {
        opacity: 0.58,
        stagger: 0.1,
        ease: "none",
        scrollTrigger: {
          trigger: ".statement",
          start: "top 92%",
          end: "bottom 64%",
          scrub: true,
        },
      });
      gsap.utils.toArray<HTMLElement>(".stage").forEach((stage) => {
        gsap.from(stage, {
          clipPath: "inset(0% 0% 14% 0%)",
          ease: "none",
          scrollTrigger: {
            trigger: stage,
            start: "top 99%",
            end: "top 55%",
            scrub: true,
          },
        });
      });
      gsap.from(".glass", {
        scale: 1.18,
        scrollTrigger: {
          trigger: ".portrait",
          start: "top bottom",
          end: "bottom top",
          scrub: true,
        },
      });
    });
    return () => media.revert();
  }, []);
  return null;
}
