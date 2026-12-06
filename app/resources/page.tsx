import Shell from "@/components/Shell";
import { requireUser } from "@/lib/auth";
import { getResources } from "@/lib/data";
import ResourcesClient from "./ResourcesClient";

export default async function ResourcesPage() {
  await requireUser(); // ambassadors only
  const resources = await getResources();
  return (
    <Shell>
      <h1>Unlimited freedom.</h1>
      <p className="mu mt-2">Brand assets, guides, and links. Ambassadors only.</p>
      <ResourcesClient resources={resources} />
    </Shell>
  );
}
