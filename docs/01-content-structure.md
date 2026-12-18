# Rony Group Website: Step 1, Content & Structure (DRAFT v1)

> Status: draft for review. Text in [brackets] is a placeholder for the team to fill in.

---

## 1. The core idea

**One message the visitor must leave with:**
> *"Rony Group is a real team. They think, build, and ship together, and together they can build anything."*

**Concept name: "Converge"**
Throughout the site, separate pieces come together into one whole, the way individual members come together into one team.

- Three division colors work like three threads that meet and weave together.
- Elements don't just "appear". They **join**: they move toward each other and lock into place.
- People are always shown **connected** (lines, links, shared projects), never isolated.

---

## 2. Story flow (one page)

Each section is one chapter of the same story.

| # | Section | Chapter in the story | Visitor should think... |
|---|---------|----------------------|--------------------------|
| 0 | Header | — | "Clean, professional." |
| 1 | Hero | **We are one team** | "These pieces form one thing." |
| 2 | About / Manifesto | **How we think together** | "They have shared values." |
| 3 | Divisions | **Three strengths, one team** | "They cover web, AI, and creative." |
| 4 | Projects | **What we built together** | "Real work, and many hands on each." |
| 5 | How We Work | **How we pass the baton** | "Their process is smooth teamwork." |
| 6 | Team | **The people behind it** | "Real people, connected to each other." |
| 7 | Tech Stack | **Our shared toolbox** | "They use modern tools." |
| 8 | Contact | **Join forces with us** | "I want to work with them." |
| 9 | Footer | **Built together** | — |

---

## 3. Section-by-section content

### 0. Header
- Logo (left) · Menu: About · Divisions · Projects · Process · Team · Contact · Button: **Work with us**
- Becomes compact and blurred-glass when scrolling.

### 1. Hero: "We are one team"
- **Eyebrow:** RONY GROUP
- **Headline:** **Many minds. One build.**
- **Tagline:** Build. Automate. Create.
- **Sub-text:** We're a team of developers who design, build, and launch software *together*: web apps for businesses, AI that automates work, and products of our own.
- **Buttons:** `See what we built together` · `Work with us`
- **Visual:** three glowing shapes (one per division) float in from different sides and **merge into the Rony Group logo**.
- **Small stats row:** `[N] members · 3 divisions · [N] projects · 1 team`

### 2. About / Manifesto: "How we think together"
- **Title:** One team. Every step.
- **Text:** Rony Group started with a simple idea: great software isn't built by one person, it's built by people who trust each other. We plan together, review each other's work, and own every result as a team.
- **Three values (cards):**
  1. **Build together:** every project has many hands and many eyes.
  2. **Own it together:** no "my code" or "your code", only *our* product.
  3. **Ship together:** we finish what we start, as one team.

### 3. Divisions: "Three strengths, one team"
- **Title:** Three strengths. One team.
- **Sub:** Each division has its own focus, and every project draws on all three.

| Division | One-liner | Services |
|----------|-----------|----------|
| **Rony Studio** | Web apps that help businesses run and grow. | Websites & landing pages · Custom web apps · Dashboards & admin panels |
| **Rony AI Labs** | AI that removes boring, repetitive work. | AI chatbots & assistants · Automation workflows · Smart document tools |
| **Rony Originals** | Our own apps and games, made with love. | Mobile & web apps · Games · Open-source tools |

- **Visual:** three cards with lines connecting them to a center point labelled "Rony Group".

### 4. Projects: "What we built together"
- **Title:** Built together.
- **Filter:** All · Studio · AI Labs · Originals
- **Each card:** image · name · division tag · one-line description · tech tags · **contributor avatars (who built it)** · Demo / GitHub links
- **Placeholder projects:**
  1. **RonyBook** (Studio): appointment booking for salons & clinics.
  2. **RonyBot** (AI Labs): an AI assistant that answers questions and books appointments *inside RonyBook*.
  3. **[Original app/game name]** (Originals): [one-line description].
- **Highlight banner:** "RonyBot + RonyBook: our AI books real appointments in our own system." (proof of cross-division teamwork)

### 5. How We Work: "How we pass the baton"
- **Title:** From idea to launch, together.
- **Steps (a relay line passes through each):**
  1. **Discover:** we listen and understand the real problem.
  2. **Design:** we shape the idea into screens and plans.
  3. **Build:** we code, review each other, and test.
  4. **Launch:** we ship, measure, and keep improving.

### 6. Team: "The people behind it"
- **Title:** The people behind Rony Group.
- **Each card:** photo/avatar · name · role · division · top 3 skills · GitHub / LinkedIn
- **Visual:** cards connected like a network. **Hover a member → lines light up to the projects they worked on.**
- **Members:** [Name, role, division, skills] × [N]

### 7. Tech Stack: "Our shared toolbox"
- **Title:** Our shared toolbox.
- **Logos:** [team's real tools, e.g. React, Next.js, TypeScript, Node.js, Python, PostgreSQL, OpenAI/Claude API, Figma, Git]
- **Visual:** a slow, endless scrolling logo strip.

### 8. Contact: "Join forces with us"
- **Title:** Let's build something together.
- **Sub:** Have an idea, a project, or a problem? Tell us, and the whole team will be on it.
- **Form:** Name · Email · What do you need? (Studio / AI Labs / Originals / Not sure) · Message · `Send`
- **Also:** [team email] · [GitHub org] · [social links]

### 9. Footer
- Logo · short menu · socials
- **"Built together by Rony Group © 2026"**

---

## 4. Motion & effects plan ("harmony" rules)

All motion follows the same rules, so the whole site feels like one piece.

**Principle:** *things come together.* Movement is always toward each other or toward the center, never random.

| Rule | Value |
|------|-------|
| One easing curve everywhere | smooth ease-out, e.g. `cubic-bezier(0.22, 1, 0.36, 1)` |
| Three speeds only | fast 200ms (hover) · base 500ms (reveal) · slow 900ms (hero/story moments) |
| Stagger | items arrive one after another (80–120ms apart), like teammates joining |
| Distance | small moves (20–40px), calm and never jumpy |
| Accessibility | respect "reduce motion": then show everything with simple fades only |

**Signature moments:**
1. **Hero merge:** three division shapes fly in and merge into the logo.
2. **Scroll thread:** a thin line in three colors runs down the page and "stitches" sections together as you scroll.
3. **Division connect:** lines draw from each division card to the center.
4. **Relay line:** in How We Work, a glowing dot travels step to step like a baton.
5. **Team network:** hovering a member lights up connections to their projects.
6. **Micro-interactions:** buttons and cards lift and glow softly on hover; the cursor gets a soft glow trail in the brand colors (desktop only).

**Proposed tools:** Next.js + Tailwind CSS + Motion (Framer Motion) for animation + Lenis for smooth scrolling.

---

## 5. Open questions for the team
1. ✅ APPROVED: headline **"Many minds. One build."**
2. Team members: names, roles, divisions, skills, links. Real photos or GPT avatars?
3. Your real tech stack.
4. A name and description for the Originals project.
5. Contact email and social links.
6. Confirm the stack: Next.js + Tailwind + Motion?
