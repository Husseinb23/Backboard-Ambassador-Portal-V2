import Shell from "@/components/Shell";
import { requireUser } from "@/lib/auth";
import { getDirectory } from "@/lib/data";
import DirectoryClient from "./DirectoryClient";

export default async function DirectoryPage() {
  const user = await requireUser();
  const people = await getDirectory();
  return (
    <Shell>
      <h1>Directory</h1>
      <p className="mu mt-2">Everyone in the program. Follow each other&apos;s channels and see who&apos;s on which campus.</p>
      <DirectoryClient people={people} me={user.id} />
    </Shell>
  );
}
