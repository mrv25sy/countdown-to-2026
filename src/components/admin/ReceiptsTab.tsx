import { useEffect, useState } from "react";
import { supabase } from "@/lib/store-client";
import { CURRENCY } from "@/config";
import { StatusBadge, normStatus } from "@/lib/order-status";

// Admin-only: the orders table only returns rows to the store admin (RLS "admin reads orders"),
// so this gallery shows nothing to anyone else even if the component were reached.
type Row = { id: string; order_code: string; name: string; phone: string; total: number; status: string; created_at: string; items: unknown };
type Receipt = Row & { image: string };

const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: CURRENCY, maximumFractionDigits: 0 }).format(n);
const FILTERS = ["All", "Pending", "Confirmed"] as const;

export function ReceiptsTab() {
  const [list, setList] = useState<Receipt[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = async () => {
    setBusy(true); setErr("");
    const { data, error } = await supabase.from("orders").select("id,order_code,name,phone,total,status,created_at,items").order("created_at", { ascending: false });
    setBusy(false);
    if (error) return setErr("Couldn't load receipts. Try again.");
    const out: Receipt[] = [];
    for (const r of (data ?? []) as Row[]) {
      const items = Array.isArray(r.items) ? (r.items as { kind?: string; image?: string }[]) : [];
      const image = items.find((x) => x?.kind === "receipt")?.image;
      if (image) out.push({ ...r, image });
    }
    setList(out);
  };
  useEffect(() => { load(); }, []);

  const confirm = async (r: Receipt) => {
    const { data, error } = await supabase.from("orders").update({ status: "Confirmed" }).eq("id", r.id).not("status", "ilike", "canceled").select("id");
    if (error || !data?.length) { alert(error ? error.message : `Order ${r.order_code} was canceled by the customer.`); return load(); }
    setList((l) => l.map((x) => (x.id === r.id ? { ...x, status: "Confirmed" } : x)));
    setOpen((o) => (o?.id === r.id ? { ...o, status: "Confirmed" } : o));
  };

  const term = q.trim().toLowerCase();
  const shown = list.filter((r) => (filter === "All" || normStatus(r.status) === filter) && (!term || [r.order_code, r.name, r.phone].some((v) => (v ?? "").toLowerCase().includes(term))));
  const total = shown.reduce((s, r) => s + Number(r.total || 0), 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:flex sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold uppercase">Payment receipts</h2>
          <p className="text-sm text-muted-foreground">{shown.length} receipts · {money(total)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order, name, phone" className="h-10 min-w-0 flex-1 border border-border bg-background px-3 text-sm outline-none focus:border-primary sm:w-60" />
          <button onClick={load} disabled={busy} className="h-10 border border-border px-4 text-xs font-semibold uppercase hover:bg-muted disabled:opacity-50">{busy ? "Loading…" : "↻ Refresh"}</button>
        </div>
      </div>
      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`border px-3 py-1.5 text-xs font-semibold uppercase ${filter === f ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}>{f}</button>
        ))}
      </div>
      {err && <p className="text-sm text-destructive">{err}</p>}
      {!busy && !err && shown.length === 0 && <p className="text-sm text-muted-foreground">No receipts yet.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((r) => (
          <article key={r.id} className="flex flex-col overflow-hidden border border-border bg-background">
            <button onClick={() => setOpen(r)} className="aspect-[3/4] w-full overflow-hidden bg-muted" aria-label={`Open receipt ${r.order_code}`}>
              <img src={r.image} alt={`Payment receipt ${r.order_code}`} loading="lazy" className="h-full w-full object-cover transition-transform hover:scale-105" />
            </button>
            <div className="flex flex-1 flex-col gap-1 p-3 text-sm">
              <div className="flex items-center justify-between gap-2"><span className="truncate font-bold">{r.order_code}</span><StatusBadge s={normStatus(r.status)} /></div>
              <p className="truncate">{r.name}</p>
              <p className="truncate text-xs text-muted-foreground">{r.phone}</p>
              <p className="font-semibold tabular-nums">{money(Number(r.total))}</p>
              <p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</p>
              {normStatus(r.status) === "Pending" && <button onClick={() => confirm(r)} className="mt-auto bg-success px-3 py-2 text-xs font-semibold uppercase text-success-foreground hover:opacity-90">Confirm payment</button>}
            </div>
          </article>
        ))}
      </div>
      {open && (
        <div role="dialog" aria-label={`Receipt ${open.order_code}`} className="fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3 bg-black/85 p-4" onClick={() => setOpen(null)}>
          <img src={open.image} alt={`Payment receipt ${open.order_code}`} className="max-h-[80vh] max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
          <div className="flex flex-wrap items-center justify-center gap-3 text-sm text-white" onClick={(e) => e.stopPropagation()}>
            <span className="font-bold">{open.order_code}</span><span>{open.name}</span><span>{money(Number(open.total))}</span>
            <a href={open.image} download={`receipt-${open.order_code.replace("#", "")}.jpg`} className="border border-white/40 px-3 py-1.5 text-xs font-semibold uppercase hover:bg-white/10">Download</a>
            {normStatus(open.status) === "Pending" && <button onClick={() => confirm(open)} className="bg-success px-3 py-1.5 text-xs font-semibold uppercase text-success-foreground">Confirm payment</button>}
            <button onClick={() => setOpen(null)} className="border border-white/40 px-3 py-1.5 text-xs font-semibold uppercase hover:bg-white/10">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
