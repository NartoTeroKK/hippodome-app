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
  (SPEC: iPhone 14). Light + dark both first-class, user-selectable in
  Impostazioni (`Sistema/Chiaro/Scuro`, persisted in localStorage, resolved
  pre-paint to `data-theme` — overrides the OS; see `src/ui/theme.ts`).
- Styling: CSS custom-property tokens, zero new dependencies, system fonts.
- One screen = one job. The next shift is the hero of Home — visible in
  seconds, one-handed, offline.
- Names: show the real name only (never `Name (Nick.hours)`) in every
  surface — header, selects, onboarding, colleagues, import rows.
- Brand logo (`LogoMark`): 30px mark in the app header, ~56px splash on
  first-run screens (RosterSetup/Onboarding), small mark over the privacy
  footer in Impostazioni, PWA icon = gold arch on brand navy. Never in the
  tab bar or hero card. Privacy footer ("Nessun dato lascia il telefono")
  appears **only** in Impostazioni.

## Screen map (presentation rules per screen)

| Screen | Entry condition | Presentation rules |
|---|---|---|
| `RosterSetup` | No roster in storage | Calm single card: password field (visible label), primary unlock button (≥44px), reassurance copy "la password non viene salvata", error inline under the form. No keyboard tricks needed. |
| `Onboarding` | Roster present, no selection | Large employee rows (full-width tap targets, real name only), clear "Chi sei?" heading. Rows must be obviously tappable. |
| `Home` | Selection exists | **Hero card = current/next shift** (big time range, day bold `--accent` + stato) + "Prossimo riposo" line only (no "Prossimi giorni" rows in hero — owner 2026-12-13); below, "Prossimi 7 giorni" = rolling today..+6 list (not Mon–Sun), today row gold tint + inset gold ring with "· Oggi" text, no dot. Empty state = explicit CTA "Importa turni", not a dead placeholder. |
| `Calendar` | From tab bar | Mobile calendar, segmented `Settimana/Mese` (no Quindicina). Week = 7-cell strip; Month = Monday-first 7-column grid; both show mini shift (`7–14`) or non-shift text per cell (teal for rest), today = gold border + slight gold tint with `aria-current="date"` (no gold dot — it shifted cell content; gold wins over selected styling when today is also selected), tapped day = `aria-pressed`. Detail card below: full times or rest chip + one colleague line each — `con X · fino alle HH:MM` (theirs ends during mine) / `con X · dalle HH:MM` (theirs starts during mine) for partial overlaps, `Cambio con Y · HH:MM` for adjacent (endpoint-touching, shared endpoint time), full `HH:MM–HH:MM` range when contained/covering/equal to mine; under the lines a decorative (`aria-hidden`) duration timeline: proportional blocks on the day's [min-start, max-end] window, own block in accent with own name, window clock labels at axis ends. Colleague set semantics unchanged (ASM-003/AC-014, domain `colleaguesFor`); annotation derived in `ui/views/colleagues.ts`. ‹ › paging (week/month) ≥44px with aria-labels. No history list in the day detail — owner 2026-12-13 moved it compressed to Settings (detail ends at the timeline); never blank a loaded day. |
| `Import` (idle/ocr/preview) | From Home nav | See import pattern below. Progress state must say the model runs on-device and not to close the page. |
| `Settings` + `ExportPanel` | From Home nav | Grouped cards: "Chi sei" select (full-width, ≥44px), "Settimane importate" compressed disclosure (summary = count + coverage range `N settimane importate · Lun … → …`, ≥44px; expands to the deduped newest-first range list, AC-013; "Nessun import." when empty), Backup card with warning notice when export is stale/never, last-export timestamp, export button disabled-state explained ("Nessun dato da esportare"). |

Navigation model: header (brand lockup left; selected employee real name right in a filled `--accent` profile pill — person icon + bold `--accent-fg` name, ≥44px, tap opens Impostazioni/"Chi sei") +
bottom tab bar on mobile (Turni / Calendario / Importa / Impostazioni) with
safe-area padding; same destinations remain reachable on larger screens.
Back actions are text buttons with clear labels ("Torna ai turni"), never
bare arrows without context — bare ‹ › arrows only inside Calendar paging.
Icon-only controls always get `aria-label`.

## Shift-cell visual semantics (SPEC FR-001…008, ASM-004)

- A cell is either a shift (`start–end`, end ≤ start = ends next day,
  overnight shown as-is e.g. `22–06`) or a non-shift word (open vocabulary:
  `Riposo`, `Ferie`, `Rol`, `Corso`, future codes). **Never coerce non-shift
  values into times, never blank them.**
- Visual hierarchy: own shift = strongest (hero/badge accent); colleagues
  = muted contextual line; rest/leave/non-shift = teal (`--accent-2`) chip
  or teal mini-label, always paired with its text, always readable.
- Icon/badge meaning must never rely on color alone: pair color with text.
- Italian copy everywhere; day/month formatting via existing formatters
  (`src/ui/views/format.ts`) — do not invent new date formats in views.

## OCR import (multi-image + compatibility pre-check, owner 2026-12-13)

- Pick up to 6 photos (`multiple`); each is Stage-A checked on selection
  (decodable, ≤30 MB, landscape, long side ≥640px; <1000px warns) and shown
  as a removable row with ✓/✗ + reason. Processing is sequential with
  `Elaborazione foto i di n` progress — never parallel OCR.
- Stage B (after tokens, before extraction, `src/ocr/compat.ts`): weekday
  headers, ≥2 roster rows (2–3 warns) and the date row must be present, else
  the photo is quarantined with a specific reason; others continue.
- Preview = one section per week (sorted), duplicate week keeps the **last**
  photo with a notice; one global confirm saves all weeks, any week's
  invalid own-row cell blocks it. Partial save failure reports per week and
  keeps already-saved weeks marked.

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
`--bg --surface --fg --muted --line --accent --accent-fg --accent-2
--accent-gold --warn --danger --radius-* --space-* --font-* --shadow-*`,
each with a dark variant activated by `:root[data-theme='dark']`.
Palette roles (owner, 2026-12-13): `--accent` = Hippodome brand navy (light)
darkened steel-blue tint (dark); `--accent-2` = teal for non-shift values;
`--accent-gold` = brand gold for fills/marks (logo, hero top border, today
gold border/tint in calendar + home list) only, never small text (fails AA
on light). All text pairs measured
≥4.5:1 in both schemes.
`frontend-design` supplies type-scale discipline, not a rebrand.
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
