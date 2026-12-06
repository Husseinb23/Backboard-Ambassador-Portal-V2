import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getUser()) redirect("/dashboard");
  const demo = process.env.DEMO_MODE === "true";
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <div className="hero why mb-6">
        <b className="block pb-2" style={{ fontFamily: "var(--hf)" }}>backboard.io · Ambassadors</b>
        <h1>Why not <em>you?</em></h1>
      </div>
      <LoginForm />
      {demo && (
        <div className="card mt-4">
          <span className="tag demo">Demo</span>
          <p className="mu mt-2">
            Demo accounts from <code>npm run db:seed</code>: <b>ambassador@demo.local</b> and <b>admin@demo.local</b>.
            Passwords are the <code>SEED_*_PASSWORD</code> values in your <code>.env.local</code>.
          </p>
        </div>
      )}
    </main>
  );
}
