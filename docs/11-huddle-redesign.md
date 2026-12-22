# Huddle redesign: "Follow the sun"

The first Huddle looked like every admin template: dark sidebar, Inter, stat tiles, blue accents. This pass
makes the product's one real idea, a team spread across time zones, into the thing you see first.

## Research

- **Range check-ins** (range.co): a check-in is a short list, read like a feed, not a form-heavy dashboard.
- **Basecamp automatic check-ins**: the question is asked at the person's own time; answers are a calm,
  readable stream.
- **Every Time Zone** (everytimezone.com): one horizontal band per place, night shown as dark, a single
  vertical "now" line. People understand it at a glance.

## Direction

1. **Headline as a sentence.** "Good morning, Sam. 5 of 6 checked in, 1 blocker open." No KPI tiles.
2. **Sun band.** One row per teammate, 12 hours either side of now: night (navy), daylight (pale blue),
   working hours (amber), a green check where they checked in, a black line at now. Mornings arrive from
   the right. Each row has a screen-reader sentence and a legend; colour is never the only signal.
3. **Top bar, no sidebar.** Pill links, blocker count badge. Narrow pages (760px) for reading.
4. **Join page in night navy**, with the live demo team's sun band beside the form.

## Tokens

| Token | Value | Use |
|---|---|---|
| paper | #f4f5f7 | page |
| surface | #ffffff | cards |
| ink | #10141c | text, primary button |
| muted | #586070 | secondary text |
| line | #e1e4ea | borders |
| night | #1a2138 | night in the band, demo strip, join page |
| sun | #f2a516 | working hours, "Your turn" edge |
| daylight | #dfe6f1 | daylight in the band |
| done | #23784d | check-ins, done lines |
| accent | #d23f26 | blockers only |

Type: Instrument Sans (width axis), one family. Icon: a navy square with a half sun on the horizon.

## Checks

e2e 29/29, unit 13/13, typecheck clean, no horizontal overflow at 390px, no console errors.
