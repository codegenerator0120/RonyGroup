# RonyBook: image prompts for GPT

RonyBook looks finished without photos: each team member has a block in their own colour, and the
masthead is plain chair green. Photos make the demo salon feel like a real place. Generate these, save
them at the paths shown, then set each path in `projects/ronybook/src/lib/look.ts`. The page switches
to the photo automatically.

(Rewritten for the "The Book" redesign, Dec 2026: [10-ronybook-redesign.md](10-ronybook-redesign.md). Service photos are no longer
used, and the old dark, golden style is gone.)

**Shared style (add to every prompt):** clean, natural documentary photography, daylight, true-to-life colour, real
skin texture, calm and unposed, no text, no logos, no watermarks.

## Team: `public/images/team/` (1600×1200, landscape 4:3, waist up)
These are fictional people for the demo. Each one stands in front of a flat painted wall in their calendar colour,
so the photo replaces their colour block without changing the page.

| File | Prompt |
|---|---|
| `ava.jpg` | Photo of a woman in her mid-30s, East Asian, sleek dark bob, black linen apron over a white shirt, holding a comb, quiet confident smile, standing in front of a flat terracotta-orange painted wall (#b4532a), soft daylight from the left. Shared style. |
| `noah.jpg` | Photo of a man around 30, Korean-American, short textured hair and a neat beard, plain white t-shirt, barber's comb in his shirt pocket, relaxed expression, standing in front of a flat deep indigo-blue painted wall (#33507e), soft daylight. Shared style. |
| `mia.jpg` | Photo of a woman in her late 20s, Latina, dark curly hair tied back, cream linen tunic, gentle smile, standing in front of a flat ochre-olive painted wall (#7d6a2a), soft daylight. Shared style. |

## Masthead texture: `public/images/hero.jpg` (2400×1400, optional)
It sits behind the green masthead at low opacity in luminosity blend, so only its light and shadow show.

> Black-and-white photo of an empty small hair salon in the morning: two barber chairs, a long mirror, a row of
> hanging plants, daylight from tall windows on the left, lots of plain wall space on the right, slightly
> high angle. Shared style.

## Where each one goes in `look.ts`
```ts
export const HERO_IMAGE = "/images/hero.jpg";
TEAM_LOOK["Ava Chen"].image = "/images/team/ava.jpg"   // and so on
```
Or send me the images and I'll place and wire them in.
