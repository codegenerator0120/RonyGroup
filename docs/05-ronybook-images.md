# RonyBook: image prompts for GPT

RonyBook already looks finished without photos: every service and team member has generated artwork.
Real photos make the demo salon feel like a place. Generate these, save them at the paths shown, then
set each path in `projects/ronybook/src/lib/look.ts` (for example `image: "/images/services/haircut.jpg"`).
The page switches from artwork to photo automatically and tones the photo to match the design.

**Shared style (add to every prompt):** warm, low-key editorial photography, deep near-black shadows,
champagne-gold highlights, soft late-afternoon window light, shallow depth of field, subtle film grain,
calm and premium, no text, no logos, no watermarks.

## Hero — `public/images/hero.jpg` (2400×1400, landscape)
> Interior of a small luxury hair salon at golden hour, seen from a low angle. One empty leather barber
> chair in warm walnut and brass, facing a round mirror. Long beams of late sun across a dark plaster wall.
> Most of the frame in deep shadow on the left, light pooling on the right. Shared style.

## Services — `public/images/services/` (1200×800, landscape)
| File | Prompt |
|---|---|
| `haircut.jpg` | Close-up of a stylist's hands with scissors and a comb, cutting dark hair, warm side light, gold rim light on the strands, dark background. Shared style. |
| `color.jpg` | Close-up of glossy, freshly colored copper-rose hair in soft waves, catching warm light, dark background. Shared style. |
| `beard.jpg` | Barber's straight razor and a hot towel on a dark walnut tray, steam in a beam of warm light. Shared style. |
| `facial.jpg` | Calm skin-care scene: hands applying a pale green clay mask, eucalyptus sprig and a small amber glass bottle beside, soft sage and cream tones in a dark room. Shared style. |
| `consultation.jpg` | Two cups of tea and a small open notebook with fabric swatches and color cards on a dark wooden table, warm window light. Shared style. |

## Team — `public/images/team/` (1000×1000, square, head and shoulders)
These are fictional people for the demo. Keep them natural, not glamour shots.

| File | Prompt |
|---|---|
| `ava.jpg` | Portrait of a woman in her mid-30s, East Asian, sleek dark bob, black linen apron over a cream shirt, quiet confident smile, standing in a dark salon, warm side light. Shared style. |
| `noah.jpg` | Portrait of a man around 30, Korean-American, short textured hair and a neat beard, black t-shirt, barber's comb in shirt pocket, relaxed expression, dark background, warm rim light. Shared style. |
| `mia.jpg` | Portrait of a woman in her late 20s, Latina, dark curly hair tied back, soft sage-green tunic, gentle smile, dark calm treatment room behind her, warm soft light. Shared style. |

## Where each one goes in `look.ts`
```ts
export const HERO_IMAGE = "/images/hero.jpg";
SERVICE_LOOK["Haircut & style"].image = "/images/services/haircut.jpg"   // and so on
TEAM_LOOK["Ava Chen"].image = "/images/team/ava.jpg"                     // and so on
```
Or send me the images and I'll place and wire them in.
