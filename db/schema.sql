-- Backboard Ambassador Portal 2.0 schema. Idempotent: safe to run repeatedly.

CREATE TABLE IF NOT EXISTS users (
  id               SERIAL PRIMARY KEY,
  email            TEXT NOT NULL UNIQUE,
  name             TEXT NOT NULL,
  password_hash    TEXT NOT NULL,
  role             TEXT NOT NULL DEFAULT 'ambassador' CHECK (role IN ('admin', 'ambassador')),
  university       TEXT NOT NULL DEFAULT '',
  bio              TEXT NOT NULL DEFAULT '',
  links            JSONB NOT NULL DEFAULT '[]',
  referral_code    TEXT UNIQUE,
  theme            TEXT NOT NULL DEFAULT 'why' CHECK (theme IN ('why', 'academy', 'frontier')),
  goal_reward_id   TEXT,
  notify_delivery  TEXT NOT NULL DEFAULT 'realtime' CHECK (notify_delivery IN ('realtime', 'daily', 'weekly')),
  notify_competitive BOOLEAN NOT NULL DEFAULT TRUE,
  ai_memory        BOOLEAN NOT NULL DEFAULT TRUE,
  bb_assistant_id  TEXT,          -- one Backboard assistant per user = isolated memory
  bb_thread_id     TEXT,          -- current Copilot conversation
  is_demo          BOOLEAN NOT NULL DEFAULT FALSE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,   -- sha256 of the cookie value; raw tokens are never stored
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TIMESTAMPTZ NOT NULL
);

-- Tier names/order come from the original portal. min_points stays NULL until an
-- admin configures it: official thresholds were not published, so none are invented.
CREATE TABLE IF NOT EXISTS tiers (
  rank        INT PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  min_points  INT CHECK (min_points >= 0)
);

CREATE TABLE IF NOT EXISTS activity_types (
  id          TEXT PRIMARY KEY,
  category    TEXT NOT NULL,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  points      INT,                -- NULL = an admin sets the award ("Something else")
  sort        INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS challenges (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  points      INT NOT NULL,
  due_date    DATE,
  effort      TEXT NOT NULL DEFAULT '',
  reopened    BOOLEAN NOT NULL DEFAULT FALSE,
  active      BOOLEAN NOT NULL DEFAULT TRUE
);

-- Work submissions and challenge submissions share one review queue.
CREATE TABLE IF NOT EXISTS submissions (
  id               SERIAL PRIMARY KEY,
  user_id          INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_id      TEXT REFERENCES activity_types(id),
  challenge_id     TEXT REFERENCES challenges(id),
  proof_url        TEXT NOT NULL DEFAULT '',
  notes            TEXT NOT NULL DEFAULT '',
  suggested_points INT,
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  awarded_points   INT,
  reviewer_id      INT REFERENCES users(id),
  reviewer_note    TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at      TIMESTAMPTZ,
  CHECK ((activity_id IS NULL) <> (challenge_id IS NULL))
);
CREATE INDEX IF NOT EXISTS submissions_user_idx ON submissions(user_id);
CREATE INDEX IF NOT EXISTS submissions_status_idx ON submissions(status);

CREATE TABLE IF NOT EXISTS events (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  event_date  DATE NOT NULL,
  location    TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by  INT REFERENCES users(id) ON DELETE SET NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  is_demo     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rsvps (
  event_id  INT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, user_id)
);

-- Referral point values are not published, so the reviewing admin enters them.
CREATE TABLE IF NOT EXISTS referrals (
  id             SERIAL PRIMARY KEY,
  user_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  kind           TEXT NOT NULL CHECK (kind IN ('Individual signup', 'Enterprise intro')),
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  awarded_points INT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS rewards (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  cost        INT NOT NULL CHECK (cost > 0),
  tier_rank   INT NOT NULL REFERENCES tiers(rank),
  limit_note  TEXT NOT NULL DEFAULT '',
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  sort        INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reward_id   TEXT NOT NULL REFERENCES rewards(id),
  cost        INT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'approved', 'rejected')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

-- Points ledger. Balances are always derived from these rows.
--   award  (+n)  approved submission / challenge / referral -> lifetime + spendable
--   hold   (-n)  reward order placed (stays if the order is approved = redeemed)
--   refund (+n)  reward order rejected
-- The unique key makes every award, hold and refund idempotent.
CREATE TABLE IF NOT EXISTS ledger (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount      INT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('award', 'hold', 'refund')),
  source_type TEXT NOT NULL CHECK (source_type IN ('submission', 'referral', 'order')),
  source_id   INT NOT NULL,
  note        TEXT NOT NULL DEFAULT '',
  created_by  INT REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (kind, source_type, source_id)
);
CREATE INDEX IF NOT EXISTS ledger_user_idx ON ledger(user_id);

CREATE TABLE IF NOT EXISTS opportunities (
  id           SERIAL PRIMARY KEY,
  company      TEXT NOT NULL,
  position     TEXT NOT NULL,
  location     TEXT NOT NULL DEFAULT '',
  type         TEXT NOT NULL DEFAULT '',
  description  TEXT NOT NULL DEFAULT '',
  apply_url    TEXT NOT NULL DEFAULT '',
  deadline     DATE,
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS saved_opportunities (
  user_id        INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opportunity_id INT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, opportunity_id)
);

CREATE TABLE IF NOT EXISTS resources (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url         TEXT,               -- NULL = link not set yet by an admin
  sort        INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS notifications (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  read        BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, read);

CREATE TABLE IF NOT EXISTS copilot_messages (
  id          SERIAL PRIMARY KEY,
  user_id     INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role        TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS copilot_messages_user_idx ON copilot_messages(user_id, id);

CREATE TABLE IF NOT EXISTS audit_log (
  id          SERIAL PRIMARY KEY,
  admin_id    INT REFERENCES users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id   TEXT NOT NULL,
  details     JSONB NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
