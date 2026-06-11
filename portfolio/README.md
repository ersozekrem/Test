# Ava Mercer — Portfolio Landing Page

An award-style one-page portfolio for a UI/UX designer. Dark editorial design,
oversized display typography, a mouse-reactive WebGL aurora hero, smooth-scroll
choreography and a pinned horizontal work showcase.

![Preview](assets/og.jpg)

## Run it

The page is fully static and self-contained (all libraries and fonts are
vendored — no CDN, no build step), but it must be served over HTTP because the
Three.js scene loads as an ES module:

```bash
cd portfolio
python3 -m http.server 8123
# or: npx serve .
```

Then open http://localhost:8123.

## Stack

| Piece | Use |
| --- | --- |
| [GSAP 3.15](https://gsap.com) + ScrollTrigger + SplitText | Preloader, text reveals, scrub effects, pinned horizontal work section |
| [Three.js](https://threejs.org) | Hero: simplex-noise aurora shader + drifting particle field, mouse-reactive |
| [Lenis](https://lenis.darkroom.engineering) | Smooth scrolling, synced to ScrollTrigger |
| Syne + Space Grotesk | Display / body type (self-hosted, OFL) |

## Features

- **Preloader** — counter + name reveal, curtain wipe into the hero intro.
- **WebGL hero** — fbm aurora field that bends toward the cursor, with drifting
  particles; DPR-capped, pauses off-screen and on hidden tabs, CSS gradient
  fallback when WebGL is unavailable.
- **Scroll choreography** — masked line reveals, word-by-word statement scrub,
  count-up stats, marquee, shy header, hero parallax-out.
- **Work showcase** — pinned horizontal scroll with progress bar on desktop,
  vertical stack on touch/small screens.
- **Details** — custom cursor with labels, magnetic buttons, lime hover-fill
  service rows, rotating availability badge, grain overlay, Berlin clock.
- **Responsive & accessible** — fluid `clamp()` type scale, full-screen mobile
  menu, skip link, focus styles, semantic landmarks, and a complete
  `prefers-reduced-motion` path (no smooth scroll, no pinning, static scene).

## Structure

```
portfolio/
├── index.html
├── css/style.css        # design system + responsive + reduced-motion rules
├── js/main.js           # GSAP/Lenis interactions & scroll choreography
├── js/scene.js          # Three.js hero (ES module)
├── vendor/              # gsap, ScrollTrigger, SplitText, lenis, three
└── assets/fonts/        # Syne 700/800, Space Grotesk 400/500 (woff2)
```

## Customising

- Replace name, copy and project cards in `index.html`.
- Palette and type live in the `:root` tokens at the top of `css/style.css`.
- Social links are placeholders (`href="#"`) — point them at real profiles.
- `og:image` is relative for the demo; set an absolute URL when deploying.
