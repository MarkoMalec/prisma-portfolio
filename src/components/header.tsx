"use client";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Sun, Moon } from "lucide-react";
import { Brand } from "./brand";
import { MainMenu, MenuIcon } from "./main-menu";

export default function Header() {
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function check() {
      document.documentElement.toggleAttribute("data-scrolled", scrollY > 35);
    }
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);

  return (
    <header className="site-header">
      <div className="wrap flex items-center justify-between">
        <Brand />
        <div className="header-controls flex items-center">
          <button
            className="theme"
            onClick={() =>
              setTheme(resolvedTheme === "dark" ? "light" : "dark")
            }
          >
            <span className="in-dark">
              <Sun size={21} />
              <span className="sr-only">Switch to light theme</span>
            </span>
            <span className="in-light">
              <Moon size={20} />
              <span className="sr-only">Switch to dark theme</span>
            </span>
          </button>
          <a className="talk inline-flex items-center" href="#contact">
            Let’s talk <ArrowUpRight size={17} />
          </a>
          <button
            ref={trigger}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label="Open menu"
            className="menu-toggle mono"
            onClick={() => setOpen(true)}
          >
            <MenuIcon />
          </button>
        </div>
      </div>
      {open && (
        <MainMenu
          onDismiss={() => {
            setOpen(false);
            trigger.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </header>
  );
}
