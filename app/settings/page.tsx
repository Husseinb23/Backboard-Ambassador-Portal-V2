import { redirect } from "next/navigation";

// Profile and settings live on one page, as in the prototype.
export default function SettingsPage() {
  redirect("/profile");
}
