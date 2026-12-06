# Backboard Ambassador Portal 2.0

An open-source redesign of the Backboard Campus Ambassador portal, built with Next.js 14, TypeScript, Tailwind CSS and Postgres. It keeps the original portal's pages and rules and adds three themes, a points ledger, role-based login, an admin review queue and a Backboard-powered Copilot.

**Built for greatness.** Simple on purpose: a single Next.js app, plain SQL and three runtime dependencies (`next`, `react`, `pg`).

## Features

| Area | What it does |
|---|---|
| Themes | **Why Not You?** (default), **The Academy** and **Northern Frontier**. They are the same app with different CSS tokens. The choice is saved to your account and a cookie. |
| Dashboard | Rotating editorial headline, level/XP bar, badges, stats, tier progression, reward goal, next moves and upcoming events. |
| Submit Work | All 13 activities with their original point values, proof validation, reviewer notes, confetti, and history with search and filters. |
| Challenges | CLI Star and Fork (25) and Portal Redesign (500, due 9/11/2026). Closed after the deadline unless an admin reopens. One claim per user. |
| Calendar | Month view, event submission (needs admin approval), RSVP and `.ics` export. |
| Referrals | Referral link, sharing, logging, and the rule that enterprise intros must be logged before first contact. |
| Store | Four rewards with their original costs and tiers. Redeeming holds points, approval redeems them, rejection refunds them automatically. |
| Leaderboard | Week, month or all-time. Ranks by approved points, never spendable balance. Podium, rank movement and community feed. |
| Directory, Opportunities, Resources | Search, saved opportunities, admin-managed links. |
| Profile & Settings | Profile, theme, notifications, delivery preferences, and Copilot memory on/off and clear. |
| Admin | Review queues for submissions, challenges, orders, events and referrals. Also tier thresholds, challenge reopen, opportunities, resource links, account creation, analytics and an **audit log**. |
| Copilot | `/api/copilot` calls the real Backboard API. Each user has their own memory and conversation. |

## Quick start

Requirements: Node.js 18.17+ and Postgres 14+. Docker is the easiest way to get Postgres.

```bash
npm install
cp .env.example .env.local        # Windows: copy .env.example .env.local
docker compose up -d              # local Postgres on :5432 (or point DATABASE_URL at your own)
npm run db:setup                  # create tables + seed program rules and DEMO data
npm run dev                       # http://localhost:3000
```

Sign in with the demo accounts printed by the seed script:

- `ambassador@demo.local` / value of `SEED_AMBASSADOR_PASSWORD`
- `admin@demo.local` / value of `SEED_ADMIN_PASSWORD`

Other scripts: `npm run build`, `npm run typecheck`, `npm run db:migrate` (idempotent), and `npm run db:reset`, which **drops all tables** and reseeds.

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string |
| `BACKBOARD_API_KEY` | for Copilot | Backboard API key. Used only on the server and never sent to the browser. |
| `BACKBOARD_API_URL` | no | Defaults to `https://app.backboard.io/api` |
| `BACKBOARD_LLM_PROVIDER`, `BACKBOARD_MODEL_NAME` | no | Model override. Blank means Backboard's default. |
| `DEMO_MODE` | no | `true` shows the demo-login hint on `/login`. Use `false` in production. |
| `SEED_ADMIN_PASSWORD`, `SEED_AMBASSADOR_PASSWORD` | no | Passwords for the seeded demo accounts |

Never commit `.env.local`. It is already in `.gitignore`.

## What is real, what is demo, and what is not invented

**Real program rules (from the original portal):** the 13 activities and their point values, the two challenges, the four rewards with their costs and required tiers, the tier names and order (Rookie, Builder, Captain, Legend), the referral rules, the order hold and refund behaviour, and the Launch Assets and Backboard.io Assets resources.

**Demo data (labeled "Demo" in the UI and `is_demo` in the database):** the demo accounts, the four fictional leaderboard ambassadors and their submissions, the two seeded calendar events, and the demo referral code. The level/XP scale (250 XP per level) is cosmetic and labeled as a demo scale.

**Deliberately not invented:**
- **Tier thresholds.** Only Rookie (the entry tier, 0) is set. Builder, Captain and Legend stay unset until an admin enters the official values in **Admin → Program rules**. Until then those tiers, and the rewards that need them, stay locked and the UI says why.
- **Referral point values.** The admin enters the value when verifying each referral.
- **The Winter 2027 co-op.** No listing is seeded. Opportunities shows an empty state until an admin publishes the verified listing with its official application URL.
- **Resource URLs** for Launch Assets and Backboard.io Assets stay "link set by admin" until an admin adds them.

To try redeeming in the demo, sign in as admin and set tier thresholds. For example, set Builder to 1000 and the demo ambassador (1,150 points) can redeem the founders 1:1.

## Architecture

```
app/                  pages (server components) + small client components per page
  actions.ts          ambassador server actions (validated, session-checked)
  admin/actions.ts    admin-only actions: reviews, rules, audit log
  api/copilot/        the only route that talks to Backboard
components/           Shell (sidebar/header), CopilotPanel, UI primitives
lib/
  db.ts               pg pool + query/transaction helpers
  auth.ts             scrypt passwords, DB sessions (httpOnly cookie), roles
  points.ts           points ledger, balances, tier logic
  data.ts             read queries; admin-data.ts for the admin console
  backboard.ts        Backboard API client
  config.ts           themes, nav, badges (presentation only)
db/schema.sql         full schema
scripts/              migrate + seed (plain Node, no extra deps)
middleware.ts         redirects signed-out users to /login
```

### Points ledger

All balances are derived from the `ledger` table. No running totals are stored.

- `award (+n)`: written only when an admin approves a submission, challenge or referral.
- `hold (−n)`: written when an ambassador places a reward order. If the order is approved, the hold stands as the redemption.
- `refund (+n)`: written when an admin rejects an order.

From these rows:
- **Lifetime** is the sum of awards. It drives tiers and the leaderboard, so redeeming never lowers rank.
- **Spendable** is the sum of all ledger rows.
- **Held** and **redeemed** come from the order statuses.

Duplicate awards, holds and refunds are blocked by a `UNIQUE (kind, source_type, source_id)` key. Reviews also use a conditional `UPDATE … WHERE status = 'pending'`, so a double-click cannot decide an item twice. Redemption locks the user's row (`SELECT … FOR UPDATE`), so two clicks cannot spend the same points twice.

### Auth and roles

Passwords are hashed with Node's `scrypt`. Sessions are random tokens. Only their SHA-256 hash is stored, and the token travels in an httpOnly, SameSite cookie. Every page, action and route re-checks the session in the database. Admin actions call `requireAdmin()`, and the middleware is only a fast redirect. Admins create accounts in **Admin → Create an account**. To plug in Backboard SSO or your existing identity provider, replace `lib/auth.ts`.

## Backboard Copilot integration

The integration follows the official docs at <https://docs.backboard.io>.

1. On a user's first message, the server creates **a Backboard assistant for that user** (`POST /assistants`) and stores its `assistant_id`. Backboard scopes memory to an assistant, so one ambassador's memories can never be retrieved for another.
2. Messages go to `POST /threads/messages` with these fields:
   - `content`: the user's message.
   - `system_prompt`: the base rules plus portal context built from the database.
   - `memory`: `"Auto"` (`"off"` if the user turns memory off).
   - `thread_id` or `assistant_id`: the user's current thread, or their assistant on the first message.

   The returned `thread_id` is saved so the conversation continues.
3. **New chat** starts a new thread. Memory carries over. **Clear my Copilot memory** calls `DELETE /assistants/{id}/memories`.
4. The Copilot has **no tools**, and the server never acts on its output. It cannot award points, approve anything, redeem rewards or change rankings, and its system prompt says so.
5. Errors are shown to the user: a missing key, an HTTP error, an empty reply, or a rate limit (15 messages per minute per user, in-process). No answer is ever fabricated.

## Theme customization

Each theme is a block of CSS variables in `app/globals.css` (`--bg`, `--tx`, `--ac`, `--ac2`, fonts, `--r`, hero colors), plus copy in `lib/config.ts` (`THEMES`: headline, rotating lines, page titles). To add a theme, add a `[data-theme=name]` block, a `THEMES` entry, and the name to the `theme` CHECK constraint in `db/schema.sql`.

## Deployment

Any Node host with Postgres works, for example Vercel with Neon or Supabase, Render, Railway, or Fly.

1. Create a Postgres database and set `DATABASE_URL`, `BACKBOARD_API_KEY` and `DEMO_MODE=false`.
2. Run `npm run db:migrate`. Only run `db:seed` if you want the demo data.
3. Run `npm run build && npm start`.

## Needs Backboard's production systems

- Real ambassador accounts and history. Import them into `users`, `submissions` and `ledger`, or replace `lib/auth.ts` with SSO.
- Referral attribution. Codes here are generated locally, and signups only count once they are connected to Backboard's referral system.
- Official tier thresholds, referral values and the Winter 2027 co-op listing. These are entered by admins.
- Email or daily/weekly digests. Preferences are saved, but sending needs a mail provider.
- A shared rate-limit store if you run more than one server instance.

## Legacy files

`preview/` holds an earlier static HTML mock-up. It is not part of the app and can be deleted.

## Contributing

Issues and PRs are welcome. Keep it simple:
- Run `npm run typecheck` before opening a PR.
- Put new program rules in the database, not in code.
- Never commit secrets or real ambassador data.

## License

MIT for the original code. See [LICENSE](LICENSE) and [ATTRIBUTION.md](ATTRIBUTION.md).

## Public demo

See [PUBLIC-DEMO.md](PUBLIC-DEMO.md) for the no-login deployment and AI quota setup.
