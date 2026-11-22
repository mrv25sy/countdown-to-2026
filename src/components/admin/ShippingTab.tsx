import { useEffect, useState } from "react";
import { GOVERNORATES } from "@/lib/cart";
import { SHIPPING_COMPANIES, loadShipping, saveShipping, type PlaceState, type ShippingCompany } from "@/data/shipping";

const input = "h-10 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary";
const STATES: { id: PlaceState; label: string }[] = [
  { id: "on", label: "Open" },
  { id: "off", label: "Faded" },
  { id: "hidden", label: "Hidden" },
];

function StatePick({ value, onChange }: { value: PlaceState; onChange: (s: PlaceState) => void }) {
  return (
    <div className="inline-flex shrink-0 border border-border">
      {STATES.map((s) => (
        <button key={s.id} type="button" onClick={() => onChange(s.id)}
          className={`px-2 py-1 text-[10px] font-semibold uppercase ${value === s.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{s.label}</button>
      ))}
    </div>
  );
}

/** Full control over shipping companies, governorates, cities and branches. */
export function ShippingTab() {
  const [list, setList] = useState<ShippingCompany[] | null>(null);
  const [ci, setCi] = useState(0);
  const [openGov, setOpenGov] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { void loadShipping(true).then(() => setList(structuredClone(SHIPPING_COMPANIES))); }, []);
  if (!list) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const stage = (n: ShippingCompany[]) => { setList(n); setDirty(true); setMsg(""); };
  const c = list[ci];
  const updC = (p: Partial<ShippingCompany>) => stage(list.map((x, i) => (i === ci ? { ...x, ...p } : x)));
  const state = (key: string): PlaceState => c?.states?.[key] ?? "on";
  const setState = (key: string, s: PlaceState) => { const st = { ...(c?.states ?? {}) }; if (s === "on") delete st[key]; else st[key] = s; updC({ states: st }); };
  const setAreas = (gov: string, areas: Record<string, string[]>) => updC({ branches: { ...(c?.branches ?? {}), [gov]: areas } });

  const addCompany = () => {
    const name = prompt("Shipping company name?")?.trim(); if (!name) return;
    const n = [...list, { id: `co-${Date.now().toString(36)}`, name, active: true, branches: {}, states: {} }];
    stage(n); setCi(n.length - 1);
  };
  const removeCompany = () => {
    if (!c || list.length <= 1) return alert("Keep at least one company.");
    if (!confirm(`Remove ${c.name}?`)) return;
    stage(list.filter((_, i) => i !== ci)); setCi(0);
  };
  const save = async () => {
    const err = await saveShipping(list);
    if (err) return setMsg("Couldn't save: " + err);
    setDirty(false); setMsg("Saved ✓ — checkout updated.");
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Control where you ship. <b>Open</b> = customers can choose it. <b>Faded</b> = shown dimmed as “not available now” and can't be chosen. <b>Hidden</b> = not shown at all.
      </p>

      <div className="flex flex-wrap gap-2">
        {list.map((x, i) => (
          <button key={x.id} type="button" onClick={() => { setCi(i); setOpenGov(null); }}
            className={`btn h-10 px-4 text-xs ${i === ci ? "btn-primary" : "btn-ghost"} ${x.active === false ? "opacity-50" : ""}`}>{x.name}</button>
        ))}
        <button type="button" className="btn btn-ghost h-10 px-4 text-xs" onClick={addCompany}>+ Add company</button>
      </div>

      {c && (
        <div className="glass space-y-4 border border-border p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1"><label className="nav-link mb-1 block">Company name</label><input className={input} dir="auto" value={c.name} onChange={(e) => updC({ name: e.target.value })} /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.active !== false} onChange={(e) => updC({ active: e.target.checked })} /> Show at checkout</label>
            <button type="button" className="btn btn-ghost h-10 px-3 text-xs" onClick={removeCompany}>Remove company</button>
          </div>

          <ul className="divide-y divide-border border-y border-border">
            {GOVERNORATES.map((g) => {
              const areas = c.branches[g] ?? {};
              const gs = state(g);
              const open = openGov === g;
              return (
                <li key={g} className={gs === "hidden" ? "opacity-50" : gs === "off" ? "opacity-75" : ""}>
                  <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <button type="button" onClick={() => setOpenGov(open ? null : g)} className="min-w-0 text-left text-sm font-semibold">
                      {open ? "▾" : "▸"} {g} <span className="text-xs font-normal text-muted-foreground">· {Object.keys(areas).length} cities</span>
                    </button>
                    <StatePick value={gs} onChange={(s) => setState(g, s)} />
                  </div>
                  {open && (
                    <div className="space-y-3 pb-4 pl-3">
                      {Object.entries(areas).map(([a, br]) => (
                        <div key={a} className="space-y-2 border border-border p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <input className={`${input} min-w-0 flex-1`} dir="auto" defaultValue={a}
                              onBlur={(e) => { const v = e.target.value.trim(); if (!v || v === a || areas[v]) return; const n: Record<string, string[]> = {}; for (const [k, b] of Object.entries(areas)) n[k === a ? v : k] = b; setAreas(g, n); }} />
                            <StatePick value={state(`${g}|${a}`)} onChange={(s) => setState(`${g}|${a}`, s)} />
                            <button type="button" className="btn btn-ghost h-9 px-2 text-[10px]" onClick={() => { if (!confirm(`Remove ${a}?`)) return; const n = { ...areas }; delete n[a]; setAreas(g, n); }}>Remove</button>
                          </div>
                          <p className="text-xs text-muted-foreground">Branches</p>
                          <div className="flex flex-wrap gap-2">
                            {br.map((b, bi) => (
                              <span key={b + bi} dir="auto" className="inline-flex items-center gap-1 border border-border px-2 py-1 text-xs">
                                {b}
                                <button type="button" aria-label={`Remove ${b}`} className="text-muted-foreground hover:text-primary" onClick={() => setAreas(g, { ...areas, [a]: br.filter((_, j) => j !== bi) })}>×</button>
                              </span>
                            ))}
                            <button type="button" className="btn btn-ghost h-7 px-2 text-[10px]" onClick={() => { const v = prompt(`New branch in ${a}?`)?.trim(); if (v) setAreas(g, { ...areas, [a]: [...br, v] }); }}>+ Branch</button>
                          </div>
                        </div>
                      ))}
                      <button type="button" className="btn btn-ghost h-9 px-3 text-xs" onClick={() => { const v = prompt(`New city / area in ${g}?`)?.trim(); if (v && !areas[v]) setAreas(g, { ...areas, [v]: [] }); }}>+ Add city / area</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 bg-background/90 py-3 backdrop-blur">
        <button className="btn btn-primary disabled:opacity-50" disabled={!dirty} onClick={save}>Save shipping</button>
        {dirty && <span className="text-xs text-primary">Unsaved changes</span>}
        {msg && <span className="text-sm text-primary">{msg}</span>}
      </div>
    </div>
  );
}
