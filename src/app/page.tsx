import { ArrowUp, ArrowUpRight } from "lucide-react";
import { Brand, Label } from "@/components/brand";
import { Material } from "@/components/effects";
import Header from "@/components/header";
import Hero from "@/components/hero";
import { Motion } from "@/components/motion";
import { Work } from "@/components/work";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { identity, projects, services } from "@/content/en";
import { Contact } from "@/components/contact";

import { Convergence } from "@/components/convergence";

const year = new Date().getFullYear();
const u = identity.url;
const person = { "@id": u + "/#person" };
const org = { "@id": u + "/#prisma" };
const address = {
  "@type": "PostalAddress",
  addressLocality: "Zagreb",
  addressCountry: "HR",
};
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": u + "/#website",
      url: u,
      name: identity.name,
      description: identity.description,
      publisher: org,
      inLanguage: "en",
    },
    {
      "@type": "ProfilePage",
      "@id": u + "/#webpage",
      url: u,
      name: identity.title,
      description: identity.description,
      isPartOf: { "@id": u + "/#website" },
      mainEntity: person,
      primaryImageOfPage: u + "/og/prism-1200x630.jpg",
      inLanguage: "en",
    },
    {
      "@type": "Person",
      ...person,
      name: identity.person,
      url: u,
      email: "mailto:" + identity.email,
      jobTitle: "Independent full-stack developer",
      worksFor: org,
      address,
      sameAs: identity.profiles.map(([, href]) => href),
      knowsAbout: services.map(([title]) => title),
    },
    {
      "@type": "ProfessionalService",
      ...org,
      name: identity.name,
      url: u,
      slogan: identity.tagline,
      description: identity.description,
      email: identity.email,
      image: u + "/og/prism-1200x630.jpg",
      logo: u + "/og/icon-512.png",
      founder: person,
      address,
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Services",
        itemListElement: services.map(([name, description]) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name, description },
        })),
      },
    },
    {
      "@type": "ItemList",
      "@id": u + "/#work",
      name: "Selected work",
      itemListElement: projects.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "CreativeWork",
          name: p.name,
          genre: p.category,
          abstract: p.brief,
          description: p.approach,
          url: p.url,
          image: `${u}/work/${p.id}.webp`,
          creator: person,
        },
      })),
    },
  ],
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        // Escape "<" so content can never close the script tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <section id="approach" className="approach wrap grid">
          <Label>Approach</Label>
          <h2 className="statement">
            <span>A booking takes a few seconds. </span>
            <span>
              Behind it sit calendars, payments and a dozen business rules.{" "}
            </span>
            <span>
              I build both sides so your customers only see the next step.
            </span>
          </h2>
        </section>
        <Work />
        <section id="expertise" className="wrap chapter">
          <div className="chapter-head">
            <h2>Expertise</h2>
          </div>
          <div className="expertise grid">
            <div className="optical-study">
              <Material />
              <span className="mono">Fig. 02 &nbsp; / &nbsp; Refraction</span>
            </div>
            <Accordion type="single" collapsible defaultValue="0">
              {services.map(([title, text], i) => (
                <AccordionItem value={String(i)} key={title}>
                  <AccordionTrigger>
                    <span className="mono">0{i + 1}</span>
                    {title}
                  </AccordionTrigger>
                  <AccordionContent>{text}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
        <section id="about" className="about wrap chapter grid">
          <div className="portrait relative overflow-hidden">
            <Material glass />
            <span className="mono">Zagreb, Croatia</span>
            <div aria-hidden="true">
              M<span>M</span>
            </div>
          </div>
          <div className="bio">
            <Label>Behind Prisma</Label>
            <h2>Marko Malec</h2>
            <p>
              Prisma is my independent development practice in Zagreb. When we
              talk through your project, you’re talking to the person who will
              design it, write the code and put it live.
            </p>
            <p>
              I start with the people who will use the product. We work through
              a real task together, test a working version early and decide
              what’s worth building next.
            </p>
            <p>
              I’ll explain the trade-offs, document the decisions and leave you
              with software you can maintain as your business changes.
            </p>
            <div className="flex gap-7">
              {identity.profiles.map(([label, href]) => (
                <a key={href} className="text-link" href={href}>
                  {label}
                  <ArrowUpRight />
                </a>
              ))}
            </div>
          </div>
        </section>
        <section id="contact" className="contact chapter">
          <Convergence />
          <div className="wrap">
            <div className="contact-grid grid">
              <div>
                <Label>Contact</Label>
                <h2>
                  Let’s talk<span className="point">.</span>
                </h2>
                <a className="text-link" href={"mailto:" + identity.email}>
                  {identity.email}
                  <ArrowUpRight />
                </a>
              </div>
              <Contact />
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <div className="footer-main flex items-center justify-between">
          <Brand id="footer-glass" />
          <p>Good technology makes complexity disappear.</p>
          <a href="#top" className="text-link">
            Back to top <ArrowUp size={18} />
          </a>
        </div>
        <div className="footer-small mono flex items-center justify-between">
          <span>© {year} Prisma</span>
          <nav aria-label="Footer" className="flex gap-6">
            {identity.nav.slice(1).map(([label, id]) => (
              <a key={id} href={"#" + id}>
                {label}
              </a>
            ))}
          </nav>
        </div>
      </footer>
      <Motion />
    </>
  );
}
