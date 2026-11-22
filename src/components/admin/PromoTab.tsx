import { useEffect, useState } from "react";
import { defaultPopup, defaultTicker, loadExtras, POPUP_KEY, saveExtra, TICKER_KEY, type Popup, type PopupPos, type PopupSize, type Ticker } from "@/lib/site-extras";
import { fileToCompactDataUrl } from "@/lib/store-settings";
import { defaultStoreInfo, loadStoreInfo, STORE_INFO_KEY, type StoreInfo } from "@/lib/store-info";

const input = "h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary";
const label = "nav-link mb-1 block";

export function PromoTab() {
  const [t, setT] = useState<Ticker>(defaultTicker);
  const [p, setP] = useState<Popup>(defaultPopup);
  const [si, setSi] = useState<StoreInfo>(defaultStoreInfo);
  const [msg, setMsg] = useState("");
  useEffect(() => { void loadStoreInfo().then(setSi); }, []);
  const upI = (i: number, k: "title" | "text", v: string) => setSi((x) => ({ ...x, items: x.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }));
  useEffect(() => { loadExtras().then((v) => { setT(v.ticker); setP(v.popup); }); }, []);
  const save = async (key: string, v: unknown) => { setMsg("Saving…"); const e = await saveExtra(key, v); setMsg(e ? `Couldn't save: ${e}` : "Saved ✓"); };
  const upP = <K extends keyof Popup>(k: K, v: Popup[K]) => setP((x) => ({ ...x, [k]: v }));

  return (
    <div className="space-y-10">
      {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
      <section className="glass space-y-4 border border-border p-5">
        <h2 className="font-display text-2xl font-semibold uppercase">Moving top bar</h2>
        {t.items.map((it, i) => (
          <div key={i} className="flex gap-2">
            <input className={input} value={it} onChange={(e) => setT({ ...t, items: t.items.map((x, j) => (j === i ? e.target.value : x)) })} />
            <button className="btn btn-ghost h-11 shrink-0" onClick={() => setT({ ...t, items: t.items.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        <button className="btn btn-ghost h-9 text-[10px]" onClick={() => setT({ ...t, items: [...t.items, ""] })}>+ Add text</button>
        <div>
          <label className={label}>Speed — {t.speed}s per loop (lower = faster)</label>
          <input type="range" min={6} max={80} value={t.speed} onChange={(e) => setT({ ...t, speed: Number(e.target.value) })} className="w-full accent-[var(--primary)]" />
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={t.hidden} onChange={(e) => setT({ ...t, hidden: e.target.checked })} /> Hide the bar</label>
        <button className="btn btn-primary" onClick={() => save(TICKER_KEY, t)}>Save bar</button>
      </section>

      <section className="glass space-y-4 border border-border p-5">
        <h2 className="font-display text-2xl font-semibold uppercase">Popup offer</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.enabled} onChange={(e) => upP("enabled", e.target.checked)} /> Show popup on the website</label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className={label}>Small title</label><input className={input} value={p.eyebrow} onChange={(e) => upP("eyebrow", e.target.value)} /></div>
          <div><label className={label}>Big title</label><input className={input} value={p.headline} onChange={(e) => upP("headline", e.target.value)} /></div>
          <div className="sm:col-span-2"><label className={label}>Text</label><input className={input} value={p.text} onChange={(e) => upP("text", e.target.value)} /></div>
          <div><label className={label}>Coupon code (optional)</label><input className={input} value={p.coupon} onChange={(e) => upP("coupon", e.target.value.toUpperCase())} /></div>
          <div><label className={label}>Button text</label><input className={input} value={p.button} onChange={(e) => upP("button", e.target.value)} /></div>
          <div><label className={label}>Show after (seconds)</label><input className={input} type="number" min={0} value={p.delay} onChange={(e) => upP("delay", Number(e.target.value))} /></div>
          <div><label className={label}>Popup position</label>
            <select className={input} value={p.position ?? "center"} onChange={(e) => upP("position", e.target.value as PopupPos)}>
              <option value="center">Center</option><option value="top-left">Top left</option><option value="top-right">Top right</option><option value="bottom-left">Bottom left</option><option value="bottom-right">Bottom right</option>
            </select></div>
          <div><label className={label}>Side tab position</label>
            <select className={input} value={p.side ?? "left"} onChange={(e) => upP("side", e.target.value as "left" | "right")}>
              <option value="left">Left edge</option><option value="right">Right edge</option>
            </select></div>
          <div><label className={label}>Popup size</label>
            <select className={input} value={p.size ?? "md"} onChange={(e) => upP("size", e.target.value as PopupSize)}>
              <option value="sm">Compact</option><option value="md">Standard</option><option value="lg">Large</option>
            </select></div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={p.autoOpen ?? true} onChange={(e) => upP("autoOpen", e.target.checked)} /> Open automatically when visitor arrives (after the seconds above). Close sends it to the side tab; Hide removes it for this visit.</label>
          <div><label className={label}>Photo (optional)</label>
            <input type="file" accept="image/*" className="text-xs" onChange={async (e) => { const f = e.target.files?.[0]; if (f) upP("image", await fileToCompactDataUrl(f, 900)); }} />
            {p.image && <div className="mt-2 flex items-center gap-2"><img src={p.image} alt="" className="h-20 w-16 object-cover" /><button className="text-xs underline" onClick={() => upP("image", "")}>Remove</button></div>}
          </div>
        </div>
        <button className="btn btn-primary" onClick={() => save(POPUP_KEY, p)}>Save popup</button>
      </section>

      <section className="glass space-y-4 border border-border p-5">
        <h2 className="font-display text-2xl font-semibold uppercase">Store info (above footer)</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={si.hidden} onChange={(e) => setSi({ ...si, hidden: e.target.checked })} /> Hide this section</label>
        {si.items.map((it, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
            <input className={input} placeholder="Title" value={it.title} onChange={(e) => upI(i, "title", e.target.value)} />
            <input className={input} placeholder="Small text" value={it.text} onChange={(e) => upI(i, "text", e.target.value)} />
            <button className="btn btn-ghost h-11" onClick={() => setSi({ ...si, items: si.items.filter((_, j) => j !== i) })}>×</button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost h-9 text-[10px]" onClick={() => setSi({ ...si, items: [...si.items, { title: "", text: "" }] })}>+ Add item</button>
          <button className="btn btn-ghost h-9 text-[10px]" onClick={() => setSi(defaultStoreInfo)}>Reset to default</button>
        </div>
        <button className="btn btn-primary" onClick={() => save(STORE_INFO_KEY, si)}>Save store info</button>
      </section>
    </div>
  );
}
