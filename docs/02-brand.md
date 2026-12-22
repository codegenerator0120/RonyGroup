# Rony Group: Brand Guide (v1, decided by the CEO)

> **Replaced** on 2026-12-22 by [12-portfolio-redesign.md](12-portfolio-redesign.md). Kept for history: the dark gradient look below read as AI-made.

## Idea
**"Converge":** separate pieces come together into one whole, the way people come together into one team.

## Logo
Three overlapping circles, one per division, that blend into a bright shared center.
The overlap stands for teamwork: the brightest part is where everyone meets.
Wordmark: **RONY GROUP** in Space Grotesk, wide letter-spacing, with "GROUP" in muted gray.
(Code: `site/src/components/ui.tsx` → `LogoMark`, `Logo`)

## Colors
| Role | Name | Hex |
|------|------|-----|
| Background | Night | `#07080D` |
| Surface | Deep | `#0D0F17` |
| Text | Ink | `#EEF0F6` |
| Secondary text | Muted | `#8D93A8` |
| **Rony Studio** | Electric Blue | `#4F7CFF` |
| **Rony AI Labs** | Violet | `#A855F7` |
| **Rony Originals** | Coral | `#FF7A59` |
| Brand gradient | Converge | Blue → Violet → Coral (left to right) |

Rule: the full gradient is used **only** for the team, meaning "together" words, the logo and key moments.
A single division color is used only for that division's content.

## Typography
- **Headings:** Space Grotesk (600)
- **Body:** Inter (400/500)

## Motion rules
- One easing curve: `cubic-bezier(0.22, 1, 0.36, 1)`
- Three speeds: 0.2s (hover) · 0.5s (reveal) · 0.9s (story moments)
- Stagger 0.1s (teammates arriving one after another)
- Movement goes **toward the center / toward each other**
- "Reduce motion" is respected
(Code: `site/src/lib/motion.ts`)

## Voice
Short, confident, warm. Always "we", never "I". Say *together* often, but mean it.
