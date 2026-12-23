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
  services: string[];
  lead: string; // member id
};

export type Member = {
  id: string;
  name: string; // PLACEHOLDER
  role: string;
  division: DivisionId;
  skills: string[];
  bio: string;
  /** Illustrated avatar (GPT concept art, not a real photo). Replace with a real portrait when ready. */
  image?: string;
  links: { github?: string; linkedin?: string };
};

export type Project = {
  id: string;
  name: string;
  division: DivisionId;
  tagline: string;
  description: string;
  tech: string[];
  contributors: string[]; // member ids
  /** "Ready to launch": built and tested, not deployed yet. */
  status: "Live" | "Ready to launch" | "In progress" | "Coming soon";
  /** Cover: a real screenshot once the project is built, GPT concept art until then. */
  image?: string;
  imageAlt?: string;
  demo?: string;
  github?: string;
};

export const site = {
  name: "Rony Group",
  headline: ["Many minds.", "One build."],
  tagline: ["Build.", "Automate.", "Create."],
  intro:
    "We're a team of developers who design, build, and launch software together: web apps for businesses, AI that automates work, and products of our own.",
  email: "kevin@ronygroup.dev",
  phone: "+1 929 786 2175",
  github: "https://github.com/rony-group", // PLACEHOLDER
  linkedin: "https://www.linkedin.com/company/rony-group", // PLACEHOLDER
  x: "https://x.com/ronygroup", // PLACEHOLDER
  year: 2026,
};

export const nav = [
  { label: "About", href: "#about" },
  { label: "Divisions", href: "#divisions" },
  { label: "Projects", href: "#projects" },
  { label: "Process", href: "#process" },
  { label: "Team", href: "#team" },
  { label: "Contact", href: "#contact" },
];

export const manifesto = {
  title: "One team. Every step.",
  text: "Rony Group started with a simple idea: great software isn't built by one person, it's built by people who trust each other. We plan together, review each other's work, and own every result as a team.",
  values: [
    {
      title: "Build together",
      text: "Every project has many hands and many eyes. No one ships alone.",
    },
    {
      title: "Own it together",
      text: 'No "my code" or "your code". Only our product, and our name on it.',
    },
    {
      title: "Ship together",
      text: "We finish what we start, on time, as one team.",
    },
  ],
};

export const divisions: Division[] = [
  {
    id: "studio",
    name: "Rony Studio",
    short: "Studio",
    oneLiner: "Web apps that help businesses run and grow.",
    services: ["Websites & landing pages", "Custom web apps", "Dashboards & admin panels"],
    lead: "alex",
  },
  {
    id: "ai",
    name: "Rony AI Labs",
    short: "AI Labs",
    oneLiner: "AI that removes boring, repetitive work.",
    services: ["AI chatbots & assistants", "Automation workflows", "Smart document tools"],
    lead: "daniel",
  },
  {
    id: "originals",
    name: "Rony Originals",
    short: "Originals",
    oneLiner: "Our own apps and games, made with love.",
    services: ["Mobile & web apps", "Games", "Open-source tools"],
    lead: "leo",
  },
];

// PLACEHOLDER team: replace names, roles, skills, and links with the real members.
export const team: Member[] = [
  {
    id: "alex",
    name: "Alex Rivera",
    role: "Founder · Full-Stack Lead",
    division: "studio",
    skills: ["Next.js", "System design", "Leadership"],
    bio: "Turns rough ideas into shipped products and keeps the whole team moving in one direction.",
    image: "/images/team/alex.png",
    links: { github: "#", linkedin: "#" },
  },
  {
    id: "mina",
    name: "Mina Cho",
    role: "Full-Stack Developer",
    division: "studio",
    skills: ["React", "Node.js", "PostgreSQL"],
    bio: "Builds fast, clean interfaces and the APIs behind them. Never leaves a bug behind.",
    image: "/images/team/mina.png",
    links: { github: "#", linkedin: "#" },
  },
  {
    id: "daniel",
    name: "Daniel Okafor",
    role: "AI Lead",
    division: "ai",
    skills: ["LLM apps", "Python", "RAG"],
    bio: "Makes AI actually useful by connecting models to real business data and real workflows.",
    image: "/images/team/daniel.png",
    links: { github: "#", linkedin: "#" },
  },
  {
    id: "sara",
    name: "Sara Lindqvist",
    role: "ML & Data Engineer",
    division: "ai",
    skills: ["Data pipelines", "Automation", "FastAPI"],
    bio: "Builds the data plumbing that keeps our AI smart and our dashboards honest.",
    image: "/images/team/sara.png",
    links: { github: "#", linkedin: "#" },
  },
  {
    id: "leo",
    name: "Leo Tanaka",
    role: "Originals Lead · Game & Mobile",
    division: "originals",
    skills: ["Unity", "React Native", "Game design"],
    bio: "Designs games and apps people want to come back to, and makes them feel alive.",
    image: "/images/team/leo.png",
    links: { github: "#", linkedin: "#" },
  },
  {
    id: "yuna",
    name: "Yuna Petrova",
    role: "Product Designer · Brand",
    division: "originals",
    skills: ["Figma", "UI/UX", "Motion design"],
    bio: "Gives every Rony product one look and one feel, and guards the brand.",
    image: "/images/team/yuna.png",
    links: { github: "#", linkedin: "#" },
  },
];

// PLACEHOLDER projects: our planned demos. Update status/links as they ship.
export const projects: Project[] = [
  {
    id: "ronybook",
    name: "RonyBook",
    division: "studio",
    tagline: "Appointment booking for salons & clinics",
    description: "Customers pick from the menu, then a time in their stylist's column, with deposits, refunds and reminders handled. Owners get a front desk view and the day's appointment book.",
    tech: ["Next.js", "PostgreSQL", "Stripe", "Resend"],
    contributors: ["alex", "mina", "yuna"],
    image: "/images/projects/ronybook-book.png",
    imageAlt: "Screenshot of RonyBook: Lumen Studio's green masthead, live next openings and the start of the booking menu",
    status: "Ready to launch",
    github: "https://github.com/codegenerator0120/RonyGroup/tree/main/projects/ronybook",
  },
  {
    id: "ronybot",
    name: "RonyBot",
    division: "ai",
    tagline: "An AI receptionist that books real appointments",
    description: "Customers ask in their own words. RonyBot finds real open times and books, moves or cancels inside RonyBook, but only after the customer taps Confirm.",
    tech: ["Claude API", "Tool use", "Next.js", "TypeScript"],
    contributors: ["daniel", "sara", "alex"],
    image: "/images/projects/ronybot-chat.png",
    imageAlt: "Screenshot of RonyBot: a chat on the demo salon's booking page showing a booking card with a Confirm button",
    status: "In progress",
    github: "https://github.com/codegenerator0120/RonyGroup/tree/main/projects/ronybook/src/bot",
  },
  {
    id: "pixelpact",
    name: "Pixel Pact",
    division: "originals",
    tagline: "A co-op puzzle game you can only solve together",
    description: "Sol walks on amber, Nox on teal, and no level can be finished alone. Twelve hand-made puzzles, then Endless: new rounds forever, each harder than the last, built and checked by a solver. Play on one keyboard or online with a friend, right in the browser.",
    tech: ["TypeScript", "Canvas", "WebSockets", "Node.js"],
    contributors: ["leo", "yuna", "daniel"],
    image: "/images/projects/pixelpact-title.png",
    imageAlt: "Pixel Pact title screen: the pixel logo above a level where Sol and Nox work a crate, plates and gates",
    status: "Ready to launch",
    github: "https://github.com/codegenerator0120/RonyGroup/tree/main/projects/pixelpact",
  },
  {
    id: "ronyboard",
    name: "RonyBoard",
    division: "studio",
    tagline: "Sales & inventory dashboard for small shops",
    description: "Opens with one sentence: how today is going against a usual day like it. Then the pace line, what needs reordering, what's selling and the busiest hours. Ring up a sale on its register and watch every number move.",
    tech: ["Next.js", "PostgreSQL", "TypeScript", "SVG charts"],
    contributors: ["mina", "sara", "alex"],
    image: "/images/projects/ronyboard-ledger.png",
    imageAlt: "Screenshot of RonyBoard: Little Harbor Coffee's overview, headed \"Monday so far: $996 from 102 orders\", with a pace line against a usual Monday and a reorder list",
    status: "Ready to launch",
    github: "https://github.com/codegenerator0120/RonyGroup/tree/main/projects/ronyboard",
  },
  {
    id: "documind",
    name: "DocuMind",
    division: "ai",
    tagline: "A document's summary, key points and action items, marked in the text",
    description: "Drop in a contract, report or meeting transcript. An AI model running in your browser highlights what matters, finds who has to do what by when, and answers questions by pointing at the passage. Free, private, and it never makes things up.",
    tech: ["Transformers.js", "Embeddings", "pdf.js", "TypeScript"],
    contributors: ["sara", "daniel", "yuna"],
    image: "/images/projects/documind-reader.png",
    imageAlt: "Screenshot of DocuMind: a meeting transcript with highlighted summary and key points, and the answer to \"What deposit will clients pay?\" pointing at the passage",
    status: "Ready to launch",
    github: "https://github.com/codegenerator0120/RonyGroup/tree/main/projects/documind",
  },
  {
    id: "huddle",
    name: "Huddle",
    division: "originals",
    tagline: "A tiny async stand-up app for remote teams",
    description: "Skip the stand-up meeting. Everyone posts done, doing and blocked in 30 seconds when their morning starts. One band shows where each teammate's day is, so you know who is asleep, who is working and who has checked in. Teammates react and pick up blockers. Installable as an app.",
    tech: ["Next.js", "PWA", "PostgreSQL", "TypeScript"],
    contributors: ["leo", "mina", "yuna"],
    image: "/images/projects/huddle-sun.png",
    imageAlt: "Huddle Today page: one sentence with the team's status, then a band showing night, daylight and working hours for six teammates in six time zones, with check-in markers and a line at now",
    status: "Ready to launch",
    github: "https://github.com/codegenerator0120/RonyGroup/tree/main/projects/huddle",
  },
];

export const processSteps = [
  { title: "Discover", text: "We listen first and understand the real problem before writing a line of code." },
  { title: "Design", text: "We shape the idea into flows, screens, and a clear plan the whole team agrees on." },
  { title: "Build", text: "We code in small steps, review each other's work, and test everything." },
  { title: "Launch", text: "We ship, measure, and keep improving, together, long after launch day." },
];

export const techStack = [
  "Next.js", "React", "TypeScript", "Tailwind CSS", "Node.js", "Python", "FastAPI", "PostgreSQL",
  "Supabase", "Claude API", "Unity", "React Native", "Figma", "Docker", "Vercel", "Git",
];

export const divisionById = Object.fromEntries(divisions.map((d) => [d.id, d])) as Record<DivisionId, Division>;
export const memberById = Object.fromEntries(team.map((m) => [m.id, m])) as Record<string, Member>;
