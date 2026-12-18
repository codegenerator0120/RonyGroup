# Rony Group image handoff

All 13 required assets from `03-gpt-prompts.md` are included. Generated with GPT's built-in image generation, then resized and verified as PNGs at the exact requested dimensions. The optional logo exploration was omitted to preserve the existing three-circle mark.

## Installation for Claude

Extract this archive into the repository root (the folder containing `site/`). The assets are already named and organized exactly as requested. Do not overwrite unrelated files.

1. In `site/src/data/site.ts`, set each team member's `image` field to `/images/team/<id>.png` and each project's image field to `/images/projects/<id>.png`, matching the existing schema.
2. Add `/og.png` to the site's Open Graph and Twitter/X metadata using the existing framework's conventions. Keep the existing logo. If text is wanted in the social graphic later, the left third has deliberately been left empty.
3. Preserve circular crop for avatars and 16:10 cover frames, with consistent responsive sizing and no stretching. Add meaningful alt text, lazy-load below-the-fold images, and use responsive image optimization where supported. PNG masters are included; optional generated WebP/AVIF derivatives can improve performance.
4. Treat the avatars as illustrative placeholders, not verified photos of real team members, and the product illustrations as conceptual mockups, not screenshots. Replace them with real team portraits/product captures when appropriate.
5. Run the site's build and check desktop and mobile views, image URLs, and social metadata before publishing.

## Asset manifest

| File | Dimensions |
| --- | --- |
| `site/public/images/team/alex.png` | 1024 × 1024 |
| `site/public/images/team/mina.png` | 1024 × 1024 |
| `site/public/images/team/daniel.png` | 1024 × 1024 |
| `site/public/images/team/sara.png` | 1024 × 1024 |
| `site/public/images/team/leo.png` | 1024 × 1024 |
| `site/public/images/team/yuna.png` | 1024 × 1024 |
| `site/public/images/projects/ronybook.png` | 1600 × 1000 |
| `site/public/images/projects/ronybot.png` | 1600 × 1000 |
| `site/public/images/projects/pixelpact.png` | 1600 × 1000 |
| `site/public/images/projects/ronyboard.png` | 1600 × 1000 |
| `site/public/images/projects/documind.png` | 1600 × 1000 |
| `site/public/images/projects/huddle.png` | 1600 × 1000 |
| `site/public/og.png` | 1200 × 630 |

## Final generation prompts

### alex

Dark, premium tech aesthetic for Rony Group. Background near-black navy (#07080D). Accent colors only electric blue #4F7CFF, violet #A855F7, coral #FF7A59 as soft glowing light. Clean minimalist modern aesthetic, generous negative space, subtle film grain, soft volumetric glow. No text, letters, logos, or watermarks. Use case: stylized-concept. Website team profile avatar. Create a single stylized premium 3D animated-movie-like portrait of a friendly young software developer, shoulders up, facing slightly toward camera. Smooth matte clay-like materials, dark navy studio background, soft electric blue #4F7CFF rim light from one side. Short dark hair, casual dark hoodie, calm leader energy. Confident, warm, approachable expression with believable human proportions and a refined clean sculpt. Exact consistent centered head-and-shoulders composition, straight eye-level camera, enough breathing space for a circular crop, square 1024×1024.

### mina

Dark, premium tech aesthetic for Rony Group. Background near-black navy (#07080D). Accent colors only electric blue #4F7CFF, violet #A855F7, coral #FF7A59 as soft glowing light. Clean minimalist modern aesthetic, generous negative space, subtle film grain, soft volumetric glow. No text, letters, logos, or watermarks. Use case: stylized-concept. Website team profile avatar. Create a single stylized premium 3D animated-movie-like portrait of a friendly young software developer, shoulders up, facing slightly toward camera. Smooth matte clay-like materials, dark navy studio background, soft electric blue #4F7CFF rim light from one side. Shoulder-length black hair, round glasses, denim jacket. Confident, warm, approachable expression with believable human proportions and a refined clean sculpt. Exact consistent centered head-and-shoulders composition, straight eye-level camera, enough breathing space for a circular crop, square 1024×1024.

### daniel

Dark, premium tech aesthetic for Rony Group. Background near-black navy (#07080D). Accent colors only electric blue #4F7CFF, violet #A855F7, coral #FF7A59 as soft glowing light. Clean minimalist modern aesthetic, generous negative space, subtle film grain, soft volumetric glow. No text, letters, logos, or watermarks. Use case: stylized-concept. Website team profile avatar. Create a single stylized premium 3D animated-movie-like portrait of a friendly young software developer, shoulders up, facing slightly toward camera. Smooth matte clay-like materials, dark navy studio background, soft violet #A855F7 rim light from one side. Short curly hair, beard, dark crewneck, thoughtful smile. Confident, warm, approachable expression with believable human proportions and a refined clean sculpt. Exact consistent centered head-and-shoulders composition, straight eye-level camera, enough breathing space for a circular crop, square 1024×1024.

### sara

Dark, premium tech aesthetic for Rony Group. Background near-black navy (#07080D). Accent colors only electric blue #4F7CFF, violet #A855F7, coral #FF7A59 as soft glowing light. Clean minimalist modern aesthetic, generous negative space, subtle film grain, soft volumetric glow. No text, letters, logos, or watermarks. Use case: stylized-concept. Website team profile avatar. Create a single stylized premium 3D animated-movie-like portrait of a friendly young software developer, shoulders up, facing slightly toward camera. Smooth matte clay-like materials, dark navy studio background, soft violet #A855F7 rim light from one side. Blonde hair in a bun, light sweater, focused look. Confident, warm, approachable expression with believable human proportions and a refined clean sculpt. Exact consistent centered head-and-shoulders composition, straight eye-level camera, enough breathing space for a circular crop, square 1024×1024.

### leo

Dark, premium tech aesthetic for Rony Group. Background near-black navy (#07080D). Accent colors only electric blue #4F7CFF, violet #A855F7, coral #FF7A59 as soft glowing light. Clean minimalist modern aesthetic, generous negative space, subtle film grain, soft volumetric glow. No text, letters, logos, or watermarks. Use case: stylized-concept. Website team profile avatar. Create a single stylized premium 3D animated-movie-like portrait of a friendly young software developer, shoulders up, facing slightly toward camera. Smooth matte clay-like materials, dark navy studio background, soft coral #FF7A59 rim light from one side. Messy hair, headphones around neck, graphic T-shirt without readable text, playful grin. Confident, warm, approachable expression with believable human proportions and a refined clean sculpt. Exact consistent centered head-and-shoulders composition, straight eye-level camera, enough breathing space for a circular crop, square 1024×1024.

### yuna

Dark, premium tech aesthetic for Rony Group. Background near-black navy (#07080D). Accent colors only electric blue #4F7CFF, violet #A855F7, coral #FF7A59 as soft glowing light. Clean minimalist modern aesthetic, generous negative space, subtle film grain, soft volumetric glow. No text, letters, logos, or watermarks. Use case: stylized-concept. Website team profile avatar. Create a single stylized premium 3D animated-movie-like portrait of a friendly young software developer, shoulders up, facing slightly toward camera. Smooth matte clay-like materials, dark navy studio background, soft coral #FF7A59 rim light from one side. Long brown hair, beret, minimal black turtleneck, creative vibe. Confident, warm, approachable expression with believable human proportions and a refined clean sculpt. Exact consistent centered head-and-shoulders composition, straight eye-level camera, enough breathing space for a circular crop, square 1024×1024.

### ronybook

Rony Group's dark premium technology brand, near-black navy #07080D background, restrained electric blue #4F7CFF, violet #A855F7, coral #FF7A59 accent glows only. Clean, minimal, modern, plenty of dark negative space, very subtle film grain, soft volumetric glow. No words, letters, watermarks or logos. Use case: product-mockup. Asset: website project portfolio cover. A premium original floating, slightly tilted 3D product mockup of a modern slim laptop showing a sophisticated appointment-booking calendar web app, with a recognizable calendar grid, selected appointment time slots, and compact booking confirmation pane. Crisp high-end industrial rendering, clean abstract interface using geometric shapes instead of readable text, convincing screen reflections, very soft electric blue #4F7CFF light from below and controlled depth of field. Center the whole subject with generous margins, keep all important edges within the frame; visual hierarchy, strong silhouette and editorial polish at thumbnail sizes. Landscape 16:10 (1600×1000). Not a screenshot of any existing proprietary interface.

### ronybot

Rony Group's dark premium technology brand, near-black navy #07080D background, restrained electric blue #4F7CFF, violet #A855F7, coral #FF7A59 accent glows only. Clean, minimal, modern, plenty of dark negative space, very subtle film grain, soft volumetric glow. No words, letters, watermarks or logos. Use case: product-mockup. Asset: website project portfolio cover. A premium original floating, slightly tilted 3D product mockup of a modern smartphone showing an AI chat assistant conversation with distinct chat bubbles and an elegant calendar confirmation card. Crisp high-end industrial rendering, clean abstract interface using geometric shapes instead of readable text, convincing screen reflections, very soft violet #A855F7 light from below and controlled depth of field. Center the whole subject with generous margins, keep all important edges within the frame; visual hierarchy, strong silhouette and editorial polish at thumbnail sizes. Landscape 16:10 (1600×1000). Not a screenshot of any existing proprietary interface.

### pixelpact

Rony Group's dark premium technology brand, near-black navy #07080D background, restrained electric blue #4F7CFF, violet #A855F7, coral #FF7A59 accent glows only. Clean, minimal, modern, plenty of dark negative space, very subtle film grain, soft volumetric glow. No words, letters, watermarks or logos. Use case: stylized-concept. Website project portfolio cover. A floating, slightly tilted, stylized pixel-art cooperative puzzle game level as a beautifully crafted 3D diorama, split into two distinct colored halves, two small original charming pixel-art characters cooperating across platforms, a shared puzzle mechanism. Art direction is original, premium indie game, coral #FF7A59 glow from below, dark navy surroundings, gentle reflections and shallow depth of field. No text or graphic panels; centered complete diorama with generous outer margins. Landscape 16:10 (1600×1000).

### ronyboard

Rony Group's dark premium technology brand, near-black navy #07080D background, restrained electric blue #4F7CFF, violet #A855F7, coral #FF7A59 accent glows only. Clean, minimal, modern, plenty of dark negative space, very subtle film grain, soft volumetric glow. No words, letters, watermarks or logos. Use case: product-mockup. Asset: website project portfolio cover. A premium original floating, slightly tilted 3D product mockup of a refined desktop monitor displaying a dark modern sales analytics dashboard with clean bar charts, a rising line graph, compact metric cards and carefully arranged abstract report shapes. Crisp high-end industrial rendering, clean abstract interface using geometric shapes instead of readable text, convincing screen reflections, very soft electric blue #4F7CFF light from below and controlled depth of field. Center the whole subject with generous margins, keep all important edges within the frame; visual hierarchy, strong silhouette and editorial polish at thumbnail sizes. Landscape 16:10 (1600×1000). Not a screenshot of any existing proprietary interface.

### documind

Rony Group's dark premium technology brand, near-black navy #07080D background, restrained electric blue #4F7CFF, violet #A855F7, coral #FF7A59 accent glows only. Clean, minimal, modern, plenty of dark negative space, very subtle film grain, soft volumetric glow. No words, letters, watermarks or logos. Use case: product-mockup. Asset: a landscape project cover. A floating, slightly tilted 3D visual of a digital document being transformed into a series of elegant glowing summary cards and checklists. Stylized abstract document marks instead of readable letters, four or fewer beautifully spaced translucent panels, subtle violet #A855F7 glow from below, premium studio lighting and gentle reflections, shallow depth of field, a clear visual flow from original document to extracted summaries. Center the whole composition with safe crop margins, landscape 16:10 (1600×1000).

### huddle

Rony Group's dark premium technology brand, near-black navy #07080D background, restrained electric blue #4F7CFF, violet #A855F7, coral #FF7A59 accent glows only. Clean, minimal, modern, plenty of dark negative space, very subtle film grain, soft volumetric glow. No words, letters, watermarks or logos. Use case: product-mockup. Asset: website project portfolio cover. A premium original floating, slightly tilted 3D product mockup of two modern smartphones floating side by side showing two complementary views of a friendly mobile team check-in app, with small avatar bubbles, short abstract status cards, and clean visual progress indicators. Crisp high-end industrial rendering, clean abstract interface using geometric shapes instead of readable text, convincing screen reflections, very soft coral #FF7A59 light from below and controlled depth of field. Center the whole subject with generous margins, keep all important edges within the frame; visual hierarchy, strong silhouette and editorial polish at thumbnail sizes. Landscape 16:10 (1600×1000). Not a screenshot of any existing proprietary interface.

### og

Rony Group's dark premium technology brand, near-black navy #07080D background, restrained electric blue #4F7CFF, violet #A855F7, coral #FF7A59 accent glows only. Clean, minimal, modern, plenty of dark negative space, very subtle film grain, soft volumetric glow. No words, letters, watermarks or logos. Use case: ads-marketing. Asset: social sharing image for Rony Group, wide 1200×630 (1.91:1). Cinematic premium abstract brand visual: precisely three translucent glowing glass spheres in electric blue #4F7CFF, violet #A855F7 and coral #FF7A59 converge from three directions and overlap near the center-right, their shared overlap emits bright white light, suggesting three software teams uniting. Delicate soft light trails lead toward the spheres. Keep the LEFT THIRD intentionally empty and dark so a website title can be added later, avoid other objects, maintain clean silhouettes and tasteful luminous glass. No text, no letters, no watermark, no logos.
