# Project memory

## Product intent & audience

- Web app branded "Dhiresh" (renamed from "GharSe"). Appears consumer-facing with marketing/testimonials, admin console, support chat, referral codes, and India-based collection hub names — suggesting an India-focused commerce/logistics-style product.
- Audience includes both end users and admins (separate admin screens exist).

## Brand personality & voice

- Friendly, marketing-oriented copy; warm consumer branding.

## Visual design & UX direction

- Navbar wordmark uses an orange accent color on the brand name.
- Standard layout: top navbar with wordmark, footer, sign-in screens.
- Responsive/share metadata maintained: page titles, social share previews, installed-app (PWA-style) name follow brand.

## Decisions, constraints & rationale

- Brand rename applied to all user-visible surfaces: page titles, share previews, installed-app name, navbar wordmark, footer, sign-in screens, admin console, support chat labels, hub names, referral code, marketing/testimonial text, server-side labels, project metadata.
- Internal storage keys and config identifiers deliberately left unchanged to avoid breaking persistence/logic — branding and identifiers are decoupled.
- Sample email addresses in automated test fixtures still use old "GharSe" spelling; intentionally left as internal-only test data.
- Stack: Vite + React; edits verified with a successful build.

## Open questions & assumptions

- Assumed "Dhiresh" capitalization (vs lowercase "dhiresh") for display; confirm preference.
- Full product scope (exact domain, whether it's e-commerce/logistics/collection hub) not yet confirmed — hub and referral features suggest one of these.