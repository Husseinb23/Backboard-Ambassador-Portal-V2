# Public demo deployment

The default mode is public demo (`PUBLIC_DEMO=true` or unset). No PostgreSQL is required for any ambassador page. Set `PUBLIC_DEMO=false` to restore the original authenticated PostgreSQL-backed application. The original admin actions remain protected by the role check; demo users always have ambassador role.

## Vercel

1. Replace the repository files with this release, commit and push to main. Keep your existing `.git` folder. Never commit real `.env` files.
2. Vercel Settings → Environment Variables: set `PUBLIC_DEMO=true`. Redeploy. The dashboard should open directly. No `DATABASE_URL` is needed.
3. For live Copilot, add a fresh `BACKBOARD_API_KEY`, `BACKBOARD_API_URL=https://app.backboard.io/api`, and the REST URL and REST token from a Redis database at https://console.upstash.com/ (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`). These are server secrets. Redis is only for the shared AI quota, not portal data. Redeploy.
4. Test Copilot and verify a real response. The public endpoint permits 20 requests total per UTC day, 1,000 characters per message, and fails closed if the shared quota service is absent. Set provider-side spending limits too. The demo sends independent requests without persistent AI memory; production retains the original per-user memory implementation. Do not enter private information into public demo forms or chat.

## Demo behavior

The original components, CSS, three themes and navigation are retained. Fictional profile, sample submissions, events and leaderboard are served without SQL. Browser-local state uses a compressed cookie for server-rendered pages, and localStorage for chat display history. The cookie has a finite size; use Reset demo if it fills up. Demo tier thresholds (750/2000/5000) are illustrative, not official. Submissions and orders remain simulated and pending. No verified opportunities are invented. No real points or rewards are awarded. Public visitors cannot use admin actions. AI requests are stateless; visible chat history does not imply model memory.

## Verification

Run `npm install`, `npm run typecheck`, `npm run build`, and `npm run dev`. Check all pages, theme switching, sample submissions, RSVP, reward goals, reset, and `/admin` redirect. Check that the Copilot fails safely without secrets and responds with valid secrets. This release was source-edited in an environment without cached npm dependencies; a full Next.js build and live API test have not been verified.
