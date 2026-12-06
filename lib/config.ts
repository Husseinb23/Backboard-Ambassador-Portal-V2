import type { Theme } from "./types";

/* Presentation config shared by server and client. Program rules (points,
   tiers, rewards, challenges) live in the database, not here. */

export const THEMES: Record<Theme, {
  name: string; h: string; em?: string; p: string; lb: string; cal: string; st: string; lines: string[];
}> = {
  why: {
    name: "Why Not You?", h: "Why not", em: "you?",
    p: "Greatness is built, not given. Put in the work and make your next move count.",
    lb: "Chase greatness", cal: "Make things happen", st: "Earned, not given",
    lines: ["Aim high.", "See it. Believe it. Achieve it.", "Put in the work.", "Build something extraordinary.", "Chase greatness."],
  },
  academy: {
    name: "The Academy", h: "Advance the frontier.",
    p: "Question. Discover. Build. Knowledge into action.",
    lb: "The pursuit of excellence", cal: "Make things happen", st: "Discipline creates freedom",
    lines: ["Question. Discover. Build.", "Discipline creates freedom.", "The pursuit of excellence.", "Build with purpose."],
  },
  frontier: {
    name: "Northern Frontier", h: "Northern roots. Global ambition.",
    p: "From Ottawa to Silicon Valley. Play to win, every contribution counts.",
    lb: "Play to win", cal: "Make things happen", st: "Make your mark",
    lines: ["Built in the North.", "From Ottawa to Silicon Valley.", "Every contribution counts.", "Make your mark."],
  },
};

export const THEME_IDS = Object.keys(THEMES) as Theme[];

export const NAV: [string, [string, string][]][] = [
  ["Overview", [["/dashboard", "Dashboard"]]],
  ["Program", [["/submit", "Submit Work"], ["/challenges", "Challenges"], ["/calendar", "Calendar"], ["/referrals", "Referrals"], ["/store", "Store"]]],
  ["Community", [["/leaderboard", "Leaderboard"], ["/directory", "Directory"]]],
  ["Library", [["/opportunities", "Opportunities"], ["/resources", "Resources"]]],
  ["Personal", [["/profile", "Profile & Settings"]]],
];

export const CATEGORIES = ["Content", "Events", "Build", "Growth", "Feedback", "Other"];

/** Level/XP bar. DEMO scale: 1 XP = 1 approved point, 250 XP per level.
    Purely cosmetic; it never affects points, tiers or rewards. */
export const XP_PER_LEVEL = 250;

/** Achievement badges (cosmetic, award no points). */
export const BADGES: { name: string; rule: string; test: (approved: string[], lifetime: number) => boolean }[] = [
  { name: "First Contribution", rule: "Any approved submission", test: (a) => a.length > 0 },
  { name: "1,000 Points Earned", rule: "1,000 lifetime approved points", test: (_a, l) => l >= 1000 },
  { name: "5,000 Points Earned", rule: "5,000 lifetime approved points", test: (_a, l) => l >= 5000 },
  { name: "First API Project", rule: "Approved API project", test: (a) => a.includes("api-project") },
  { name: "Workshop Host", rule: "Approved workshop", test: (a) => a.includes("webinar") },
  { name: "Content Creator", rule: "3 approved content pieces", test: (a) => a.filter((x) => ["awareness", "educational", "tutorial", "shortform"].includes(x)).length >= 3 },
  { name: "Hackathon Champion", rule: "Approved hackathon win", test: (a) => a.includes("hackathon-win") },
];

export const fmt = (n: number) => n.toLocaleString("en-US");
