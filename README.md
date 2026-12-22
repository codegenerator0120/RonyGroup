# Rony Group

The team portfolio site for Rony Group: one team, three divisions (Studio · AI Labs · Originals).

## Folders
| Path | What |
|------|------|
| `docs/01-content-structure.md` | Site story & content plan |
| `docs/02-brand.md` | First brand guide (replaced by `docs/12-portfolio-redesign.md`) |
| `docs/12-portfolio-redesign.md` | Current site design: why, layout, colours, type |
| `docs/03-gpt-prompts.md` | Image prompts to run in GPT |
| `site/` | The website (Next.js + Tailwind) |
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
- Project covers are real screenshots of each project (`site/public/images/projects/`, 16:10, 2560×1600 or 1600×1000). Use a new file name when replacing one: Next.js caches images by name.
- Team avatars (`site/public/images/team/<id>.png`, 1024×1024) are **GPT concept art**, not photos of real members. Replace them with real portraits before launch: they are the most obvious AI-made thing left on the site.
- Social card: `site/public/og.png` (1200×630). Icons: edit `site/src/app/icon.svg`, then run `node scripts/gen-icons.mjs` in `site/`.
- After adding or replacing images, run `npm run images` (in `site/`) to regenerate blur-up placeholders.
- Next.js serves them as AVIF/WebP at the right size; the PNGs are the masters.
- Before launch, set `NEXT_PUBLIC_SITE_URL` (e.g. `https://ronygroup.dev`) so social previews use absolute URLs. On Vercel, the production URL is picked up automatically.

## Notes
- Scripts use `--webpack` because Turbopack crashes on this Windows machine when Windows Defender briefly locks build files.
- `site/scripts/patch-next-rename.mjs` runs after `npm install` and adds a short retry delay to Next.js file renames (same Defender issue).
