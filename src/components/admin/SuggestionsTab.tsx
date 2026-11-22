import { useEffect, useState } from "react";
import { finalPrice, getProduct, products } from "@/data/products";
import { loadSuggestions, saveSuggestions, suggestions, useSuggestionsVersion, type Suggestion } from "@/data/suggestions";

const input = "h-10 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary";
const label = "nav-link mb-1 block";
const blank = (): Suggestion => ({ id: "", triggerIds: [], productId: "", title: "Complete the fit", text: "", price: null, active: true });

export function SuggestionsTab() {
  useSuggestionsVersion();
  useEffect(() => { void loadSuggestions(); }, []);
  const list = suggestions;
  const [f, setF] = useState<Suggestion>(blank());
  const [msg, setMsg] = useState("");
  const persist = async (next: Suggestion[]) => { const e = await saveSuggestions(next); setMsg(e ? "Couldn't save: " + e : "Saved ✓"); };
  const set = <K extends keyof Suggestion>(k: K, v: Suggestion[K]) => setF((x) => ({ ...x, [k]: v }));
  const toggleTrigger = (id: string) => set("triggerIds", f.triggerIds.includes(id) ? f.triggerIds.filter((x) => x !== id) : [...f.triggerIds, id]);
  const save = () => {
    if (!f.triggerIds.length) return setMsg("Pick at least one trigger product.");
    if (!f.productId) return setMsg("Pick the suggested product.");
    if (f.triggerIds.includes(f.productId)) return setMsg("The suggested product can't also be a trigger.");
    if (f.price != null && !(f.price > 0)) return setMsg("Special price must be more than 0.");
    const s: Suggestion = { ...f, id: f.id || crypto.randomUUID().slice(0, 8), title: f.title?.trim() || "Complete the fit", text: f.text?.trim() || "" };
    void persist(f.id ? list.map((x) => (x.id === f.id ? s : x)) : [s, ...list]);
    setF(blank());
  };

  return (
    <div className="space-y-8">
      <div className="space-y-4 border border-border p-4 sm:p-5">
        <h2 className="nav-link">{f.id ? "Edit suggestion" : "New suggestion"}</h2>
        <div>
          <span className={label}>Show when any of these is in the cart</span>
          <div className="flex flex-wrap gap-2">
            {products.map((p) => (
              <button key={p.id} type="button" onClick={() => toggleTrigger(p.id)}
                className={`border px-3 py-1.5 text-xs uppercase ${f.triggerIds.includes(p.id) ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{p.name}</button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><span className={label}>Suggested product</span>
            <select className={input} value={f.productId} onChange={(e) => set("productId", e.target.value)}>
              <option value="">Choose…</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.name} — ${finalPrice(p)}</option>)}
            </select></div>
          <div><span className={label}>Special price (USD, optional)</span>
            <input className={input} type="number" min={0} placeholder="Empty = normal price" value={f.price ?? ""} onChange={(e) => set("price", e.target.value ? Number(e.target.value) : null)} /></div>
          <div><span className={label}>Headline</span><input className={input} value={f.title ?? ""} onChange={(e) => set("title", e.target.value)} /></div>
          <div><span className={label}>Text</span><input className={input} placeholder="Pairs perfectly with this hoodie" value={f.text ?? ""} onChange={(e) => set("text", e.target.value)} /></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} /> Active</label>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-primary h-10" onClick={save}>{f.id ? "Save changes" : "Add suggestion"}</button>
          {f.id && <button className="btn btn-ghost h-10" onClick={() => setF(blank())}>Cancel</button>}
          {msg && <span className="text-sm text-muted-foreground">{msg}</span>}
        </div>
      </div>

      <div className="space-y-3">
        {!list.length && <p className="text-sm text-muted-foreground">No suggestions yet.</p>}
        {list.map((s) => {
          const p = getProduct(s.productId);
          const normal = p ? finalPrice(p) : 0;
          return (
            <div key={s.id} className={`flex flex-wrap items-center gap-3 border border-border p-3 ${s.active ? "" : "opacity-60"}`}>
              {p?.images[0] && <img src={p.images[0]} alt={p.name} className="h-16 w-12 object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium uppercase">{s.title} → {p?.name ?? "Missing product"}</p>
                <p className="text-xs text-muted-foreground">When cart has: {s.triggerIds.map((t) => getProduct(t)?.name ?? t).join(", ")}</p>
                <p className="text-xs">{s.price != null && s.price < normal ? <><b>${s.price}</b> <s className="text-muted-foreground">${normal}</s></> : <>Normal price ${normal}</>}{!s.active && " · Off"}</p>
              </div>
              <button className="btn btn-ghost h-9" onClick={() => void persist(list.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)))}>{s.active ? "Turn off" : "Turn on"}</button>
              <button className="btn btn-ghost h-9" onClick={() => { setF({ ...s }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>
              <button className="btn btn-ghost h-9" onClick={() => { if (confirm("Delete this suggestion?")) void persist(list.filter((x) => x.id !== s.id)); }}>Delete</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
