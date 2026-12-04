# UI/UX Enhancement — LifeQuest (Reluma Mk42) integration

Status: **UI-01 to UI-06 all done.** Remaining ideas are listed in §6. Those sprints were frontend only. No API, schema, reward or business-rule change.

After UI-06 the camp was added as a separate feature. It does touch the backend (a derived `world` block in `/api/game/state`, no schema change); see [GAMIFICATION.md §13](GAMIFICATION.md).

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
| Landing, Report, Create form, Pricing, Thank-you, Login/Register | ~80 tiny-text classes, 128 sub-12 px elements on the landing at 390 px, 8 px panel overflow, truncated radar labels | 12 px floor, 44 px targets | **Fixed (UI-03a)**: 0 sub-12 px, 0 short targets, no panel overflow. Heavy motion untouched |
| Onboarding (LifeQuest) | Live preview existed on step 2 only; no step indicator; goal chips 32 px; horizontal clipping once the preview was widened | Preview beside the form, clear progress | **Done (UI-04a)**; the Character editor itself is unchanged |
| Report API | `GET /api/reports/{token}` validated against the v2 `ReportData` only while the pipeline stores v3, so every v3 report returned **500** | — | **Fixed** (`parse_report_data`, `ReportDataV3`; tests in `tests/test_reports_api.py`) |
| Language | Marketing and `/dashboard` in English, tracker in Indonesian | — | Open product decision |

Tooling baseline (before this work): `tsc --noEmit` passed; `npm run lint` had **no ESLint config** (it prompted interactively); `next build` failed on `/create` (`useSearchParams` without Suspense). All three are fixed in UI-06.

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

### UI-03a (public pages, report)
- Same codemod on `components/landing`, `components/form`, `components/report`, `components/auth`, `app/{thank-you,login,register,pricing,create}`; card titles use Pixelify 16 px, kickers Inter 12 px.
- `BlueprintReport.tsx`: 29 inline `fontSize` 8–11 Press Start 2P values → Inter 600 at 12–13 px; the two footer buttons get `minHeight: 44`. The v3 body keeps its VT323 21 px base.
- `.pixel-tag` (badges such as "LIVE") is now Inter 12 px instead of Press Start 2P 7 px.
- Landing radar chart: labels were cut to 6 characters ("Strate", "Commun") at ~8 px; now full words at 12 px (viewBox widened to `-30 0 260 200`; all six labels measured inside it).
- Marketing navbar: the Habit Tracker button is icon-only (with `aria-label`) below `sm`, "Start Quest" becomes "Start", so both buttons are ≥ 12 px with no overflow.
- `min-w-0` on the Prediction section grid children removes the 8 px panel overflow at 390 px.
- Tap targets: preview tabs, login/register/create/pricing links, thank-you and report "Home" links, navbar logo.

### UI-04a (LifeQuest feedback and onboarding)
- `ToastHost` + `toast()` in `GameProvider`: stack of ≤ 3, `role=status`/`aria-live=polite`, 4 s auto-dismiss, close button, sits above the phone tab bar (bottom-right on desktop), slide-in only under `motion-safe`. Used for shop purchases, skill unlocks and equip/unequip/forge (equip/forge were silent before). Errors stay inline (`role=alert`) so they are not announced twice.
- Reward modal: a **LEVEL UP** banner (Press Start 2P, gold, `motion-safe` pulse) replaces the plain list line; rank-up, streak, boss and achievement lines unchanged.
- Onboarding: 3-segment labelled step indicator (`aria-current=step`), persistent live preview card (name, goal, sprite) on every step, two columns from `md`; grid `minmax(0,1fr)` fixes right-edge clipping; goal/style chips and swatches meet the touch minimums.
- Skill tree, shop (category bar already existed), boss arena, inventory: layout kept; verified, not redesigned.

### UI-04b (character editor, boss arena, achievements)
- Character editor: **Batal** discards unsaved edits (form resets from the saved character), **Simpan** is disabled until something changed, an `aria-live` hint says whether there are unsaved changes, save shows a toast; focus-area chips meet the touch minimums.
- Boss arena: using the Serangan Pamungkas makes the boss flinch (hurt sprite strip + shake) and a `-N` damage number rise for ~1 s, plus a toast with the result (defeat toast includes the reward). The numbers come from the API response, nothing is client-computed. Static (no motion) under `prefers-reduced-motion` via `motion-safe:`.
- Achievements: locked ones get a real progress bar (`progress/target` from the API).
- Inventory: the disabled forge button explains "Gold belum cukup".
- **Fix:** `animate-pixel-slide-in` existed only as plain CSS, so `motion-safe:animate-pixel-slide-in` (reward sheet, and the toast from UI-04a) never generated and never animated. `pixel-slide-in`, `pixel-shake` and `pixel-hit` now live in `tailwind.config.ts`.
- Dropped from the plan: an achievement-unlock toast. The claim modal already lists new achievements and no other endpoint returns newly unlocked ones.

### UI-05 (supporting features)
- `useConfirm()` / `ConfirmDialog` replace the four native `window.confirm` calls (delete journal entry, delete job, archive habit, delete calendar event): styled, focus starts on **Batal**, Escape cancels, trapped via `Modal`, destructive button in red with the consequence spelled out. `window.confirm` no longer appears in `src/`.
- Toasts for: journal save/update/delete, job added / status changed / deleted, custom quest added / archived, calendar event added / deleted. Errors stay inline.
- `PixelLoader` (three stepping pixel blocks, `role=status`, static under reduced motion) replaces 13 bare "Memuat…" lines and the tracker's initial load screen.
- Calendar: toggle/delete no longer fail silently (errors shown), event checkbox hit area enlarged; Job Hunt links and weekday chips meet touch minimums.
- Premium: `UpgradeScreen` lists what Pro actually contains (six real features), primary "Lihat Paket" plus "Kembali ke Dashboard", links styled directly (no button-inside-link).
- Layers: `z-modal` is now 70 (above `z-toast` 60); a toast was previously drawn over open dialogs.
- Not built because the app has no such feature: **Portfolio/document storage** (jobs only store a CV *link*) and a **Settings** page (character edits live in Karakter, timezone is set at onboarding). No placeholder screens were added.

### UI-06 (validation and polish)
- **Tooling:** added `frontend/.eslintrc.json` (`next/core-web-vitals`) so `npm run lint` runs non-interactively; fixed the 16 pre-existing errors it found (unescaped quotes, `//` text read as comments), rendering unchanged. `/create` is wrapped in `<Suspense>` so `next build` succeeds (31 pages; largest first-load JS: landing 166 kB, report 151 kB, tracker screens 102–119 kB, shared 87 kB).
- **Accessibility fixes:** heading-level skip on Today (hidden `h2` before the quest list); tracker wrapped in `lang="id"` (document is `en`); `/create` gate screens now have a `<main>`, an `h1` and a status role on the loading text.
- **Contrast (WCAG 2.1 AA), measured:** danger button was white on red = 2.8:1, now dark on red = 6.6:1; `--color-muted` raised `#8892A4` → `#9AA5B8` (4.2:1 → 5.3:1 on hover panels, token plus the few literals); form-field borders `#2E3B52` → `#5B7190` (≈1.4:1 → 3.7:1 on the input background, WCAG 1.4.11). All other text token pairs were already ≥ 4.5:1 on the surfaces they are used on (table below).
- **Reduced motion:** all six `motion-safe:` utilities compile to `@media (prefers-reduced-motion: no-preference)`; every unconditional CSS animation has an `animation: none` override under `reduce` (checked by walking the live stylesheets). Boss sprite and landing effects use `usePrefersReducedMotion`.

| Text on → | page `#10141F` | panel `#1C2434` | hover `#243045` |
|---|---|---|---|
| text `#F5F5F5` | 16.9 | 14.3 | 12.2 |
| muted `#9AA5B8` | 7.4 | 6.3 | 5.3 |
| gold `#F5C542` | 11.3 | 9.6 | 8.2 |
| blue `#4DA6FF` | 7.2 | 6.1 | 5.2 |
| green `#5CE27A` | 11.1 | 9.3 | 8.0 |
| error `#FF6B6B` | 6.6 | 5.6 | 4.8 |

### UI-03b (assessment behaviour, landing hero)
The assessment already had a progress bar and inline errors, so the work was the behaviour around them. **Questions, options, validators, scoring and the submit payload are unchanged**; the only rule touched is naming the existing 20-character minimum (`MIN_STORY_LENGTH`).
- **Focus management:** a failed Next moves focus to the first invalid field; a step change moves focus to the labelled step container (`aria-label="Step N: …"`), and the "STEP n OF 5" line is `aria-live`.
- **Error summary:** `role=alert` line above the buttons ("2 fields need your attention — fix them to continue"), in addition to the per-field messages.
- **Enter advances** steps 1–4 (the wizard is one `<form noValidate>`; Next is the submit button; Back and the final "Generate" button are `type=button`, so nothing double-submits).
- **Progress bar:** accessible name, `aria-valuemin`, and value text ("Step 2 of 5: MBTI").
- **Live minimum:** step 4 textareas show "9/2000 · min 20" until the answer is long enough (display only).
- Review step: "✎ Edit" buttons now meet the touch minimum.
- **Hero:** value-proposition tagline is brighter than the body copy (clear headline → tagline → body → CTA order); CTAs are full-width on phones and never wrap their labels; **"Watch Demo" renamed "See How It Works"** (it never played a demo, it scrolls to that section); the sample card's pulsing **"LIVE" tag is now "SAMPLE"** (it is static example data).

### Phone pass (2026-12-03)
Every route was measured at 375px and the tracker also at 320px: no horizontal overflow anywhere. The fixes were the remaining gaps:
- **Inputs are 16px on phones** (`.pixel-input` below `lg`, and the payment-email field on `/create`). iOS Safari zooms the page when a field under 16px gets focus. Desktop sizes are unchanged.
- **Tap targets:** calendar month arrows 34→44px wide, the navbar logo link and the "Habit Tracker" shortcut meet the 44px phone minimum.
- **Compact player card:** below `lg`, the XP label, bar and count share one line (`XPProgressBar inlineOnPhone`), cutting the card from about 165px to 110px, so quests start higher on every tracker page.
- **`themeColor`** (`#10141F`) so the phone's browser bar matches the app.
- Not done on purpose: `viewport-fit=cover`. It draws under the notch in landscape and would need left/right inset padding on every page. The bottom tab bar keeps its `env(safe-area-inset-bottom)` padding for installed (standalone) use.
- Not verified: a real iPhone/Android device (checked in the browser pane's phone emulation only), and `min-h-screen` → `dvh` on centred pages.

### Entry flow and demo mode (2026-12-03)
Payments are off for the demo phase by one server setting, `PAYMENTS_ENABLED=false` (code default is `true`; `.env.example` shows `false`). **Nothing was deleted:** Mayar, the `payments` table, the webhook, the admin page and the paid code paths remain and are used again when the switch is `true`.
- **Backend:** `get_paid_tier` returns tier2 for everyone, `POST /api/submissions` skips the paid check, `/api/payments/status/{email}` answers "paid, tier2", `/api/payments/create` returns 403 `payments_disabled`, and new public `GET /api/payments/config` tells the UI. 4 new tests (`tests/test_payments_switch.py`) cover both positions.
- **One way in:** the header shows `Log in` + one start button (signed in: `Dashboard`); the hero has one primary button and a quiet "See how it works" link (the duplicate scroll button is gone). The primary label follows the state: **Start free** → `/register`, **Open my dashboard** when signed in, the old paid path when payments are on.
- **Landing:** pricing section hidden, FAQ answers rewritten for the free demo, every "start" button points to the same place. `/pricing` redirects to `/`.
- **Sign-up to blueprint:** `/login` and `/register` honour `?next=` (same-origin paths only). `/create` asks a signed-out visitor to create or sign in to an account, then shows the form with the account email; no payment screen.
- **Dashboard:** a visitor with no linked blueprint sees "Step 1 · Start here: Create my blueprint" first and LifeQuest second; otherwise LifeQuest leads as before. The thank-you page now offers "Go to my dashboard".
- **Also:** a decorative glow no longer makes the home page scroll sideways on desktop.
- Not done: there is no endpoint that tells the dashboard a blueprint is *pending*, so someone who already submitted can still see "Create my blueprint" until the report is linked.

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

**UI-03a results (same audit script, 390 px unless stated):** `/`, `/thank-you`, `/create`, `/login`, `/register`, `/pricing` = 0 sub-12 px, 0 short targets, no horizontal scroll;
`/` also at 360, 768 and 1440 px = 0 / 0; `/create` at 360, 768, 1440 = 0 / 0; `/pricing` at 360 and 1440 = 0 / 0. The v3 report was rendered from a temporary fixture
(fetch mocked, page since deleted) and audited at 390 px only: 0 sub-12 px, 0 overflow, 0 short targets after the button fix.
After that the Browser pane was hidden, which stops framer-motion transitions, so the report at 360/768/1440 px was **not** verified.

**UI-04a results:** onboarding audited at 390, 768 and 1440 px (0 sub-12 px, 0 short targets, no overflow; steps 1–3 walked through on a fresh account at 390 px, character saved and HUD showed the new name).
Level-up banner seen in the real modal at 390 px (95 → 135 XP, LV 2, 1 SP). Skill-unlock toast captured with a MutationObserver ("Dasar Teknis terbuka"), gone ~4 s later.
**UI-04b results (real stack, level-2 test account, 390 px; audits also at 768 and 1440 px: 0 / 0 / 0 for Boss and Character):** Ultimate strike produced the `-36` popup (`pixel-hit`), the `hurt` sprite then back to `idle` after ~1.1 s, and the toast with `pixel-slide-in` actually applied; boss HP bar updated. Editor: dirty hint, Batal reset (name back to the saved value, Save disabled), save → toast "Karakter disimpan", editor closed, name updated in the heading and HUD.
**UI-05 results (real stack, 390 px, Pro test account):** journal save → toast, delete → dialog (focus on Batal), Escape keeps the entry, confirm deletes + toast; job add → toast, status → toast (XP/gold rose: 175 XP/181 gold after the interview step), delete dialog; calendar add → toast, tick done, delete dialog + toast; custom quest add → toast, archive dialog + toast. Free account: tracker shows the new premium screen (6 features, audit 0/0/0), `/dashboard` shows the upgrade panel, and the API still returns 403 for it.
Audits (0 sub-12 px, 0 short targets, no overflow): journal, jobs, calendar, stats, today at 390 px; calendar, jobs, journal at 768 px; calendar, jobs, journal, stats at 1440 px. Premium screen audited at 390 px only.
**UI-03b results:** wizard run through in the browser at 390 px while the pane was visible: empty step 1 → field error + summary + focus on the nickname field, progress text "Step 1 of 5: Identity"; Enter in the nickname field advanced to step 2 with focus on "Step 2: Personality Type"; empty step 2 → error, summary, focus on the select; step 4 with a 9-character answer → "9/2000 · min 20" and "2 fields need your attention"; valid answers → step 5 reached (audit: 0 sub-12 px text, no overflow, 4 short "Edit" targets, since fixed). Landing at 360/768/1440 px: 0 sub-12 px, 0 short targets, no horizontal scroll, one h1. `tsc`, lint and `next build` pass.
**Not verified for UI-03b:** the review-step "Edit" fix and the final submit (the pane was hidden, which freezes the step transition, and submitting triggers real AI generation and email, so it was deliberately not clicked); mobile hero visual after the last CTA tweak was checked by DOM audit only.

**UI-06 results:** `tsc` clean; `npm run lint` clean; `next build` OK; backend `pytest` 107 passed (re-run after all frontend work). Structural audit on `/dashboard`, 10 tracker routes and `/create` (exactly one h1 and one main, no unnamed buttons/links/fields, no duplicate ids, no `img` without alt, no positive tabindex): clean after the three fixes above. Shop purchase toast ("Pedang Latihan dibeli", gold 206 → 86), unequip ("dilepas") and equip ("dipakai") toasts verified in the browser.
**Still not exercised:** the forge toast (needs 250 gold), the boss-defeat path (needs a week of damage), and `prefers-reduced-motion` in a real browser setting (verified statically from the CSS only); no screen-reader pass; the report's own palette (`V.*`) contrast was not measured; no automated visual-regression suite exists.

**Previously not exercised in the browser:** shop-purchase and equip/forge toasts (no account had enough gold or items: cheapest item 120 gold) — same `toast()` call, but untested; error paths; `prefers-reduced-motion`.

**Not verified:** 1440 px full-route sweep of the tracker (only the Today screen, quest flow and dashboard were viewed at 1440), Onboarding and the
Character editor after the text change (not re-opened), `prefers-reduced-motion` behaviour (no motion was added), screen-reader pass,
backend `pytest` (backend untouched), `next build`.

## 5. Known limitations / exceptions
- Landing decorative layers (aurora, spinning rings) are wider than the viewport inside `overflow-hidden` sections; no horizontal scroll.
- **Report API (fixed, backend):** `reports.py` now picks the schema by the v3 marker (`system_message`): `ReportDataV3` (lenient mirror of `AIOutput` minus `character_title`) or legacy `ReportData`; malformed data still returns 500. Response shape for v2 is unchanged; v3 adds the v3 fields. 4 new tests; full suite 107 passed. Browser check: the page received 200 for a v3 report from the real API, but with the Browser pane hidden the report stayed on its loading transition, so the real-API render was not seen (the same payload rendered at 390 px earlier via a mock).
- The `/create` flow (assessment) got legibility/touch fixes only: step logic, questions and scoring are untouched; no new progress/validation UI yet.
- Disabled buttons ("SP KURANG", "TERKUNCI") are dimmed to 45 % opacity and read as low-contrast.
- `/dashboard` and the top bar are English while the tracker is Indonesian.

## 6. Roadmap
- Report section hierarchy (the API now serves v3) was never restyled beyond the type scale; a visual pass is the main open design item.
- **UI-04c (optional)** inventory grid layout and forge animation once an account owns items; boss-defeat celebration (the defeat path was not triggered).
- **Decision needed: Ritme & Tarot.** Needs a stored birth date (schema change) and an approximate astrology engine; Mk42 makes it optional with no game effects. Not ported.
- Confirm provenance/licence of the logo and reused sprites before public launch (see GAMIFICATION.md §8).
