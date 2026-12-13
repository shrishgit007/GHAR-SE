# Project memory

## Product intent & audience

- Web app branded "GharSe" (reverted from a temporary "Dhiresh" rename). Consumer-facing with marketing/testimonials, admin console, support chat, referral codes, and India-based collection hub names — suggests an India-focused commerce/logistics-style product.
- Audience includes both end users and admins (separate admin screens exist).

## Brand personality & voice

- Friendly, marketing-oriented copy; warm consumer branding. About page includes a brand origin story.

## Visual design & UX direction

- Navbar wordmark uses an orange accent color on the second part of the brand name ("Se").
- Standard layout: top navbar with wordmark, footer, sign-in screens.
- Responsive/share metadata maintained: page titles, social share previews, installed-app (PWA-style) name follow brand.

## Decisions, constraints & rationale

- Brand rename/rename-back applied to all user-visible surfaces: page titles, share previews, installed-app name, navbar wordmark, footer, sign-in screens, admin console, support chat labels, hub names, referral code (currently GHARSE200), marketing/testimonial/about text, server-side labels, project metadata.
- Watch for the wordmark being split across elements (e.g. "Ghar" + "Se"), which defeats plain-text search when rebranding.
- Admin email addresses contain "dhiresh" as part of real personal emails (e.g. pednekardhiresh@gmail.com) — deliberately untouched to avoid breaking admin sign-in.
- Internal storage keys and config identifiers deliberately left unchanged to avoid breaking persistence/logic — branding and identifiers are decoupled.
- Stack: Vite + React; build requires installing dependencies, working around a known peer-dependency conflict.

## Open questions & assumptions

- Full product scope (exact domain, whether it's e-commerce/logistics/collection hub) not yet confirmed — hub and referral features suggest one of these.