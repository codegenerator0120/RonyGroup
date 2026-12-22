# Portfolio redesign: "The work, plainly"

## Why

The first portfolio had nearly every sign people now use to spot an AI-made site:

- near-black page, blue-purple-orange gradient text, glow blobs, animated wave lines
- three overlapping gradient circles as the logo
- slogans in twos and threes ("Many minds. One build." "Build. Automate. Create."), "together" ~20 times
- numbered small-caps eyebrow labels over every section
- filler: a stats row ("1 team"), value cards, a Discover/Design/Build/Launch process, a scrolling tool strip
- smooth-scroll hijacking and a cursor glow
- a shelved project (RonyBot) featured at the top, with a screenshot of an old design

Sources: utsubo.com "The Built with AI tell: 12 signals" (2026), 925studios.co "AI slop fonts and gradients",
supercharge.design "60 signs of AI slop in UI design", colorlib 2026 studio site roundups (the best studio sites
lead with the work and say plainly what they do, show proof, and how to reach them).

## Direction

A light page that reads like a studio's project index. The screenshots are the colour; the page itself
stays quiet.

1. **Header:** "Rony Group" and three links: Work, Team, Contact. No pill button.
2. **Intro:** one plain sentence saying who we are and what we make, and a short line on the three
   divisions with their leads. No slogan, no stats.
3. **Work:** five projects, one after another, each with:
   - name, one line, status, and year in a mono caption
   - the real screenshot, large, with a thin border
   - three short columns: *What it does*, *The hard part* (a real engineering problem we solved), *Who did what*
   - stack in plain text and a link to the source
4. **Team:** six people, role, a one-line bio, and the projects each worked on.
5. **Contact:** the email address, big, and a short form that opens the visitor's email app.
6. **Footer:** one line.

Removed: RonyBot (shelved), hero waves, cursor glow, smooth scroll, stats row, value cards, process, tool strip,
fake social links, gradient text.

## Tokens

| Token | Value | Use |
|---|---|---|
| paper | #fbfbf9 | page |
| ink | #141414 | text |
| muted | #5c5c57 | secondary text |
| faint | #6f6f69 | captions |
| line | #e3e2dc | rules, image frames |
| cobalt | #2340d0 | links, focus, the only accent |

Type: IBM Plex Sans for everything, IBM Plex Mono for captions (status, year, stack). Plex is an engineering
typeface; it fits a team that builds software and is not the default AI pick (Inter, Space Grotesk).

Mark: a black square with a white R drawn as one path. Used as the icon, favicon and social image.
