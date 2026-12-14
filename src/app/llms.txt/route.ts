import { identity, projects, services } from "@/content/en";

export const dynamic = "force-static";

// llmstxt.org format: H1, blockquote summary, then link sections.
export function GET() {
  const u = identity.url;
  const body = `# ${identity.name} — ${identity.person}

> ${identity.description}

${identity.person} runs Prisma, an independent development practice in Zagreb, Croatia. Clients work directly with him: he designs, writes the code and puts it live. He starts with the people who will use the product, tests a working version early, documents decisions and leaves clients with software they can maintain. Tagline: "${identity.tagline}"

## Services

${services.map(([title, text]) => `- [${title}](${u}/#expertise): ${text}`).join("\n")}

## Selected work

${projects
  .map(
    (p) =>
      `- [${p.name}](${p.url ?? u + "/#work"}): ${p.category}, ${p.kind.toLowerCase()}. ${p.brief} ${p.approach} Tools: ${p.tools}.`,
  )
  .join("\n")}

## Contact

- [Email ${identity.email}](mailto:${identity.email}): project inquiries
- [Contact form](${u}/#contact): name, email and a short project description
${identity.profiles.map(([label, href]) => `- [${label}](${href})`).join("\n")}

## Optional

- [Website](${u}/): the portfolio homepage
- [Sitemap](${u}/sitemap.xml)
`;
  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
