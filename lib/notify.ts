import "server-only";
import { q, type Db, pool } from "./db";

/** Notifications are only created by real application events on the server. */
export async function notify(userId: number, message: string, db: Db = pool) {
  await q("INSERT INTO notifications (user_id, message) VALUES ($1,$2)", [userId, message], db);
}
