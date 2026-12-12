---
name: frontend-suite
description: >
  Generic frontend suite router: composes installed upstream baseline skills
  (frontend-design, apple-design, vercel-react-best-practices, ui-ux-pro-max,
  design-taste-frontend for redesign/review only) plus offline-first overrides
  for PWA/Vite apps. Use proactively when designing, building, redesigning,
  reviewing or fixing any web UI, design system, responsive layout, or React
  components. Load this first, then only the baseline skill(s) it routes to.
---

# Frontend Suite (generic router layer)

**Purpose**: One entry point over proven upstream skills. This skill adds no
new design opinions of its own — it routes each frontend stage to the best
installed baseline, applies binding offline/PWA overrides where upstream
advice conflicts with the app, and defines the QA gates. App-specific rules
live in the separate app skill (e.g. `hippodome-frontend`); load both.

## Installed baselines (global, updatable)

All under `~/.agents/skills/` (installed via `npx skills add ... -g`):

| Skill | Installs | Load it for | Never use it for |
|---|---|---|---|
| `frontend-design` (anthropics) | 1.2M | Aesthetic direction, typography/type scale, token thinking, anti-generic-UI | Overriding a locked visual direction; maximalist defaults in a minimal app |
| `apple-design` (emilkowalski) | 376K | Motion feel, feedback latency, interruptible transitions, translucency/depth, reduced-motion, restraint | Pulling in a motion/spring library by default |
| `vercel-react-best-practices` | 984K | React component patterns, bundle/render performance (client rules) | Next.js/server rules in a Vite SPA (ignore `server-`/`async-` waterfall rules that don't apply) |
| `ui-ux-pro-max` | 508K | Palette/style/guideline lookups (`scripts/search.py`), priority QA checklist (a11y → touch → responsive → forms → navigation) | Bulk-generating aesthetics blind; hero/landing-page patterns for app screens |
| `design-taste-frontend` | 896K | **Redesign/review lane only**: audit existing screens, 3-width screenshots, pre-flight checklist, before/after | Driving build aesthetics; landing-page composition; running its gate hooks/scripts without separate approval (audit: Agent Trust Hub FAIL, Snyk WARN) |

Update path: `npx skills check` / `npx skills update` — never hand-edit
installed upstream skills; adapt via this router and the app skill instead.

## Routing by stage

1. **Layout/wireframe** → `frontend-design` (ground in subject matter, confirm
   direction with user) + breakpoints below. If the task is a *redesign or
   review of an existing UI*, first run the `design-taste-frontend` audit lane:
   inspect current screens, capture before-screenshots, list defects by impact.
2. **Theme/tokens** → `frontend-design` + `ui-ux-pro-max` palette queries.
   Tokens are CSS custom properties with semantic names (`--bg`, `--fg`,
   `--accent`, `--surface`, `--line`, `--danger`...), light + dark via
   `prefers-color-scheme`. No hardcoded colors in components.
3. **Primitives/components** → `vercel-react-best-practices` (client/bundle
   rules) + `apple-design` for interaction feel. Small focused components
   (<100 lines), explicit props, composition over prop drilling.
4. **Motion** → `apple-design` principles only: respond instantly, motion
   starts from current value and is interruptible/reversible, <400ms,
   transform/opacity only, `prefers-reduced-motion` honored. CSS transitions;
   libraries only with ExternalScout + approval.
5. **Screens** → app skill rules + `ui-ux-pro-max` rules for the screen type
   (forms, navigation ≤5 items, bottom nav on mobile, tables/cards).
6. **Audit/QA** → `ui-ux-pro-max` priority checklist (see
   `references/qa-checklist.md`) + `design-taste-frontend` pre-flight ideas
   for redesigns (contrast, wrapping, edges, motion justification).

## Binding offline overrides (win over every baseline)

These exist because upstream skills assume CDN/webfonts/libraries, which
break offline PWAs. Where a baseline conflicts with this list, this list wins:

- **No runtime network**: no CDN scripts/styles, no Google Fonts, no remote
  images. System font stack (`-apple-system, system-ui, sans-serif`).
- **Zero new dependencies by default.** Any addition (Tailwind, motion lib,
  icon set...) requires ExternalScout docs + explicit approval first.
  Build-time-only tooling is the documented alternative for larger apps.
- **Tokens, not utilities, by default**: CSS custom properties + small
  component classes. (Tailwind conventions — breakpoints, spacing scale —
  may be borrowed as conventions without adopting Tailwind.)
- **Scripts are tools, not vibes**: upstream helper scripts (`search.py`,
  inspectors, gates) run only when the stage needs them and only with
  approval if they execute code beyond read-only queries.

## Responsive & accessibility floor (all baselines agree)

- Mobile-first; test at 375 / 768 / 1024 / 1440.
- Touch targets ≥44×44px; ≥8px spacing between targets.
- Body text ≥16px (dense table cells are the documented exception, ≥12px
  with sticky row headers); line-height 1.5.
- WCAG AA contrast (4.5:1 text); semantic HTML; visible `:focus-visible`;
  aria-labels on icon-only buttons; errors near the field they describe.
- No horizontal page scroll (contained scroll regions for wide tables only).
- Light + dark both first-class; `prefers-reduced-motion` honored.

## Workflow (with the FrontendSpecialist agent)

ContextScout → direction approval → tokens approval → primitives →
screens (validate `build`+`test` after each batch) → QA audit → report.
Stop and report on any failure — never auto-fix without approval.

## References

- `references/qa-checklist.md` — consolidated pre-delivery checklist.
- Local standards that shaped this router (adapt, don't copy blindly):
  `context/ui/web/ui-styling-standards.md`, `context/ui/web/design-systems.md`,
  `context/ui/web/react-patterns.md`, `context/core/standards/code-quality.md`.
