# Rony Group

> **Many minds. One build.** Build. Automate. Create.

The team portfolio site for Rony Group: one team, three divisions (Studio · AI Labs · Originals).

## Folders
| Path | What |
|------|------|
| `docs/01-content-structure.md` | Site story & content plan |
| `docs/02-brand.md` | Brand guide: colors, fonts, motion rules |
| `docs/03-gpt-prompts.md` | Image prompts to run in GPT |
| `site/` | The website (Next.js + Tailwind + Motion) |
| `projects/ronybook/` | **RonyBook**: appointment booking for salons & clinics ([README](projects/ronybook/README.md)) |
| `projects/ronyboard/` | **RonyBoard**: sales & inventory dashboard for small shops ([README](projects/ronyboard/README.md)) |
| `projects/huddle/` | **Huddle**: async stand-ups for remote teams ([README](projects/huddle/README.md)) |
| `projects/pixelpact/` | **Pixel Pact**: a co-op puzzle game for two, with Endless mode ([README](projects/pixelpact/README.md)) |
| `projects/documind/` | **DocuMind**: a document's key parts marked in the text, by an AI model in your browser ([README](projects/documind/README.md)) |

## Run the site
```bash
cd site
npm install
npm run dev     # open http://localhost:3000
```

## Edit content
Almost everything (team, projects, text, links) is in **`site/src/data/site.ts`**.
Items marked `PLACEHOLDER` are invented and should be replaced with real info.

## Images
- Team avatars: `site/public/images/team/<id>.png` (1024×1024). Project covers: `site/public/images/projects/<id>.png` (1600×1000). Social card: `site/public/og.png` (1200×630).
- These are **GPT concept art**: illustrated avatars, not photos of real members, and mockups, not product screenshots. Replace them with real portraits and captures when ready (same file names).
- After adding or replacing images, run `npm run images` (in `site/`) to regenerate blur-up placeholders.
- Next.js serves them as AVIF/WebP at the right size; the PNGs are the masters.
- Before launch, set `NEXT_PUBLIC_SITE_URL` (e.g. `https://ronygroup.dev`) so social previews use absolute URLs. On Vercel, the production URL is picked up automatically.

## Notes
- Scripts use `--webpack` because Turbopack crashes on this Windows machine when Windows Defender briefly locks build files.
- `site/scripts/patch-next-rename.mjs` runs after `npm install` and adds a short retry delay to Next.js file renames (same Defender issue).
