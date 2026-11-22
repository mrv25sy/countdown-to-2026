import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/store-client";
import { storeClient } from "@/lib/store-client";

const SY_PHONE = /^09\d{8}$/;
// Account phone numbers are unique; checkout phone entry is never checked here.
async function phoneTaken(phone: string, exclude?: string) {
  const { data, error } = await (storeClient.rpc as any)("phone_taken", { p_phone: phone.replace(/\D/g, ""), p_exclude: exclude ?? null });
  return !error && data === true;
}
import { GOVERNORATES } from "@/lib/cart";
import { StatusBadge, normStatus } from "@/lib/order-status";
import { CURRENCY } from "@/config";
import { useFavorites } from "@/components/site/FavoriteButton";
import { ProductCard } from "@/components/site/Sections";
import { getProduct, loadCatalog } from "@/data/products";
import { customerNumber } from "@/lib/coupons";

export const Route = createFileRoute("/account")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "My account — Vice" },
      { name: "description", content: "Sign in to Vice to save your delivery details and track all your orders." },
      { property: "og:title", content: "My account — Vice" },
      { property: "og:description", content: "Optional Vice account: saved details and order history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: CURRENCY, maximumFractionDigits: 0 }).format(n);
const input = "w-full border border-border bg-background px-3 py-2 text-sm text-foreground";

function AccountPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (!ready) return <div className="p-10 text-center text-muted-foreground">Loading…</div>;
  return (
    <main className="mx-auto max-w-2xl px-5 py-12">
      {session ? <Profile session={session} /> : <><AuthForm /><DeviceOrders /></>}
      <p className="mt-10 text-center text-sm text-muted-foreground">An account is optional — you can always order as a guest. <Link to="/" hash="drops" className="text-primary underline">Back to shop</Link></p>
    </main>
  );
}

const cleanUsername = (s: string) => s.toLowerCase().replace(/[^a-z0-9_.]/g, "").slice(0, 20);

function ChangePassword({ email }: { email: string }) {
  const [cur, setCur] = useState("");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [msg, setMsg] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("");
    if (a.length < 6) return setMsg("New password must be at least 6 characters.");
    if (a !== b) return setMsg("Passwords do not match.");
    setBusy(true);
    // Confirm the current password first so only the account owner can change it.
    const { error: authErr } = await supabase.auth.signInWithPassword({ email, password: cur });
    if (authErr) { setBusy(false); return setMsg("Current password is wrong."); }
    const { error } = await supabase.auth.updateUser({ password: a, current_password: cur } as any);
    setBusy(false);
    if (error) return setMsg(error.message);
    setCur(""); setA(""); setB(""); setMsg("Password updated ✓");
  };
  if (!open) return (
    <section className="flex items-center justify-between border border-border p-5">
      <h2 className="nav-link">Password</h2>
      <button type="button" onClick={() => { setOpen(true); setMsg(""); }} className="border border-border px-4 py-2 text-sm font-semibold uppercase hover:bg-muted">Change password</button>
    </section>
  );
  return (
    <form onSubmit={submit} className="space-y-3 border border-border p-5">
      <div className="flex items-center justify-between">
        <h2 className="nav-link">Change password</h2>
        <button type="button" onClick={() => { setOpen(false); setCur(""); setA(""); setB(""); }} className="text-sm text-muted-foreground underline">Cancel</button>
      </div>
      <input className={input} type="password" required placeholder="Current password" value={cur} onChange={(e) => setCur(e.target.value)} />
      <input className={input} type="password" required minLength={6} placeholder="New password" value={a} onChange={(e) => setA(e.target.value)} />
      <input className={input} type="password" required minLength={6} placeholder="Confirm new password" value={b} onChange={(e) => setB(e.target.value)} />
      <div className="flex items-center gap-3">
        <button disabled={busy} className="bg-primary px-5 py-2 font-semibold uppercase text-primary-foreground disabled:opacity-60">{busy ? "…" : "Update password"}</button>
        <span className="text-sm text-muted-foreground">{msg}</span>
      </div>
    </form>
  );
}

// Customers log in with phone + password; the store login needs an email, so a fixed address is built from the phone.
const phoneEmail = (phone: string) => `${phone.replace(/\D/g, "")}@phone.vice-store.com`;

function AuthForm() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [chosen, setChosen] = useState(false);
  const [login, setLogin] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthday, setBirthday] = useState("");
  const [gender, setGender] = useState<"" | "male" | "female">("");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const back = () => `${window.location.origin}/account`;
  const google = async () => {
    setMsg("");
    const { error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } });
    if (error) setMsg(/not enabled|unsupported/i.test(error.message) ? "Google sign-in isn't turned on yet." : error.message);
  };
  const forgot = async () => {
    const id = login.trim();
    if (!id.includes("@")) return setMsg("Type your email above, then tap Forgot password.");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(id, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    setMsg(error ? error.message : `We sent a reset link to ${id}.`);
  };
  const resend = async () => {
    setBusy(true);
    const { error } = await supabase.auth.resend({ type: "signup", email: sent, options: { emailRedirectTo: back() } });
    setBusy(false);
    setMsg(error ? error.message : "Sent again ✓ Check your inbox and spam folder.");
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg("");
    if (mode === "in") {
      const id = login.trim();
      if (!id.includes("@") && !SY_PHONE.test(id)) return setMsg("Enter your email, or your phone number (10 digits starting with 09).");
      setBusy(true);
      const { error } = await supabase.auth.signInWithPassword({ email: id.includes("@") ? id : phoneEmail(id), password: pw });
      setBusy(false);
      if (error) setMsg(/confirm/i.test(error.message) ? "Please confirm your email first — check your inbox." : "Wrong email/phone or password.");
      return;
    }
    const em = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return setMsg("Enter a valid email address.");
    if (!name.trim()) return setMsg("Enter your full name.");
    if (!SY_PHONE.test(phone)) return setMsg("Phone must be a Syrian mobile number: 10 digits starting with 09.");
    if (!birthday) return setMsg("Enter your birthday.");
    if (!gender) return setMsg("Choose male or female.");
    if (pw.length < 6) return setMsg("Password must be at least 6 characters.");
    if (pw !== pw2) return setMsg("Passwords do not match.");
    setBusy(true);
    if (await phoneTaken(phone)) { setBusy(false); return setMsg("This phone number already has an account. Sign in instead."); }
    const meta = { full_name: name.trim(), phone, gender, birthday };
    const { data, error } = await supabase.auth.signUp({ email: em, password: pw, options: { data: meta, emailRedirectTo: back() } });
    if (error) { setBusy(false); return setMsg(/already|registered|exists/i.test(error.message) ? "This email already has an account. Sign in instead." : error.message); }
    const session = data.session;
    if (session && data.user) {
      await storeClient.from("profiles").upsert({ id: data.user.id, full_name: meta.full_name, phone, updated_at: new Date().toISOString() }, { onConflict: "id" });
      void (supabase.rpc as any)("claim_orders", { tokens: [] });
    }
    setBusy(false);
    if (!session) setSent(em);
  };
  const googleBtn = (
    <button type="button" onClick={google} className="flex h-11 w-full items-center justify-center gap-2.5 rounded-sm border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F]">
      <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
      Continue with Google
    </button>
  );
  if (sent) return (
    <div className="space-y-4 border border-border p-6 text-center">
      <h1 className="font-display text-3xl font-bold uppercase">Check your email</h1>
      <p className="text-sm text-muted-foreground">We sent a confirmation link to <b className="text-foreground">{sent}</b>. Tap it to activate your account — you'll be signed in automatically.</p>
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      <div className="flex justify-center gap-3">
        <button type="button" disabled={busy} onClick={resend} className="border border-border px-4 py-2 text-sm font-semibold uppercase hover:bg-muted disabled:opacity-60">Resend email</button>
        <button type="button" onClick={() => { setSent(""); setMsg(""); }} className="px-4 py-2 text-sm text-primary underline">Change email</button>
      </div>
    </div>
  );
  if (!chosen) return (
    <div className="space-y-5 text-center">
      <h1 className="font-display text-4xl font-bold uppercase">Welcome</h1>
      <p className="text-sm text-muted-foreground">Sign in to see all your orders, or keep shopping as a guest.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" onClick={() => { setMode("in"); setChosen(true); }} className="border-2 border-primary bg-primary p-5 text-left text-primary-foreground transition hover:-translate-y-0.5">
          <span className="block text-lg font-bold uppercase">Sign in</span>
          <span className="mt-1 block text-xs opacity-80">Email, Google or phone</span>
        </button>
        <button type="button" onClick={() => { setMode("up"); setChosen(true); }} className="border-2 border-foreground p-5 text-left transition hover:-translate-y-0.5">
          <span className="block text-lg font-bold uppercase">Sign up</span>
          <span className="mt-1 block text-xs text-muted-foreground">Track orders, favourites</span>
        </button>
        <Link to="/" hash="drops" className="border-2 border-border p-5 text-left transition hover:-translate-y-0.5 hover:border-foreground">
          <span className="block text-lg font-bold uppercase">Not now</span>
          <span className="mt-1 block text-xs text-muted-foreground">Continue as guest</span>
        </Link>
      </div>
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-4 border border-border p-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold uppercase">{mode === "in" ? "Sign in" : "Create account"}</h1>
        <button type="button" onClick={() => { setChosen(false); setMsg(""); }} className="text-xs text-muted-foreground underline">← Options</button>
      </div>
      {googleBtn}
      <div className="flex items-center gap-3 text-xs uppercase tracking-[.2em] text-muted-foreground"><span className="h-px flex-1 bg-border" />or with email<span className="h-px flex-1 bg-border" /></div>
      {mode === "in" ? (
        <input className={input} required placeholder="Email or phone (09XXXXXXXX)" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value.trim())} />
      ) : (<>
        <input className={input} type="email" required placeholder="Email (you@gmail.com)" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
        <input className={input} required placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className={input} type="tel" required placeholder="Phone number (09XXXXXXXX)" inputMode="tel" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} />
        <label className="block text-xs uppercase tracking-[.2em] text-muted-foreground">Birthday
          <input className={`${input} mt-1`} type="date" required max={new Date().toISOString().slice(0, 10)} value={birthday} onChange={(e) => setBirthday(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {(["male", "female"] as const).map((g) => (
            <button key={g} type="button" onClick={() => setGender(g)} className={`h-11 border text-sm font-semibold uppercase ${gender === g ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{g === "male" ? "Male" : "Female"}</button>
          ))}
        </div>
      </>)}
      <input className={input} type="password" required minLength={6} placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} />
      {mode === "up" && <input className={input} type="password" required minLength={6} placeholder="Confirm password" value={pw2} onChange={(e) => setPw2(e.target.value)} />}
      {mode === "in" && <button type="button" onClick={forgot} className="text-xs text-muted-foreground underline">Forgot password?</button>}
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      <button disabled={busy} className="w-full bg-primary py-3 font-semibold uppercase text-primary-foreground disabled:opacity-60">{busy ? "…" : mode === "in" ? "Sign in" : "Create account"}</button>
      <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }} className="w-full text-sm text-primary underline">
        {mode === "in" ? "No account? Create one" : "Have an account? Sign in"}
      </button>
    </form>
  );
}

type Order = { order_code: string; status: string; total: number; created_at: string };

// Orders placed as a guest are remembered on this device; live status comes from the store.
function DeviceOrders() {
  const [list, setList] = useState<{ id: string; date: string; total: number; items: string[]; status: string; token?: string }[]>([]);
  const [live, setLive] = useState<Record<string, string>>({});
  useEffect(() => {
    let h: typeof list = [];
    try { h = JSON.parse(localStorage.getItem("vice-order-history") || "[]"); } catch { h = []; }
    if (!Array.isArray(h) || !h.length) return;
    setList(h);
    void (supabase.rpc as any)("order_statuses", { tokens: h.map((o) => o.token).filter(Boolean) }).then(({ data }: { data: { order_code: string; status: string }[] | null }) => {
      setLive(Object.fromEntries((data ?? []).map((r) => [r.order_code, r.status])));
    });
  }, []);
  if (!list.length) return null;
  return (
    <section className="mt-8 space-y-3">
      <h2 className="nav-link">Orders on this device</h2>
      <p className="text-xs text-muted-foreground">Orders you placed without an account. Open the cart → My orders for receipts and cancelling.</p>
      <ul className="divide-y divide-border border border-border">
        {list.map((o) => (
          <li key={o.id} className="flex items-center justify-between p-3 text-sm">
            <div><p className="font-semibold">{o.id}</p><p className="text-muted-foreground">{o.date} · {money(Number(o.total))}</p></div>
            <StatusBadge s={normStatus(live[o.id] ?? o.status ?? "Pending")} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Favorites() {
  const { ids } = useFavorites();
  const [, setTick] = useState(0);
  useEffect(() => { void loadCatalog().then(() => setTick((t) => t + 1)); }, []);
  const list = [...ids].map((id) => getProduct(id)).filter((x): x is NonNullable<typeof x> => !!x);
  return (
    <section className="space-y-3">
      <h2 className="nav-link">My favourites {list.length > 0 && <span className="text-muted-foreground">({list.length})</span>}</h2>
      {list.length === 0 ? <p className="text-sm text-muted-foreground">Tap the heart on any piece to save it here.</p> : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{list.map((x) => <ProductCard key={x.id} p={x} />)}</div>
      )}
    </section>
  );
}

function Profile({ session }: { session: Session }) {
  const uid = session.user.id;
  const [p, setP] = useState({ full_name: "", phone: "", governorate: "", address: "", avatar_url: "" });
  const [orders, setOrders] = useState<Order[]>([]);
  const [saved, setSaved] = useState("");
  const [uploading, setUploading] = useState(false);
  const load = async () => {
    const [{ data: prof }, { data: ord }, { data: u }] = await Promise.all([
      storeClient.from("profiles").select("*").eq("id", uid).maybeSingle(),
      storeClient.from("orders").select("order_code,status,total,created_at").eq("user_id", uid).order("created_at", { ascending: false }),
      supabase.auth.getUser(),
    ]);
    // Account details are also kept on the sign-in account itself, so they survive even if the profile row can't be written.
    const meta = (u?.user?.user_metadata ?? session.user.user_metadata ?? {}) as Record<string, string | undefined>;
    const pr = (prof ?? {}) as Record<string, string | null | undefined>;
    const pick = (k: string) => pr[k] || meta[k] || "";
    setP({ full_name: pick("full_name"), phone: pick("phone"), governorate: pick("governorate"), address: pick("address"), avatar_url: pick("avatar_url") });
    setOrders(ord ?? []);
  };
  useEffect(() => { void load(); }, [uid]);
  const save = async (next = p, quiet = false) => {
    const ph = next.phone.replace(/\D/g, "");
    if (ph && !SY_PHONE.test(ph)) { setSaved("Phone must be 10 digits starting with 09."); return; }
    if (ph && (await phoneTaken(ph, uid))) { setSaved("This phone number is already linked to another account."); return; }
    const clean = { full_name: next.full_name.trim(), phone: ph, governorate: next.governorate, address: next.address.trim(), avatar_url: next.avatar_url };
    const { error: metaErr } = await supabase.auth.updateUser({ data: clean });
    const row = { id: uid, full_name: clean.full_name || null, phone: clean.phone || null, governorate: clean.governorate || null, address: clean.address || null, updated_at: new Date().toISOString() };
    let { error } = await storeClient.from("profiles").upsert({ ...row, avatar_url: clean.avatar_url || null }, { onConflict: "id" });
    if (error) ({ error } = await storeClient.from("profiles").upsert(row, { onConflict: "id" }));
    if (error) ({ error } = await storeClient.from("profiles").upsert({ id: uid, full_name: row.full_name, phone: row.phone }, { onConflict: "id" }));
    // A newly saved phone number pulls in any earlier guest orders placed with it.
    let tokens: string[] = [];
    try { tokens = (JSON.parse(localStorage.getItem("vice-order-history") || "[]") as { token?: string }[]).map((o) => o.token).filter((t): t is string => !!t); } catch { tokens = []; }
    await (storeClient.rpc as any)("claim_orders", { tokens }).then(() => load(), () => {});
    if (quiet) return;
    const failed = metaErr && error;
    setSaved(failed ? `Couldn't save: ${(error ?? metaErr)!.message}` : "Saved ✓");
    setTimeout(() => setSaved(""), failed ? 6000 : 2000);
  };
  const uploadAvatar = async (file: File) => {
    if (!file.type.startsWith("image/")) return setSaved("Please choose an image.");
    if (file.size > 5 * 1024 * 1024) return setSaved("Photo must be under 5MB.");
    setUploading(true);
    const path = `avatars/${uid}/${Date.now()}.${file.name.split(".").pop() || "jpg"}`;
    const { error } = await supabase.storage.from("product-images").upload(path, file, { upsert: true });
    if (error) { setUploading(false); return setSaved("Upload failed: " + error.message); }
    const { data } = await supabase.storage.from("product-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
    setUploading(false);
    if (!data?.signedUrl) return setSaved("Upload failed, try again.");
    const next = { ...p, avatar_url: data.signedUrl };
    setP(next);
    await save(next);
  };
  const initials = (p.full_name || session.user.email || "?").slice(0, 1).toUpperCase();
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold uppercase">My profile</h1>
        <button onClick={() => supabase.auth.signOut()} className="text-sm text-primary underline">Sign out</button>
      </div>
      <section className="flex items-center gap-5 border border-border p-5">
        <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-2xl font-bold">
          {p.avatar_url ? <img src={p.avatar_url} alt="Profile photo" className="h-full w-full object-cover" /> : initials}
        </div>
        <div className="min-w-0">
          <p className="truncate font-semibold">{p.full_name || "Your name"} <span className="ml-1 bg-primary px-1.5 py-0.5 font-mono text-[11px] text-primary-foreground">#{customerNumber(uid)}</span></p>
          <p className="truncate text-sm text-muted-foreground">{session.user.email?.endsWith("@phone.vice-store.com") ? session.user.email.split("@")[0] : session.user.email}</p>
          <p className="text-xs text-muted-foreground">Your customer number — share it with us for personal offers.</p>
          <label className="mt-2 inline-block cursor-pointer text-sm text-primary underline">
            {uploading ? "Uploading…" : p.avatar_url ? "Change photo" : "Add photo"}
            <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadAvatar(f); e.target.value = ""; }} />
          </label>
        </div>
      </section>
      <section className="space-y-3 border border-border p-5">
        <h2 className="nav-link">My details</h2>
        <input className={input} placeholder="Full name" value={p.full_name} onChange={(e) => setP({ ...p, full_name: e.target.value })} />
        <input className={input} type="tel" inputMode="tel" maxLength={10} placeholder="09XXXXXXXX" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} />
        <select className={input} value={p.governorate} onChange={(e) => setP({ ...p, governorate: e.target.value })}>
          <option value="">Governorate</option>
          {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <textarea className={input} rows={3} placeholder="Address" value={p.address} onChange={(e) => setP({ ...p, address: e.target.value })} />
        <p className="text-xs text-muted-foreground">For your safety, the address isn't filled in automatically at checkout — you type it for each order.</p>
        <div className="flex items-center gap-3">
          <button onClick={() => save()} className="bg-primary px-5 py-2 font-semibold uppercase text-primary-foreground">Save</button>
          <span className="text-sm text-muted-foreground">{saved}</span>
        </div>
      </section>
      <ChangePassword email={session.user.email ?? ""} />
      <Favorites />
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="nav-link">My orders</h2>
          <button onClick={load} className="text-sm text-primary underline">↻ Refresh</button>
        </div>
        {orders.length === 0 ? <p className="text-sm text-muted-foreground">No orders on this account yet. Orders you place while signed in show here.</p> : (
          <ul className="divide-y divide-border border border-border">
            {orders.map((o) => (
              <li key={o.order_code} className="flex items-center justify-between p-3 text-sm">
                <div><p className="font-semibold">{o.order_code}</p><p className="text-muted-foreground">{new Date(o.created_at).toLocaleDateString()} · {money(Number(o.total))}</p></div>
                <StatusBadge s={normStatus(o.status)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
