import Shell from "@/components/Shell";
import { requireUser } from "@/lib/auth";
import { getActivities, getSubmissions } from "@/lib/data";
import { getBalances } from "@/lib/points";
import SubmitClient from "./SubmitClient";

export default async function SubmitPage({ searchParams }: { searchParams: { a?: string } }) {
  const user = await requireUser();
  const [activities, submissions, b] = await Promise.all([getActivities(), getSubmissions(user.id), getBalances(user.id)]);
  return (
    <Shell>
      <h1>Put in the work.</h1>
      <p className="mu mb-4 mt-2">Posts, events, builds, feedback. Attach proof; points land once a reviewer approves.</p>
      <SubmitClient activities={activities} submissions={submissions} spendable={b.spendable} initial={searchParams.a} />
    </Shell>
  );
}
