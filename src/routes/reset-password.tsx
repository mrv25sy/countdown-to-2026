import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/lib/store-client";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Reset password — Vice" },
      { name: "description", content: "Choose a new password for your Vice account." },
      { property: "og:title", content: "Reset password — Vice" },
      { property: "og:description", content: "Set a new password for your Vice account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (a.length < 6) return setMsg("Password must be at least 6 characters.");
    if (a !== b) return setMsg("Passwords do not match.");
    const { error } = await supabase.auth.updateUser({ password: a });
    if (error) return setMsg(/session|missing/i.test(error.message) ? "This link has expired. Request a new one from the sign-in page." : error.message);
    setDone(true);
  };
  const input = "w-full border border-border bg-background px-3 py-2 text-sm text-foreground";
  return (
    <main className="mx-auto max-w-md px-5 py-12">
      {done ? (
        <div className="space-y-4 text-center">
          <h1 className="font-display text-3xl font-bold uppercase">Password updated</h1>
          <Link to="/account" className="text-primary underline">Go to my account</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4 border border-border p-6">
          <h1 className="font-display text-3xl font-bold uppercase">New password</h1>
          <input className={input} type="password" required minLength={6} placeholder="New password" value={a} onChange={(e) => setA(e.target.value)} />
          <input className={input} type="password" required minLength={6} placeholder="Confirm new password" value={b} onChange={(e) => setB(e.target.value)} />
          {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
          <button className="w-full bg-primary py-3 font-semibold uppercase text-primary-foreground">Save password</button>
        </form>
      )}
    </main>
  );
}
