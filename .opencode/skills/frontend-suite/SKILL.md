---
name: frontend-suite
description: >
  Generic frontend suite router: composes installed upstream baseline skills
  (frontend-design, apple-design, vercel-react-best-practices, ui-ux-pro-max)
  plus offline-first overrides for PWA/Vite apps. Use proactively when designing, building, redesigning,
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
Update path: `npx skills check` / `npx skills update` — never hand-edit
installed upstream skills; adapt via this router and the app skill instead.

**Cadence (F11, 2026-12-13): on-demand** — run `npx skills check` (and update
if available) at the start of any new frontend task; record the outcome here
or in the session context. No calendar cadence.

**Suite decisions (2026-12-13):**
- F9: `design-taste-frontend` **uninstalled** (failed trust audit, executable
  gate hooks, over-broad trigger, landing-page scope). Its useful review
  method — audit existing screens, 3-width screenshots, before/after,
  pre-flight checklist — was distilled into this router,
  `references/qa-checklist.md`, and `dev/visual-review.html`. Reinstall only
  via `npx skills add https://github.com/leonxlnx/taste-skill --skill design-taste-frontend -g`
  with explicit owner approval.
- F10: global promotion of this router **deferred** until a second project
  needs frontend work; until then this repo's `.opencode/skills/frontend-suite`
  is the single source of truth.

## Routing by stage

1. **Layout/wireframe** → `frontend-design` (ground in subject matter, confirm
   direction with user) + breakpoints below. If the task is a *redesign or
   review of an existing UI*, first run the internal review lane (see QA
   checklist + `dev/visual-review.html`): inspect current screens, capture
   before-screenshots, list defects by impact.
2. **Theme/tokens** → `frontend-design` + `ui-ux-pro-max` palette queries.
   Tokens are CSS custom properties with semantic names (`--bg`, `--fg`,
   `--accent`, `--surface`, `--line`, `--danger`...), light + dark resolved
   to a `data-theme` attribute (user preference may override the OS; resolve
   pre-paint to avoid flash). No hardcoded colors in components.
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
   `references/qa-checklist.md`) + internal redesign pre-flight (contrast,
   wrapping, edges, motion justification; harness screenshots at 3 widths).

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
