/**
 * RONY GROUP: all site content lives here.
 * Edit this file to change text, members, projects, and links.
 * Everything marked PLACEHOLDER was invented to get started; replace it with real info.
 */

export type DivisionId = "studio" | "ai" | "originals";

export type Division = {
  id: DivisionId;
  name: string;
  short: string;
  oneLiner: string;
  lead: string; // member id
};

export type Member = {
  id: string;
  name: string; // PLACEHOLDER
  role: string;
  division: DivisionId;
  bio: string;
  /** Illustrated avatar (GPT concept art, not a real photo). Replace with a real portrait when ready. */
  image?: string;
  links: { github?: string; linkedin?: string };
};

export type Project = {
  id: string;
  name: string;
  division: DivisionId;
  year: number;
  tagline: string;
  description: string;
  /** One real engineering problem the project had to solve. */
  hardPart: string;
  /** Who did what. Member ids, in the order they should be listed. */
  credits: { member: string; did: string }[];
  tech: string[];
  /** "Ready to launch": built and tested, not deployed yet. */
  status: "Live" | "Ready to launch" | "In progress";
  image: string;
  imageAlt: string;
  demo?: string;
  github?: string;
};

const repo = "https://github.com/codegenerator0120/RonyGroup";

export const site = {
  name: "Rony Group",
  intro:
    "Rony Group is six developers who build software as one team: web apps for businesses, AI tools that take over dull work, and a few products of our own.",
  email: "hello@ronygroup.dev", // PLACEHOLDER
  github: repo,
  year: 2026,
};

export const nav = [
  { label: "Work", href: "#work" },
  { label: "Team", href: "#team" },
  { label: "Contact", href: "#contact" },
];

export const divisions: Division[] = [
  { id: "studio", name: "Rony Studio", short: "Studio", oneLiner: "Web apps that businesses run on.", lead: "alex" },
  { id: "ai", name: "Rony AI Labs", short: "AI Labs", oneLiner: "AI tools that take over repetitive work.", lead: "daniel" },
  { id: "originals", name: "Rony Originals", short: "Originals", oneLiner: "Our own apps and games.", lead: "leo" },
];

// PLACEHOLDER team: replace names, roles, bios, and links with the real members.
export const team: Member[] = [
  {
    id: "alex",
    name: "Alex Rivera",
    role: "Founder, full-stack lead",
    division: "studio",
    bio: "Turns a rough idea into a plan, then into a product. Owns the databases.",
    image: "/images/team/alex.png",
    links: {},
  },
  {
    id: "mina",
    name: "Mina Cho",
    role: "Full-stack developer",
    division: "studio",
    bio: "Builds the screens people use every day and the APIs behind them.",
    image: "/images/team/mina.png",
    links: {},
  },
  {
    id: "daniel",
    name: "Daniel Okafor",
    role: "AI lead",
    division: "ai",
    bio: "Connects language models to real data, and checks that what they say is true.",
    image: "/images/team/daniel.png",
    links: {},
  },
  {
    id: "sara",
    name: "Sara Lindqvist",
    role: "ML and data engineer",
    division: "ai",
    bio: "Writes the data pipelines behind our AI tools and dashboards.",
    image: "/images/team/sara.png",
    links: {},
  },
  {
    id: "leo",
    name: "Leo Tanaka",
    role: "Originals lead, games and mobile",
    division: "originals",
    bio: "Designs games and small apps, and tunes them until they feel right.",
    image: "/images/team/leo.png",
    links: {},
  },
  {
    id: "yuna",
    name: "Yuna Petrova",
    role: "Product designer",
    division: "originals",
    bio: "Designs every Rony product, from the first sketch to the last pixel.",
    image: "/images/team/yuna.png",
    links: {},
  },
];

export const projects: Project[] = [
  {
    id: "ronybook",
    name: "RonyBook",
    division: "studio",
    year: 2026,
    tagline: "Appointment booking for salons and clinics",
    description:
      "Customers pick a service from the menu, then a time in their stylist's column, and pay a deposit. Owners get a front desk list and the day's appointment book, with refunds and reminder emails handled.",
    hardPart:
      "Two customers taking the same 3:00 chair at the same moment. The database settles it: one gets the booking, the other is told straight away that the time was just taken.",
    credits: [
      { member: "alex", did: "booking engine, payments" },
      { member: "mina", did: "booking pages, owner dashboard" },
      { member: "yuna", did: "design" },
    ],
    tech: ["Next.js", "PostgreSQL", "Stripe", "Resend"],
    status: "Ready to launch",
    image: "/images/projects/ronybook-book.png",
    imageAlt: "RonyBook running as Lumen Studio: a green masthead, the next free chairs, and the start of the booking menu",
    github: `${repo}/tree/main/projects/ronybook`,
  },
  {
    id: "huddle",
    name: "Huddle",
    division: "originals",
    year: 2026,
    tagline: "Stand-up for remote teams, without the meeting",
    description:
      "Everyone posts done, doing and blocked when their morning starts. A band shows where each teammate's day is: who is asleep, who is working, who has checked in. Teammates react and pick up blockers.",
    hardPart:
      "A demo team in six time zones that keeps posting by itself. Their posts are written ahead with real timestamps, and every page shows only what has happened by now. No background jobs, and the tests can move through a whole week.",
    credits: [
      { member: "leo", did: "product, check-in flow" },
      { member: "mina", did: "app, database" },
      { member: "yuna", did: "design, the sun band" },
    ],
    tech: ["Next.js", "PostgreSQL", "PWA"],
    status: "Ready to launch",
    image: "/images/projects/huddle-sun.png",
    imageAlt: "Huddle's Today page: one sentence on the team's status, then a band showing night, daylight and working hours for six teammates, with check-ins and a line at now",
    github: `${repo}/tree/main/projects/huddle`,
  },
  {
    id: "pixelpact",
    name: "Pixel Pact",
    division: "originals",
    year: 2026,
    tagline: "A co-op puzzle game you can only solve with a friend",
    description:
      "Sol walks on amber, Nox on teal, and no level can be finished alone. Twelve hand-made puzzles, then an endless mode. Play on one keyboard or online, in the browser.",
    hardPart:
      "Endless mode makes new levels forever, and none of them may be impossible. A solver plays every generated level before you see it, and makes each round a little harder than the last.",
    credits: [
      { member: "leo", did: "game design, levels" },
      { member: "yuna", did: "pixel art" },
      { member: "daniel", did: "level solver, online play" },
    ],
    tech: ["TypeScript", "Canvas", "WebSockets", "Node.js"],
    status: "Ready to launch",
    image: "/images/projects/pixelpact-title.png",
    imageAlt: "Pixel Pact's title screen: the pixel logo above a level where Sol and Nox work a crate, pressure plates and gates",
    github: `${repo}/tree/main/projects/pixelpact`,
  },
  {
    id: "ronyboard",
    name: "RonyBoard",
    division: "studio",
    year: 2026,
    tagline: "Sales and stock for a small shop",
    description:
      "Opens with one sentence on how today is going, then the pace through the day, what needs reordering, what is selling and the busiest hours. Ring up a sale on its register and every number moves.",
    hardPart:
      "Saying whether today is good. RonyBoard compares today, hour by hour, with a usual day like it, not with yesterday, so a quiet Monday is not mistaken for a bad one.",
    credits: [
      { member: "mina", did: "dashboard" },
      { member: "sara", did: "data, the usual-day model" },
      { member: "alex", did: "register, database" },
    ],
    tech: ["Next.js", "PostgreSQL", "SVG charts"],
    status: "Ready to launch",
    image: "/images/projects/ronyboard-ledger.png",
    imageAlt: "RonyBoard for Little Harbor Coffee, headed \"Monday so far: $996 from 102 orders\", with a pace line against a usual Monday and a reorder list",
    github: `${repo}/tree/main/projects/ronyboard`,
  },
  {
    id: "documind",
    name: "DocuMind",
    division: "ai",
    year: 2026,
    tagline: "Reads a document and marks what matters in the text",
    description:
      "Drop in a contract, report or meeting transcript. DocuMind highlights the summary and key points, lists who has to do what by when, and answers questions by pointing at the passage.",
    hardPart:
      "No server and no API bill. The model runs in the visitor's browser, and every answer is a passage from the document itself, so it cannot make anything up.",
    credits: [
      { member: "sara", did: "reading pipeline" },
      { member: "daniel", did: "model, questions" },
      { member: "yuna", did: "design" },
    ],
    tech: ["TypeScript", "Transformers.js", "pdf.js"],
    status: "Ready to launch",
    image: "/images/projects/documind-reader.png",
    imageAlt: "DocuMind showing a meeting transcript with the summary and key points highlighted, and the answer to \"What deposit will clients pay?\" pointing at its passage",
    github: `${repo}/tree/main/projects/documind`,
  },
];

export const divisionById = Object.fromEntries(divisions.map((d) => [d.id, d])) as Record<DivisionId, Division>;
export const memberById = Object.fromEntries(team.map((m) => [m.id, m])) as Record<string, Member>;
