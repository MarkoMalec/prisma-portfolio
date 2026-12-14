import "@fontsource/poppins/latin-600.css";
import Image from "next/image";
import { ArrowUpRight, Plus } from "lucide-react";
import { projects } from "@/content/en";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";

function SlothBrand() {
  return (
    <span className="sloth-brand" aria-hidden="true">
      <Image
        src="/work/sloth-mark.svg"
        width={157}
        height={164}
        alt=""
        unoptimized
      />
      <span data-wordmark="sloth" />
    </span>
  );
}

export function Work() {
  return (
    <section id="work" className="wrap chapter">
      <div className="chapter-head flex justify-between items-end">
        <h2>Selected work</h2>
        <span className="mono">[ 01 — 04 ]</span>
      </div>
      <div className="works grid md:grid-cols-2">
        {projects.map((p, i) => (
          <article className={"item " + p.id} key={p.id}>
            <Dialog>
              <DialogTrigger
                className="group w-full text-left"
                aria-label={"View project — " + p.name}
              >
                <span className="stage block relative overflow-hidden">
                  {p.id === "sloth" ? (
                    <SlothBrand />
                  ) : (
                    <Image
                      alt={p.alt}
                      src={"/work/" + p.id + ".webp"}
                      fill
                      unoptimized
                    />
                  )}
                  <span className="open-project">
                    <Plus />
                  </span>
                </span>
                <span className="project-line flex items-center justify-between">
                  <span>{p.name}</span>
                  <ArrowUpRight />
                </span>
              </DialogTrigger>
              <p className="muted">
                {p.category} <span> / </span> {p.kind}
              </p>
              <DialogContent className="case">
                <div className="case-scroll">
                  <div className="case-text">
                    <p className="mono">
                      0{i + 1} &nbsp; / &nbsp; {p.kind}
                    </p>
                    <DialogTitle>{p.name}</DialogTitle>
                    <DialogDescription>{p.brief}</DialogDescription>
                  </div>
                  <Image
                    src={"/work/" + (p.detail || p.id) + ".webp"}
                    alt={p.detailAlt || p.alt}
                    unoptimized
                    width={1512}
                    height={960}
                  />
                  <div className="case-text">
                    <p>{p.approach}</p>
                    <p className="muted">{p.tools}</p>
                    {p.url ? (
                      <a
                        className="solid"
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Visit website <ArrowUpRight />
                      </a>
                    ) : (
                      <a
                        className="solid"
                        href="mailto:info@markomalec.com?subject=SmartSite%20Assistant"
                      >
                        Ask about SmartSite <ArrowUpRight />
                      </a>
                    )}
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </article>
        ))}
      </div>
    </section>
  );
}
