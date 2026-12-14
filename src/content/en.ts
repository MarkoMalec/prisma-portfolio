export const identity = {
  url: "https://prisma.markomalec.com",
  name: "Prisma",
  person: "Marko Malec",
  title: "Prisma by Marko Malec — Full-Stack Developer in Zagreb",
  tagline: "Complexity, made clear.",
  description:
    "Marko Malec is an independent full-stack developer in Zagreb, Croatia. Prisma builds custom websites, full-stack applications, SaaS, e-commerce and AI agents for businesses.",
  email: "info@markomalec.com",
  profiles: [
    ["GitHub", "https://github.com/markomalec"],
    ["LinkedIn", "https://www.linkedin.com/in/markomalec"],
  ],
  nav: [
    ["Overview", "top"],
    ["Work", "work"],
    ["Expertise", "expertise"],
    ["About", "about"],
  ],
} as const;

export const services = [
  [
    "Websites & digital experiences",
    "A product launch might need an interactive 3D demonstration. A publication needs a fast, legible reading experience. I design and develop the interface around what your visitors came to do.",
  ],
  [
    "Full-stack applications",
    "I build the screens your customers see and the systems behind them, from accounts and permissions to search, payments and reporting.",
  ],
  [
    "SaaS & business software",
    "I turn workflows scattered across spreadsheets and inboxes into shared software, with clear roles, reliable data and room to add new customers.",
  ],
  [
    "AI agents & automation",
    "I connect agents to your approved knowledge and tools. They can triage requests, find answers and hand uncertain cases to a person with the context intact.",
  ],
  [
    "Commerce & integrations",
    "I connect the storefront to checkout, stock, delivery and the tools you already use, so orders move through the business without retyping the same details.",
  ],
  [
    "Custom content systems",
    "I shape the editor around the people publishing the site. A club can post race results, or a retailer can launch a collection, without asking a developer to change a page.",
  ],
] as const;

export const projects = [
  {
    id: "bebest",
    name: "BeBest Energy",
    category: "3D commerce",
    kind: "Client project",
    url: "https://bebestenergy.com",
    alt: "A BeBest blueberry energy drink can reflected in rippling dark water",
    detail: "bebest-site",
    detailAlt:
      "The BeBest website with splashing blueberries and its editorial headline",
    brief: "Show the drink in motion without making shoppers wait to buy it.",
    approach:
      "I built the storefront in Astro and used GSAP to choreograph an interactive 3D product presentation. The can moves through the story while the cart, delivery options and checkout stay within reach.",
    tools: "Astro, GSAP, interactive 3D, e-commerce integrations",
  },
  {
    id: "sloth",
    name: "Sloth.hr",
    category: "Scheduling platform",
    kind: "Business software",
    url: "https://sloth.hr",
    alt: "Sloth’s live booking homepage with service search and city filters",
    brief:
      "Make finding an appointment as straightforward as managing the calendar behind it.",
    approach:
      "I built a booking flow that starts with the service and location. The business side brings appointments, staff schedules and client records into the same application, so the calendar customers book from is the one the team works with.",
    tools: "Full-stack development, booking workflows, business management",
  },
  {
    id: "smartsite",
    name: "SmartSite Assistant",
    category: "AI platform",
    kind: "Independent product",
    alt: "SmartSite Assistant’s visual workflow editor showing how Bloom routes bakery inquiries",
    brief:
      "Give businesses a way to run AI assistants under their own brand and decide what each assistant can do.",
    approach:
      "I designed and developed a white-label SaaS platform for configuring agents, curating knowledge bases and connecting business tools. An agent can use approved information to answer a question and start a workflow in another system.",
    tools: "Multi-tenant SaaS, AI agents, knowledge management, automation",
  },
  {
    id: "budicki",
    name: "MK Ferdinand Budicki",
    category: "Website & custom CMS",
    kind: "Client project",
    url: "https://mk-ferdinand-budicki.hr",
    alt: "A blue radio-controlled model car racing on the club track",
    detail: "budicki-site",
    detailAlt: "Ferdinand Budicki club homepage featuring a model car chassis",
    brief:
      "Capture the energy of model racing and give the club an easy way to keep members informed.",
    approach:
      "I built a Next.js site with a purpose-built editor for club news, events, galleries and workshops. Organizers can publish the details members need without having to manage page layouts.",
    tools: "Next.js, custom CMS, editorial workflows",
  },
];
