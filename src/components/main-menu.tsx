import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { ArrowUpRight } from "lucide-react";
import gsap from "gsap";
import { identity } from "@/content/en";
import { Brand } from "./brand";
import { MenuPrism } from "./menu-prism";
import "./main-menu.css";

const destinations = [...identity.nav, ["Contact", "contact"]] as const;

export function MenuIcon() {
  return (
    <>
      <span className="menu-label" aria-hidden="true">
        <span>
          <span>Menu</span>
          <span>Close</span>
        </span>
      </span>
      <span className="menu-bars" aria-hidden="true">
        <i />
        <i />
      </span>
    </>
  );
}

function ZagrebTime() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Zagreb",
      hour: "2-digit",
      minute: "2-digit",
    });
    const tick = () => setTime(clock.format(new Date()));
    tick();
    const timer = setInterval(tick, 10000);
    return () => clearInterval(timer);
  }, []);
  return <span>Zagreb {time}</span>;
}

function currentSection() {
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 1)
    return "contact";
  return (
    destinations.findLast(
      ([, id]) =>
        (document.getElementById(id)?.getBoundingClientRect().top ??
          Infinity) <=
        innerHeight * 0.36,
    )?.[1] ?? "top"
  );
}

export function MainMenu({ onDismiss }: { onDismiss: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const animation = useRef<gsap.core.Timeline | null>(null);
  const [section] = useState(currentSection);
  const [active, setActive] = useState<number | null>(null);

  useLayoutEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    closeButton.current?.focus({ preventScroll: true });
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const context = gsap.context(() => {
      if (reduce.matches) return;
      // Reverse the curtain independently so closing can start at any point in the reveal.
      const timeline = gsap.timeline({
        defaults: { duration: 0.85, ease: "expo.inOut" },
      });
      animation.current = timeline;
      timeline
        .from(".menu-curtain", { clipPath: "inset(0 0 100% 0)" }, 0)
        .from(".menu-body", { yPercent: -42 }, 0)
        .to("main, footer", { y: "45svh" }, 0);
      gsap
        .timeline({ defaults: { ease: "expo.inOut" } })
        .from(
          ".menu-line",
          {
            // The smaller links have padded tap targets outside the type.
            yPercent: (_, line) => (line.closest(".menu-index") ? -110 : -190),
            duration: 0.94,
            stagger: 0.045,
          },
          0.1,
        )
        .from(
          ".menu-optics",
          { opacity: 0, scale: 1.28, duration: 1.15, ease: "power3.out" },
          0.32,
        )
        .from(
          ".menu-base",
          {
            scaleX: 0,
            transformOrigin: "left",
            duration: 0.82,
            ease: "power3.out",
          },
          0.56,
        );
    });
    function settle() {
      if (!reduce.matches) return;
      if (panel.dataset.closing) animation.current?.time(0);
      context.revert();
      animation.current = null;
    }
    reduce.addEventListener("change", settle);
    return () => {
      reduce.removeEventListener("change", settle);
      context.revert();
      animation.current = null;
      panel.close();
    };
  }, []);

  function close(hash?: string) {
    const panel = dialog.current!;
    if (panel.dataset.closing) return;
    panel.dataset.closing = "true";
    const finish = () => {
      panel.close();
      onDismiss();
      if (hash === window.location.hash) {
        document.querySelector(hash)?.scrollIntoView();
      } else if (hash) window.location.hash = hash;
    };
    const timeline = animation.current;
    if (!timeline || timeline.time() === 0) return finish();
    timeline
      .eventCallback("onReverseComplete", finish)
      .timeScale(1.38)
      .reverse();
  }

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    const link = event.currentTarget;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    close(link.hash);
  }

  return (
    <dialog
      className="main-menu"
      ref={dialog}
      aria-label="Main menu"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div className="menu-bar wrap flex items-center justify-between">
        <Brand id="menu-glass" onClick={navigate} />
        <button
          ref={closeButton}
          aria-label="Close menu"
          className="menu-toggle mono"
          onClick={() => close()}
        >
          <MenuIcon />
        </button>
      </div>

      <div className="menu-curtain">
        <div className="menu-body">
          <MenuPrism active={active} />
          <div className="menu-layout wrap">
            <div className="menu-links">
              <nav className="menu-index" aria-label="Main">
                {destinations.map(([label, id], index) => (
                  <a
                    key={id}
                    onClick={navigate}
                    href={"#" + id}
                    aria-current={section === id ? "location" : undefined}
                    onPointerEnter={() => setActive(index)}
                    onPointerLeave={() => setActive(null)}
                    onFocus={() => setActive(index)}
                    onBlur={() => setActive(null)}
                  >
                    <span className="menu-line">
                      <span className="menu-word">{label}</span>
                      <span className="menu-point" aria-hidden="true" />
                      <ArrowUpRight aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </nav>
              <div className="menu-profiles mono">
                {identity.profiles.map(([label, href]) => (
                  <a key={href} href={href} target="_blank" rel="noreferrer">
                    <span className="menu-line">
                      {label}
                      <ArrowUpRight size={14} />
                    </span>
                  </a>
                ))}
              </div>
            </div>
            <div className="menu-details mono">
              <div className="menu-base" />
              <span>
                <span className="menu-line">
                  <ZagrebTime />
                </span>
              </span>
              <a href={"mailto:" + identity.email}>
                <span className="menu-line">{identity.email}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
