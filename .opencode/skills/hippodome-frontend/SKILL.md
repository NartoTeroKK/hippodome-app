---
name: hippodome-frontend
description: >
  Hippodome-specific frontend layer (built on the generic frontend-suite
  router): screen map and presentation rules for the Vite+React+TS offline
  PWA work-shifts app, shift-cell visual semantics, phone-first OCR import
  preview pattern, iOS-like minimal visual direction, Italian copy rules,
  and SPEC-001 constraints. Use for any Hippodome UI work, together with
  the frontend-suite skill.
---

# Hippodome Frontend (app-specific layer)

**Purpose**: Everything about *this* app's UI that the generic baselines
cannot know. Load together with `frontend-suite`. Governing spec: `SPEC.md`
(SPEC-001, approved) — where this skill and SPEC disagree, SPEC wins.
Repo rules: `AGENTS.md`.

## Locked direction (owner, 2026-12-12)

- Native iOS-like, minimal, mobile-first. Reference device: iPhone
  (SPEC: iPhone 14). Light + dark both first-class (`prefers-color-scheme`).
- Styling: CSS custom-property tokens, zero new dependencies, system fonts.
- One screen = one job. The next shift is the hero of Home — visible in
  seconds, one-handed, offline.

## Screen map (presentation rules per screen)

| Screen | Entry condition | Presentation rules |
|---|---|---|
| `RosterSetup` | No roster in storage | Calm single card: password field (visible label), primary unlock button (≥44px), reassurance copy "la password non viene salvata", error inline under the form. No keyboard tricks needed. |
| `Onboarding` | Roster present, no selection | Large employee rows (full-width tap targets, name + nickname.suffix), clear "Chi sei?" heading, footer privacy line. Rows must be obviously tappable. |
| `Home` | Selection exists | **Hero card = current/next shift** (big time range, day + stato). Rest days (Riposo/Ferie/...) listed compactly below. Empty state = explicit CTA "Importa turni", not a dead placeholder. Primary action row: Importa (primary) / Settimana / Impostazioni. |
| `Week` | From Home nav | Day cards/list: weekday+date, own shift emphasized, colleagues ("con ...") as muted secondary line, non-shift values as text badges — never blank. Week ⇄ fortnight segmented control. Prev/next week buttons ≥44px with aria-labels. History = compact list at bottom. |
| `Import` (idle/ocr/preview) | From Home nav | See import pattern below. Progress state must say the model runs on-device and not to close the page. |
| `Settings` + `ExportPanel` | From Home nav | Grouped cards: "Chi sei" select (full-width, ≥44px), Backup card with warning notice when export is stale/never, last-export timestamp, export button disabled-state explained ("Nessun dato da esportare"). |

Navigation model: header (app name + selected employee) + bottom tab bar
on mobile (Turni / Settimana / Importa / Impostazioni) with safe-area
padding; same destinations remain reachable on larger screens. Back actions
are text buttons with clear labels ("Torna ai turni"), never bare arrows
without context — bare ‹ › arrows are allowed only inside Week paging.
Icon-only controls always get `aria-label`.

## Shift-cell visual semantics (SPEC FR-001…008, ASM-004)

- A cell is either a shift (`start–end`, end ≤ start = ends next day,
  overnight shown as-is e.g. `22–06`) or a non-shift word (open vocabulary:
  `Riposo`, `Ferie`, `Rol`, `Corso`, future codes). **Never coerce non-shift
  values into times, never blank them.**
- Visual hierarchy: own shift = strongest (hero/badge accent); colleagues
  = muted contextual line; rest/leave/non-shift = neutral text, always readable.
- Icon/badge meaning must never rely on color alone: pair color with text.
- Italian copy everywhere; day/month formatting via existing formatters
  (`src/ui/views/format.ts`) — do not invent new date formats in views.

## OCR import preview (the hard screen)

- The preview is an 8 employees × 7 days editable grid that must survive a
  375px phone: horizontal scroll **inside the grid container only**, sticky
  employee column (left) and sticky day header (top), own row highlighted
  (accent left border + bold name), invalid cells (`non letto`/empty) get
  warning styling + helper text, and the blocking-error count is stated
  next to the confirm button ("Completa i turni di X — N celle").
- Cell inputs: ≥44px tall on touch where feasible without breaking the
  grid density, `inputmode`/labels preserved (`aria-label` per cell),
  placeholder "non letto" only for unread cells.
- Overlap notice = warning banner listing replaced ranges; confirm/cancel
  in a row that stays reachable (not scrolled away on mobile).
- OCR timings line stays muted/secondary — diagnostic, not primary content.

## PWA / platform constraints (non-negotiable)

- Offline-first: zero runtime network; relative assets (`base: './'`);
  service-worker cached. No CDN, webfonts, analytics, or remote icons.
- `index.html`: keep `viewport-fit=cover`, theme colors, manifest links.
  Fixed bars (tab bar) use `env(safe-area-inset-bottom/top)`.
- Payload budget is enforced by `npm run build` — a failing budget is a
  failed batch, report it, don't work around it.
- Employee names ship encrypted (`public/roster.enc.json`); UI must never
  invent surnames/values or render roster data before unlock.

## Tokens (Hippodome instantiation of the generic method)

Semantic CSS custom properties in `src/ui/tokens.css` (single source; no
raw hex/spacing literals in components):
`--bg --surface --fg --muted --line --accent --accent-fg --warn --danger
--radius-* --space-* --font-* --shadow-*`, each with a dark variant.
Accent keeps the existing familiar blue family (existing `--accent`
`#1f6feb` light / `#5b9dff` dark) re-expressed as tokens — continuity over
novelty; `frontend-design` supplies type-scale discipline, not a rebrand.
Primitives live in `src/ui/components/` (Button, Card, Field, Banner,
Skeleton, SegmentedControl, TabBar...) and screens compose them; prefer
extending a primitive over adding screen-local one-off styles.

## Do-not-touch (presentation-only contract)

`src/domain/**`, `src/ocr/**`, `src/storage/**`, `src/roster/**` (crypto),
`scripts/**`, `sw/**`, and all existing handlers/state/tests' behavior.
Screen components keep their props and callbacks; restyle markup/classes
and add presentational wrappers only. Any behavior change = separate task
with its own approval.

## Validation

After every batch: `npm run build` (tsc + vite + SW + payload) and
`npm test`. Visual pass at 375/768/1024 (+1440) in light and dark using
`frontend-suite/references/qa-checklist.md`. Redesign audits follow the
router's internal review lane (before/after screenshots via
`dev/visual-review.html`, defect list by impact) per the router skill.
