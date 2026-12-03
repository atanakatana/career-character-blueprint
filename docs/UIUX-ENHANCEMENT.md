# UI/UX Enhancement — LifeQuest (Reluma Mk42) integration

Status: **UI-01 and UI-02 done, UI-03 → UI-06 not started.** Frontend only. No API, schema, reward or business-rule change.

Reference: `ReLuma/` archive and `LifeQuest-Reluma-Mk42.html` (design spec only; nothing imports it).
Mk42 vs the Mk40 the tracker was built on (see [GAMIFICATION.md §12](GAMIFICATION.md)): adds an optional *Ritme & Tarot*
module, a brand logo, a **12 px text floor**, **44 px touch targets** and a shop category bar.

## 1. Audit (measured on the running app, 2026-12-03)

| Area | Before | Reference | Status |
|---|---|---|---|
| Legibility | 68 of 101 text nodes on `/dashboard/tracker` < 12 px (min 5.4 px); ~260 `text-[0.3–0.5rem]` classes | 12 px floor | **Fixed** in the signed-in area (0 sub-12 px nodes on all 11 routes at 390 px) |
| Touch targets | Buttons 26–33 px, nav/links 10–17 px | 44 px phone / 40 px desktop | **Fixed** in the signed-in area |
| Signed-in shell | 3 stacked headers (marketing navbar + "Dashboard / Log out" strip + HUD), ~250 px before content on a phone; marketing "Start Quest" CTA inside the app | One compact bar | **Fixed** (`AppTopBar`, 48/56 px) |
| `/dashboard` | A bare "Open Tracker" panel | Next action first | **Rebuilt** with real tracker data |
| Digits | Pixelify Sans draws "5" like "S" (`0 / S`, `+2S XP`) | Inter for small labels | **Fixed** |
| Tracker screens (Today, Boss, Skills, Shop, Journal, Calendar, Jobs, Stats) | Good structure, server-backed | Same | Kept; type and touch only |
| Landing, Report, Create form, Pricing, Thank-you | ~80 tiny-text classes, heavy motion, 8 px landing overflow from decorative layers | — | **Not done (UI-03)** |
| Character editor / Onboarding | Not restyled; no live preview beside the form | Large preview next to the form | **Not done (UI-04)** |
| Language | Marketing and `/dashboard` in English, tracker in Indonesian | — | Open product decision |

Tooling baseline: `tsc --noEmit` passes; `npm run lint` has **no ESLint config** (it prompts interactively);
`next build` fails on `/create` (pre-existing, `useSearchParams` without Suspense).

## 2. What changed

**Tokens** (`tailwind.config.ts`, `globals.css`)
- `text-label` (12 px) and `text-label-lg` (14 px): the readable label tier. Use with `font-body font-semibold` (Inter).
  Never write `text-[0.Xrem]` below `0.75rem`.
- `min-h-touch-sm` (40 px) / `min-h-touch` (44 px); pair as `min-h-touch-sm max-lg:min-h-touch`. CSS vars `--touch-min`, `--text-label`, `--dur-*`.
- `duration-fast|base|slow`, `z-sheet|nav|modal|toast`.
- Press Start 2P is for buttons, big numbers and badges only (≥ 12 px); Pixelify Sans for headings; Inter for labels and body.

**`lib/utils.ts`** — `cn()` now knows the custom font-size tokens. Without it `tailwind-merge` read `text-label`/`text-press-sm`
as colours and silently dropped a real colour class.

**`PixelButton`** — sizes `sm`/`md` = 12 px, `lg` = 14 px, all with the touch min-heights. Shared by the marketing pages.

**`AppTopBar`** (`components/layout`) — one bar for `/dashboard/**`: brand (LifeQuest logo inside the tracker), Dashboard, LifeQuest,
New Blueprint (`/create`), Log out, skip-to-content link. `app/dashboard/layout.tsx` uses it instead of `PixelLayout`
(navbar + footer stay on public pages). The tracker sidebar is `sticky top-[4.5rem]` to clear it.

**`/dashboard`** — level, XP bar, quests today, streak, gold, the **next uncompleted quest**, and the linked Blueprint
(title · MBTI · HD) from `GET /api/game/state` and `/quests`. Non-Pro accounts get the upgrade copy (the API's 403 is the gate);
accounts without a character get "Start LifeQuest".

**Codemod** — 174 lines in `components/game`, `components/ui`, `components/layout`, `app/dashboard` moved to the label tier.
Quest titles use Pixelify at 18 px; big counters (`0 / 5`, stat tiles, KPI tiles, job counts) use Press Start 2P.

**Assets** — `public/brand/lifequest-logo.webp` (127×127, extracted from the Mk42 file; client's brand mark).

## 3. Preserved
Backend and all `/api/game` contracts; reward maths (server-authoritative); Pro gate; auth; onboarding flow and assessment form
logic; every link the old chrome offered (Dashboard, Tracker, New Blueprint, Log out).

## 4. Testing (done, 2026-12-03)

| Check | Result |
|---|---|
| `npx tsc --noEmit` (in the frontend container) | pass, before and after |
| Per-route audit (sub-12 px text, horizontal overflow, interactive height < 44/40 px) — `/dashboard` + 10 tracker routes at 390 px | 0 / 0 / 0 after fixes |
| Same audit at 360 px (5 routes), 768 px (3), 1024 px (3) | 0 / 0 / 0 |
| Quest claim, real stack, local test account | modal opened, evidence accepted, +25 XP / +14 gold / +15 career XP, boss −45 HP, achievement unlocked |
| Persistence | after full reload `/dashboard` showed XP 25/100, quests 1/5, streak 1, gold 39, next quest advanced |
| Public pages `/login /register /pricing /create` at 390 px | no horizontal overflow |
| Landing navbar at 390 px | regression from the button change found and fixed (compact CTAs) |

**Not verified:** 1440 px full-route sweep (only the Today screen, quest flow and dashboard were viewed at 1440), Onboarding and the
Character editor after the text change (not re-opened), `prefers-reduced-motion` behaviour (no motion was added), screen-reader pass,
backend `pytest` (backend untouched), `next build`.

## 5. Known limitations / exceptions
- Marketing navbar CTAs are 10 px below `sm` (width constraint); everything signed-in is ≥ 12 px.
- Landing page still has ~125 sub-12 px elements and 5 short tap targets at 390 px, plus decorative layers 8–160 px wider than the viewport (no horizontal scroll). UI-03.
- Disabled buttons ("SP KURANG", "TERKUNCI") are dimmed to 45 % opacity and read as low-contrast.
- `/dashboard` and the top bar are English while the tracker is Indonesian.

## 6. Roadmap
- **UI-03** Landing, assessment/onboarding polish, Career Blueprint report type scale, public-page tiny text.
- **UI-04** Onboarding/Character with live sprite preview (Mk42 layout), shop category bar, toast notifications, level-up celebration.
- **UI-05** Journal, Calendar, Jobs, Settings polish; empty/loading states.
- **UI-06** Accessibility pass, reduced-motion audit, add an ESLint config.
- **Decision needed: Ritme & Tarot.** Needs a stored birth date (schema change) and an approximate astrology engine; Mk42 makes it optional with no game effects. Not ported.
- Confirm provenance/licence of the logo and reused sprites before public launch (see GAMIFICATION.md §8).
