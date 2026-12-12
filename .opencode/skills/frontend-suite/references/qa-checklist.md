# Frontend QA checklist (pre-delivery)

Consolidated from `ui-ux-pro-max` priorities, `design-taste-frontend`
pre-flight ideas (redesign/review lane), and local context standards.
Every box must pass or be explicitly waived by the owner.

## Responsive
- [ ] 375px: single column, no horizontal page scroll, bottom nav reachable
- [ ] 768px: wider shell / adapted nav; content not stretched edge-to-edge
- [ ] 1024px+: constrained content width; grids use available space
- [ ] 1440px: no broken/overstretched layout
- [ ] Wide tables scroll inside their container only (sticky first column)

## Accessibility & touch
- [ ] All interactive targets ≥44×44px, ≥8px apart
- [ ] Contrast ≥4.5:1 for text in light AND dark (check muted text too)
- [ ] Visible focus on every interactive element (`:focus-visible`)
- [ ] Icon-only buttons have `aria-label`; navs have `aria-label`
- [ ] Semantic HTML (`header/nav/main/section/footer`), no div soup for structure
- [ ] `prefers-reduced-motion` honored; animations <400ms, transform/opacity

## Visual system
- [ ] Colors/spacing/radius/shadows come from tokens (no raw hex in components)
- [ ] One type scale; body ≥16px (dense cells ≥12px documented exception)
- [ ] Light + dark verified; accents don't rely on color alone for meaning
- [ ] No generic-AI tells (gradient blobs, eyebrow labels, 3-equal-cards)

## Forms & states
- [ ] Visible labels (never placeholder-only); error near its field
- [ ] Busy/disabled states visible; loading feedback (skeleton/spinner/text)
- [ ] Empty states explain next action (e.g. "importa un nuovo foglio")

## Offline / PWA (suite override)
- [ ] Zero runtime network requests introduced (no CDN/webfonts/remote assets)
- [ ] System font stack; safe-area insets on fixed bars (`env(safe-area-inset-*)`)
- [ ] Build passes incl. payload budget; bundle size not grown by deps without approval

## Redesign lane (internal method; pre-flight originally adapted from design-taste-frontend, uninstalled F9 2026-12-13)
- [ ] Before-screenshots captured for each redesigned screen
- [ ] After-screenshots at 375 / 768 / 1024 compared against before
- [ ] Behavior preserved: same actions, same data, same copy intent
- [ ] Defects fixed listed by visual impact (type → color → states → layout)
