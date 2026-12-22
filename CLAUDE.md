# CLAUDE.md

Character Career Blueprint: an MBTI + Human Design career-report product, with a Pro-tier gamified habit tracker ("LifeQuest"). Monorepo: FastAPI backend, Next.js 14 frontend, run together with Docker Compose.

## Commands

Everything normally runs through Docker (`cp .env.example .env` first):

```bash
docker compose up --build                                    # postgres, redis, backend, worker, frontend, nginx
docker compose exec backend alembic upgrade head             # migrations (not run automatically)
docker compose exec backend alembic revision --autogenerate -m "msg"
docker compose exec backend pytest                           # all backend tests
docker compose exec backend pytest tests/test_game_rewards.py -k crit   # one file / one test
```

- Dependencies are installed at image build time. After editing `backend/requirements.txt`, rebuild: `docker compose build --no-cache backend worker`.
- Frontend (from `frontend/`): `npm run dev`, `npm run lint`, `npx tsc --noEmit`. There is no frontend test suite (verification is `tsc`, `lint`, `next build` and manual/browser checks).
- URLs: app `localhost:3000`, API `localhost:8000` (docs at `/docs`), nginx on `:80`.

## Backend (`backend/app`)

- Async everywhere: FastAPI + SQLAlchemy 2 async + asyncpg. Routers live in `api/routes/` and are mounted under `/api` in `main.py`.
- Celery worker (`celery_app.py`, `tasks/`) uses Redis as broker. It runs AI report generation outside the request cycle. Its DB sessions come from `WorkerSessionLocal` (NullPool), not the request session.
- AI: `ai/gateway.py` routes to providers in `ai/providers/`. Prompts are built from the JSON in `backend/knowledge/` (MBTI types, HD types/authorities/profiles). That is a deliberate replacement for RAG, so see `knowledge/README.md` before changing its shape.
- Config is `config.py` (pydantic-settings, reads `.env`). Add new settings there with safe defaults.
- Auth is a JWT bearer token. The frontend stores it in `localStorage` as `relumma_token`.
- `PAYMENTS_ENABLED` (config, default `true`) is the demo-phase switch. When `false`, `get_paid_tier` reports tier2 for everyone, `POST /api/submissions` skips the payment check, `/api/payments/create` returns 403 `payments_disabled`, and the frontend (`lib/entry.ts`, reads `GET /api/payments/config`) hides pricing and sends visitors to register. Mayar code, tables and the admin page stay. Flip it back to `true` to charge again; production must set it deliberately.
- While payments are on, payment comes before the account: checkout (`PAYMENT_PROVIDER` = `mayar` or `dummy`, a test checkout refused in production) → server confirms → one-time claim link → registration binds the payment to the account (`services/checkout.py`). Only the token's hash is stored. A missing Mayar key enables no mock.
- Pro entitlement means a paid `tier2` `Payment` claimed by the account (`claimed_user_id`); rows paid before claim links (`claim_required=false`) still match by email, and `dummy` rows count only under `PAYMENT_PROVIDER=dummy`. Use the `get_pro_user` dependency in `core/dependencies.py`, which returns 403 `upgrade_required`. `DEV_UNLOCK_HABIT_TRACKER=true` bypasses it for the tracker only; never enable it outside a local `.env`.
- Migrations are numbered by hand (`alembic/versions/00N_*.py`). Existing rows must survive: write data-preserving upgrades.

### Game module (`app/game/`, routes in `api/routes/game.py`)

Full design in [docs/GAMIFICATION.md](docs/GAMIFICATION.md). The invariants to preserve:

- **The server is the authority.** The client never sends XP, gold, damage or levels. Rewards are computed in `game/rewards.py` and `game/bosses.py` (pure functions, unit-tested in `tests/test_game_rewards.py`). Services persist them.
- **Exactly-once payouts.** Mutations call `lock_tracker` (`SELECT … FOR UPDATE`), and the unique constraints on `quest_completions` back that up. Don't pay out without both.
- **Level, attributes and skill points are derived** from stored records. The reward ledger (`reward_transactions`) is append-only.
- **Time is per player.** "Today" comes from the player's timezone. Tests move the clock by monkeypatching `app.game.tracker.utcnow`.
- Static content (quest pool, bosses, shop, skills, achievements) is data in `game/content.py`. Tune balance there, not in the services.
- The camp (`game/world.py`, `state.world`, `/dashboard/tracker/camp`) is derived on every read from tracker age + quest count and stores nothing; stages and NPCs are rows in `content.py`. See GAMIFICATION.md §13.
- Career personalisation reads the user's latest completed report by email (`game/career.py`). It must not invent MBTI or Human Design interpretations.

## Tests

- `tests/` needs a reachable Postgres. `conftest.py` creates `<database>_test` itself (override with `TEST_DATABASE_URL`) and builds tables from `Base.metadata`, not Alembic. Every table is truncated after each test.
- Check migrations separately with `alembic upgrade head`.
- `backend/testing/` holds manual one-off scripts (live Gemini/Resend calls), not pytest tests. `pytest.ini` only collects `tests/`.

## Frontend (`frontend/src`)

- Next.js 14 App Router + TypeScript + Tailwind. Pixel-art design system. Shared UI is in `components/ui`; API clients are `lib/api.ts` and `lib/adminApi.ts`.
- The tracker lives at `app/dashboard/tracker/*`. Its `layout.tsx` handles the Pro gate and onboarding, then renders `components/game/TrackerShell.tsx` (sidebar / tab bar / top HUD). Components are in `components/game/`, and its API client, types and sprite code are in `lib/game/`.
- Game sprites and assets are static files in `frontend/public/game/`. LPC credits are in `public/game/lpc/credits.json` and surfaced on the credits page. Add credits when adding LPC layers.
- Respect `usePrefersReducedMotion` for any new animation.
- Type floor is 12px: use `text-label` / `text-label-lg` (with `font-body font-semibold`), never `text-[0.Xrem]` below `0.75rem`; Pixelify Sans mis-draws digits, so numbers use Inter or Press Start 2P. Interactive elements need `min-h-touch-sm max-lg:min-h-touch`. The signed-in shell is `components/layout/AppTopBar.tsx`. Details: [docs/UIUX-ENHANCEMENT.md](docs/UIUX-ENHANCEMENT.md).
- `npm run lint` and `next build` both pass. `useSearchParams()` pages need a `<Suspense>` boundary (see `app/create/page.tsx`) or the build fails on that route.

## Misc

- `ReLuma/` holds the original LifeQuest reference HTML and handoff archives. It is source material only; nothing imports it.
- `scripts/` in `backend/` has `seed.py` and `grant_demo_payment.py` for local dev data. `/checkout/test` is the dummy checkout page.
- Never commit `.env`. Production uses `docker-compose.prod.yml` + `nginx/nginx.prod.conf` (see `DEPLOYMENT.md`).
