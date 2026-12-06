import Shell from "@/components/Shell";
import { requireUser } from "@/lib/auth";
import { THEMES } from "@/lib/config";
import { getEvents } from "@/lib/data";
import CalendarClient from "./CalendarClient";

export default async function CalendarPage() {
  const user = await requireUser();
  const events = await getEvents(user.id);
  return (
    <Shell>
      <CalendarClient events={events} plannerTitle={THEMES[user.theme].cal} />
    </Shell>
  );
}
