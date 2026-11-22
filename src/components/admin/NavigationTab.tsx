import { useEffect, useState } from "react";
import { storeClient } from "@/lib/store-client";
import { customSections, loadCatalog, sectionAnchor, type NavLinkCfg } from "@/data/products";

const input = "h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary";
const label = "nav-link mb-1 block";
const DEFAULTS: NavLinkCfg[] = [
  { label: "Drops", href: "#drops" },
  { label: "Singles", href: "#singles" },
  { label: "Bundles", href: "#fit" },
];

/** Edit the top menu: quick links to homepage sections, pages or outside websites. */
export function NavigationTab() {
  const [list, setList] = useState<NavLinkCfg[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    storeClient.from("store_settings").select("value").eq("key", "nav_links_json").maybeSingle().then(({ data }) => {
      let saved: NavLinkCfg[] = [];
      try { saved = data?.value ? JSON.parse(data.value) : []; } catch { /* ignore */ }
      setList(saved.length ? saved : [...DEFAULTS, ...customSections.filter((s) => s.showInNav).map((s) => ({ label: s.name, href: `#${sectionAnchor(s.name)}` }))]);
    });
  }, []);
  if (!list) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const quick = [
    { label: "Drops", href: "#drops" }, { label: "Singles", href: "#singles" }, { label: "Bundles", href: "#fit" },
    { label: "Community", href: "#community" }, { label: "Instagram", href: "#instagram" },
    ...customSections.map((s) => ({ label: s.name, href: `#${sectionAnchor(s.name)}` })),
    { label: "Shipping & FAQ", href: "/shipping" }, { label: "My account", href: "/account" },
  ];
  const stage = (n: NavLinkCfg[]) => { setList(n); setDirty(true); setMsg(""); };
  const upd = (i: number, p: Partial<NavLinkCfg>) => stage(list.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const move = (i: number, d: number) => { const n = [...list]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; stage(n); };
  const save = async () => {
    const { error } = await storeClient.from("store_settings").upsert({ key: "nav_links_json", value: JSON.stringify(list), updated_at: new Date().toISOString() });
    if (error) { setMsg(error.message); return; }
    await loadCatalog(true); setDirty(false); setMsg("Saved — menu updated.");
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">Choose the links in the top menu. Add fast links to any homepage section, a page, or another website.</p>
      <div className="glass border border-border p-4">
        <p className="nav-link mb-2">Quick add</p>
        <div className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <button key={q.href} type="button" disabled={list.some((l) => l.href === q.href)} className="btn btn-ghost h-9 px-3 text-[10px] disabled:opacity-40" onClick={() => stage([...list, q])}>+ {q.label}</button>
          ))}
          <button type="button" className="btn btn-ghost h-9 px-3 text-[10px]" onClick={() => stage([...list, { label: "New link", href: "https://" }])}>+ Custom link</button>
        </div>
      </div>
      {list.length === 0 && <p className="text-sm text-muted-foreground">No links — the default menu will show.</p>}
      {list.map((l, i) => (
        <div key={i} className="glass grid gap-3 border border-border p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div><label className={label}>Name in menu</label><input className={input} value={l.label} onChange={(e) => upd(i, { label: e.target.value })} /></div>
          <div><label className={label}>Goes to (#section, /page or https://…)</label><input className={input} value={l.href} onChange={(e) => upd(i, { href: e.target.value.trim() })} /></div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={!l.hidden} onChange={(e) => upd(i, { hidden: !e.target.checked })} /> Show</label>
            <button type="button" className="btn btn-ghost h-9 px-2 text-[10px]" onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="btn btn-ghost h-9 px-2 text-[10px]" onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="btn btn-ghost h-9 px-3 text-[10px]" onClick={() => stage(list.filter((_, j) => j !== i))}>Remove</button>
          </div>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary disabled:opacity-50" disabled={!dirty} onClick={save}>Save menu</button>
        <button className="btn btn-ghost" onClick={() => stage([])}>Reset to default</button>
        {dirty && <span className="text-xs text-primary">Unsaved changes</span>}
        {msg && <span className="text-sm text-primary">{msg}</span>}
      </div>
    </div>
  );
}
