# Project memory

## Product intent & audience

- Web app currently branded "Dhiresh" (assistant's latest change reverts footer from "GharSe"; earlier history: temporary rename to "Dhiresh", reverted to "GharSe", now footer back to "Dhiresh" — brand identity is unstable, watch for mixed branding across surfaces). Consumer-facing with marketing/testimonials, admin console, support chat, referral codes, and India-based collection hub names — suggests an India-focused commerce/logistics-style product.
- Pages include home (pathways, categories, testimonials) and shop (product grids).
- Audience includes both end users and admins (separate admin screens exist).

## Brand personality & voice

- Friendly, marketing-oriented copy; warm consumer branding. About page includes a brand origin story.

## Visual design & UX direction

- Motion direction: clean, subtle scroll-reveal animations — sections and card grids fade + rise ~20px with ease-out, staggered lightly on grids (pathways, categories, testimonials, products). Explicitly avoid flashy/bouncy effects per user ("cool but not too funky").
- Accessibility: animations respect `prefers-reduced-motion` (content shown instantly).
- Navbar wordmark uses an orange accent color on the second part of the brand name ("Se" pattern).
- Standard layout: top navbar with wordmark, footer, sign-in screens.
- Responsive/share metadata maintained: page titles, social share previews, installed-app (PWA-style) name follow brand.

## Decisions, constraints & rationale

- Scroll-reveal system implemented via CSS/IntersectionObserver-style reveals on home and shop pages; build verified.
- Brand state conflict: latest change set footer to "Dhiresh" while other surfaces reportedly use "GharSe" (titles, share previews, admin console, support chat, hub names, referral code GHARSE200, marketing text). Next branding work should reconcile all surfaces.
- Watch for the wordmark being split across elements (e.g. "Ghar" + "Se"), which defeats plain-text search when rebranding.
- Admin email addresses contain "dhiresh" as part of real personal emails — deliberately untouched to avoid breaking admin sign-in.
- Internal storage keys and config identifiers deliberately left unchanged to avoid breaking persistence/logic — branding and identifiers are decoupled.
- Stack: Vite + React; build requires installing dependencies, working around a known peer-dependency conflict.

## Open questions & assumptions

- Full product scope (exact domain, whether it's e-commerce/logistics/collection hub) not yet confirmed.
- Which brand name is final — "GharSe" or "Dhiresh" — is unresolved given the conflicting footer change.