"use client";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { ArrowUpRight, Sun, Moon, Menu } from "lucide-react";
import { identity } from "@/content/en";
import { Brand } from "./brand";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "./ui/dialog";

export default function Header() {
  const { resolvedTheme, setTheme } = useTheme();
  const [section, setSection] = useState("top");
  useEffect(() => {
    function check() {
      const current = ["top", "work", "expertise", "about", "contact"]
        .filter(
          (id) =>
            (document.getElementById(id)?.getBoundingClientRect().top ??
              Infinity) <=
            window.innerHeight * 0.36,
        )
        .pop();
      setSection(current || "top");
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
        <nav aria-label="Main" className="wide-nav flex items-center">
          {identity.nav.map(([label, id]) => (
            <a
              key={id}
              href={"#" + id}
              aria-current={section === id ? "location" : undefined}
            >
              {label}
            </a>
          ))}
        </nav>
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
          <Dialog>
            <DialogTrigger aria-label="Open menu" className="menu-toggle">
              <Menu />
            </DialogTrigger>
            <DialogContent className="menu-sheet">
              <DialogTitle className="mono">Navigation</DialogTitle>
              <DialogDescription className="sr-only">
                Explore Prisma
              </DialogDescription>
              <nav aria-label="Mobile">
                {[...identity.nav, ["Contact", "contact"]].map(
                  ([label, id]) => (
                    <DialogClose key={id} asChild>
                      <a
                        href={"#" + id}
                        className="flex items-center justify-between"
                      >
                        {label}
                        <ArrowUpRight />
                      </a>
                    </DialogClose>
                  ),
                )}
              </nav>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}
