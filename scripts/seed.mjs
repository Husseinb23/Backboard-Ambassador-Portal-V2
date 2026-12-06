// Seeds program rules (from the original portal) and clearly labeled DEMO data.
import "./env.mjs";
import { randomBytes, scryptSync } from "node:crypto";
import pg from "pg";

const hash = (pw) => {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString("hex")}`;
};
const code = () => randomBytes(4).toString("hex").toUpperCase();
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

const { rows } = await db.query("SELECT count(*)::int AS n FROM users");
if (rows[0].n > 0) {
  console.log("Database already has users; skipping seed. Use `npm run db:reset` to start over.");
  await db.end();
  process.exit(0);
}

await db.query("BEGIN");
try {
  /* ---------- Program rules, taken from the original portal ---------- */
  // Tier names/order are official. Only the entry tier has a threshold (everyone
  // starts as Rookie); the rest stay NULL until an admin configures them.
  for (const [rank, name, min] of [[0, "Rookie", 0], [1, "Builder", null], [2, "Captain", null], [3, "Legend", null]]) {
    await db.query("INSERT INTO tiers (rank, name, min_points) VALUES ($1,$2,$3)", [rank, name, min]);
  }

  const acts = [
    ["awareness", "Content", "Awareness post", "X, LinkedIn, TikTok, or IG post about Backboard", 50],
    ["educational", "Content", "Educational post or thread", "Project build or how-to showing real Backboard usage", 150],
    ["tutorial", "Content", "Tutorial blog or YouTube video", "Original work: 3+ min video or 800+ words", 250],
    ["shortform", "Content", "Short-form video demo", "Reel, TikTok, or Short: screen recording or talking head", 100],
    ["club-demo", "Events", "Campus club demo", "Demo at a club meeting with 10+ attendees", 300],
    ["hackathon-rep", "Events", "Hackathon representation", "Table, stickers, live demos", 400],
    ["webinar", "Events", "Webinar or workshop", "15+ live attendees", 500],
    ["hackathon-sponsor", "Events", "Hackathon sponsor / prize track", "Signed or confirmed by organizers", 750],
    ["api-project", "Build", "Ship a project on the API", "Public repo + short writeup", 300],
    ["hackathon-win", "Build", "Hackathon win using Backboard", "Any placement or category prize", 1000],
    ["club-partnership", "Growth", "Campus club partnership", "Club posts or co-hosts with Backboard", 200],
    ["feedback", "Feedback", "Bug report or product feedback", "Counts once accepted by the team", 50],
    ["other", "Other", "Something else", "Describe the work. An admin sets the points", null],
  ];
  for (const [i, a] of acts.entries()) {
    await db.query("INSERT INTO activity_types (id, category, title, description, points, sort) VALUES ($1,$2,$3,$4,$5,$6)", [...a, i]);
  }
  const pts = Object.fromEntries(acts.map((a) => [a[0], a[4]]));

  await db.query(
    `INSERT INTO challenges (id, title, description, points, due_date, effort) VALUES
     ('cli-star-fork','CLI Star and Fork','Star and fork our CLI, Nash and other open-source Backboard projects. Feel free to contribute and open PRs.',25,NULL,'~10 min'),
     ('portal-redesign','Portal Redesign','Open competition: redesign the portal for the ambassador program. The winner will be considered to replace the current design. Must be open source and keep all functionality.',500,'2026-09-11','Multi-day')`
  );

  const rewards = [
    ["founders", "30 min 1:1 with founders (Jon and Rob)", 800, 1, "3/month each"],
    ["hoodie", "Backboard.io Hoodie", 1200, 1, "1/semester each"],
    ["club-credit", "$75 credit toward club budget (pizza, room, etc.)", 2000, 2, "Event must be approved; must go towards growth, not prizes"],
    ["conference", "Conference ticket of your choice + $300 travel stipend", 5000, 3, "1/semester each; max 2 ambassadors per semester"],
  ];
  for (const [i, r] of rewards.entries()) {
    await db.query("INSERT INTO rewards (id, title, cost, tier_rank, limit_note, sort) VALUES ($1,$2,$3,$4,$5,$6)", [...r, i]);
  }

  const resources = [
    ["Launch Assets", "Brand", "GIF for LinkedIn, Seif's post to use as a starting point", null],
    ["Backboard.io Assets", "Branding", "Backboard.io logos, assets, banners, etc.", null],
    ["Backboard website", "Docs", "Official Backboard site", "https://backboard.io"],
    ["Backboard API documentation", "Docs", "Assistants, threads, memory, documents and tools", "https://docs.backboard.io"],
    ["Backboard Studio & API", "Studio", "Pick Studio or the Stateful API and build", "https://backboard.io/products/api"],
  ];
  for (const [i, r] of resources.entries()) {
    await db.query("INSERT INTO resources (title, category, description, url, sort) VALUES ($1,$2,$3,$4,$5)", [...r, i]);
  }
  // No opportunities are seeded: the Winter 2027 co-op is published by an admin
  // only once its official listing and application URL are verified.

  /* ---------- DEMO accounts and activity (fictional) ---------- */
  const user = async (email, name, role, university, bio, pw) =>
    (
      await db.query(
        `INSERT INTO users (email, name, password_hash, role, university, bio, referral_code, goal_reward_id, is_demo)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'conference',TRUE) RETURNING id`,
        [email, name, hash(pw), role, university, bio, code()]
      )
    ).rows[0].id;

  const adminPw = process.env.SEED_ADMIN_PASSWORD || "demo-admin-2026";
  const ambPw = process.env.SEED_AMBASSADOR_PASSWORD || "demo-ambassador-2026";
  const admin = await user("admin@demo.local", "Demo Admin", "admin", "Backboard (demo)", "Demo reviewer account.", adminPw);
  const me = await user("ambassador@demo.local", "Demo Ambassador", "ambassador", "Your University (demo)", "Demo ambassador account.", ambPw);
  const others = {
    "Stan R.": ["Demo University A", "Ships API projects.", ["hackathon-win", "hackathon-sponsor", "webinar", "webinar", "hackathon-rep", "api-project", "club-demo", "tutorial", "club-partnership", "educational", "shortform", "awareness"]],
    "Alex M.": ["Demo College B", "Workshops and clubs.", ["hackathon-win", "hackathon-sponsor", "webinar", "hackathon-rep", "api-project", "api-project", "club-demo", "tutorial"]],
    "Adam K.": ["Demo University C", "Hackathon regular.", ["hackathon-sponsor", "webinar", "hackathon-rep", "api-project", "club-demo", "tutorial", "club-partnership", "educational", "awareness"]],
    "Omar L.": ["Demo College D", "Writes tutorials.", ["club-demo", "tutorial", "educational", "shortform", "awareness", "awareness", "feedback"]],
  };

  const approve = async (uid, activity, day) => {
    const s = await db.query(
      `INSERT INTO submissions (user_id, activity_id, proof_url, notes, suggested_points, status, awarded_points, reviewer_id, created_at, reviewed_at)
       VALUES ($1,$2,'https://example.com/demo-proof','Demo submission',$3,'approved',$3,$4,$5,$5) RETURNING id`,
      [uid, activity, pts[activity], admin, daysAgo(day)]
    );
    await db.query(
      `INSERT INTO ledger (user_id, amount, kind, source_type, source_id, note, created_by, created_at)
       VALUES ($1,$2,'award','submission',$3,'Demo award',$4,$5)`,
      [uid, pts[activity], s.rows[0].id, admin, daysAgo(day)]
    );
  };

  for (const [name, [uni, bio, list]] of Object.entries(others)) {
    const slug = name.toLowerCase().replace(/[^a-z]/g, "");
    const id = await user(`${slug}@demo.local`, name, "ambassador", uni, bio, randomBytes(12).toString("hex"));
    for (const [i, a] of list.entries()) await approve(id, a, 2 + i * 6);
  }
  // Demo Ambassador: 1,150 approved points + one pending "Something else".
  for (const [i, a] of ["hackathon-rep", "club-demo", "tutorial", "educational", "awareness"].entries()) await approve(me, a, 3 + i * 9);
  await db.query(
    `INSERT INTO submissions (user_id, activity_id, proof_url, notes, suggested_points, status)
     VALUES ($1,'other','https://example.com/demo-proof','Demo: tournament organizing',NULL,'pending')`,
    [me]
  );

  await db.query(
    `INSERT INTO events (title, event_date, location, created_by, status, is_demo) VALUES
     ('Sheridan Datathon 2026','2026-11-07','Oakville, in person',$1,'approved',TRUE),
     ('HackCamp','2026-11-07','Online',$1,'approved',TRUE)`,
    [admin]
  );
  await db.query("INSERT INTO notifications (user_id, message) VALUES ($1,'Welcome. Points only land after a reviewer approves.')", [me]);

  await db.query("COMMIT");
  console.log("Seeded program rules and DEMO data.");
  console.log(`  Admin (demo):      admin@demo.local / ${adminPw}`);
  console.log(`  Ambassador (demo): ambassador@demo.local / ${ambPw}`);
} catch (e) {
  await db.query("ROLLBACK");
  throw e;
} finally {
  await db.end();
}
