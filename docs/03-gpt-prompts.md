# GPT Image Prompts for the Rony Group Site

> ✅ **Status (2026-12-18):** all 13 images generated and integrated. See `RONY-IMAGE-HANDOFF.md` for the final prompts.

**How it works:** copy a prompt → paste it into GPT (image generation) → save the image to the path shown → tell Claude ("added the images"), and Claude wires them in.
The site already works without these images; each one is an upgrade.

> **Paste this STYLE block at the start of every prompt** so all images match:
>
> *Style guide: dark, premium tech aesthetic. Background near-black navy (#07080D). Accent colors only: electric blue #4F7CFF, violet #A855F7, coral #FF7A59, used as soft glowing light. Clean, minimal, modern, lots of negative space, subtle film grain, soft volumetric glow. No text, no letters, no watermarks, no logos unless asked.*

---

## 1. Team avatars (6 images): highest impact
Save as: `site/public/images/team/<id>.png` (ids: `alex`, `mina`, `daniel`, `sara`, `leo`, `yuna`), square 1024×1024.

> [STYLE] Create a stylized 3D portrait avatar of a friendly young software developer, shoulders up, facing slightly toward the camera, soft clay/3D render style (like a premium Pixar-inspired tech brand), smooth matte materials. Dark navy studio background with a soft **[COLOR]** rim light from one side. Confident, warm, approachable expression. Character details: **[DETAILS]**. Square image, centered, consistent framing so it works in a circle crop.

Fill in per member (swap in your real teammates later):
| id | [COLOR] | [DETAILS] |
|----|---------|-----------|
| alex | electric blue #4F7CFF | short dark hair, casual dark hoodie, calm leader energy |
| mina | electric blue #4F7CFF | shoulder-length black hair, round glasses, denim jacket |
| daniel | violet #A855F7 | short curly hair, beard, dark crewneck, thoughtful smile |
| sara | violet #A855F7 | blonde hair in a bun, light sweater, focused look |
| leo | coral #FF7A59 | messy hair, headphones around neck, graphic t-shirt, playful grin |
| yuna | coral #FF7A59 | long brown hair, beret, minimal black turtleneck, creative vibe |

> Tip: generate all 6 in one GPT conversation and say "same style, same framing, same lighting as the previous one" each time.

## 2. Project cover images (6 images)
Save as: `site/public/images/projects/<id>.png` (ids: `ronybook`, `ronybot`, `pixelpact`, `ronyboard`, `documind`, `huddle`), landscape 1600×1000.

> [STYLE] A floating, slightly tilted 3D mockup of **[SCREEN]** on a dark navy background, lit by a soft **[COLOR]** glow from below, with gentle reflections and shallow depth of field. Clean UI with abstract shapes instead of readable text. Landscape 16:10.

| id | [COLOR] | [SCREEN] |
|----|---------|----------|
| ronybook | electric blue | a laptop showing a modern appointment booking calendar web app |
| ronybot | violet | a phone showing an AI chat assistant conversation, with a calendar confirmation card |
| pixelpact | coral | a stylized pixel-art co-op puzzle game level split into two colored halves, with two small characters |
| ronyboard | electric blue | a desktop monitor showing a sales dashboard with bar and line charts |
| documind | violet | a document turning into glowing summary cards and checklists |
| huddle | coral | two phones side by side showing a simple team check-in app with avatar bubbles |

## 3. Social share image (1 image)
Save as: `site/public/og.png`, 1200×630.

> [STYLE] Wide hero banner: three glowing translucent spheres (blue #4F7CFF, violet #A855F7, coral #FF7A59) converging and overlapping in the center, their overlap glowing bright white, like three teams merging into one. Soft light trails show their paths coming from three directions. Leave empty space on the left third for a title. 1200×630.

## 4. (Optional) Logo exploration
Our current logo is three overlapping circles (built in code). If you want alternatives:

> Design a modern minimal logo mark for a software team called "Rony Group". Concept: three shapes (one per team: web apps, AI, creative apps/games) converging into one, with a bright overlap where they meet = teamwork. Colors: #4F7CFF, #A855F7, #FF7A59 on #07080D. Flat vector, no gradients beyond the overlaps, readable at 16px. Show 4 concepts on one sheet.

---

## After adding images: what Claude will do
- Set `image: "/images/team/alex.png"` etc. in `site/src/data/site.ts`
- Add `og.png` to the page metadata
- Check that everything still looks in harmony
