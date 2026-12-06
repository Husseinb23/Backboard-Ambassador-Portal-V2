import "./env.mjs";
import { readFileSync } from "node:fs";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  if (process.argv.includes("--reset")) {
    console.log("Resetting database (drops every table in schema public)...");
    await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  }
  await client.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("Schema is up to date.");
} finally {
  await client.end();
}
