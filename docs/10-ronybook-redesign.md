# RonyBook redesign: "The Book"

Why: the dashboard was the generic dark admin template (sidebar, four KPI tiles, a blue bar chart). The booking site was a dark brown page with gold glow and gradient blobs. Both read as AI-made.

## What real products do (research, Dec 2026)

- **Boulevard**: its "Front Desk" view is what reviewers praise. It shows who is waiting, who is running late and who has checked out, at a glance. Its live calendar shows every provider side by side.
- **Fresha / Square / Mangomint**: appointments are coloured by service or status. Colour carries meaning, not decoration.
- **Premium salon sites (Hershesons and others)**: editorial. Big type, a price list you can read, and booking that takes the middle of the page instead of hiding behind a button.
- **The real salon artefacts**: the paper appointment book at the desk (one ruled column per stylist) and the little appointment card you take home ("Your next appointment: ___ at ___ with ___").

## Direction

One idea runs through both sides: **the appointment book**. The customer books in the same columns the owner reads.

### Booking site (Lumen Studio)
- Chalk white with ink type and one brand colour, chair green `#1d4a37`. No glow, no gradients, no fake photos.
- **Type:** Archivo throughout. The headings use Archivo's condensed width, set heavy in upper case, like salon signage. No serif, no italics.
- **Masthead:** a green band with the studio's name set large across the width, and a live line under it showing open/closed, address and the next free chair.
- **The menu:** the services are a typeset price list. Each row has a number, a name, a description, a duration and a price. Picking a row starts the booking.
- **Day strip, then "the book":** one column per stylist who offers the service, showing that day's open times. Choosing a time also chooses the person, in one tap. A "First free" shortcut sits on top.
- **The appointment card:** a sticky card with printed lines (Date, Time, With, Total) that fill in as you go. The confirmation page shows the same card, filled in.
- **Team:** large colour blocks with initials. These are photo slots; a photo replaces the block as soon as one is added.

### Owner dashboard (RonyBook)
- Light and neutral. The chrome stays quiet, so colour means one thing: **service**. The service colours are a validated categorical palette, with a legend and text on every block.
- **No sidebar:** a top bar holds the product, the studio and the tabs.
- **The week is the date picker:** seven day cells, each with its appointment count and a small bar. This replaces the separate chart.
- **The day in one sentence:** "5 appointments · $310 expected, $85 more than last Tuesday · $30 in deposits · none cancelled". This replaces the four KPI tiles.
- **Front desk list (from Boulevard):** In the chair now, Up next, Later today, Done. Each person shows their time and a status, and selecting one opens the details.
- **The book:** stylist columns ruled every 15 minutes like paper, a red "now" line, and blocks coloured by service.

## Colours

| Token | Value |
|---|---|
| Chalk paper | `#f3f2ee` |
| Surface | `#ffffff` |
| Ink | `#151514` |
| Chair green | `#1d4a37` |
| Mint highlight | `#d5e8dc` |
| Line | `#dcdad3` |

**Services:** haircut `#257de0`, colour `#f47230`, beard `#00b894`, facial `#6a4ce2`, consultation `#ee7fac`. Checked with the dataviz validator in light mode: the CVD and normal-vision checks pass, and the contrast warning is handled with visible labels.

**Staff (avatars and team blocks only):**

| Person | Colour |
|---|---|
| Ava | `#b4532a` (terracotta) |
| Noah | `#33507e` (indigo) |
| Mia | `#7d6a2a` (ochre) |
