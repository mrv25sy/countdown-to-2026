import { useEffect, useState } from "react";
import { supabase } from "@/lib/store-client";
import { HERO_DEFAULT, loadHero, saveHero, getHero, type HeroSettings } from "@/data/hero";

const input = "h-11 w-full border border-border bg-background px-3 text-sm outline-none focus:border-primary";
const label = "nav-link mb-1 block";

export function HeroTab() {
  const [h, setH] = useState<HeroSettings>(HERO_DEFAULT);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { void loadHero(true).then(() => setH(getHero())); }, []);
  const upd = (p: Partial<HeroSettings>) => setH((x) => ({ ...x, ...p }));

  const upload = async (f: File | undefined, field: "url" | "mobileUrl" | "logoUrl") => {
    if (!f) return;
    const isVideo = f.type.startsWith("video/");
    if (isVideo && f.size > 50 * 1024 * 1024) { setMsg("Video is too big — keep it under 50 MB."); return; }
    setBusy(true); setMsg("Uploading…");
    const path = `hero/${Date.now()}.${f.name.split(".").pop()}`;
    const up = await supabase.storage.from("product-images").upload(path, f, { contentType: f.type });
    if (up.error) { setMsg(up.error.message); setBusy(false); return; }
    const { data } = await supabase.storage.from("product-images").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
    if (data?.signedUrl) { upd({ [field]: data.signedUrl, ...(field === "url" ? { mode: isVideo ? "video" : "image" } : field === "logoUrl" ? { logoMode: isVideo ? "video" : "image" } : {}) } as Partial<HeroSettings>); setMsg("Uploaded — press Save to publish."); }
    setBusy(false);
  };

  const save = async () => { setBusy(true); setMsg((await saveHero(h)) || "Saved. The homepage is updated."); setBusy(false); };
  const modes: { v: HeroSettings["mode"]; l: string }[] = [{ v: "default", l: "Default" }, { v: "image", l: "Image" }, { v: "video", l: "Video" }];

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <div className="space-y-5">
        <div>
          <span className={label}>Background</span>
          <div className="grid grid-cols-3 gap-2">
            {modes.map((m) => (
              <button key={m.v} type="button" onClick={() => upd({ mode: m.v })} className={`h-11 border text-xs font-semibold uppercase tracking-widest ${h.mode === m.v ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`}>{m.l}</button>
            ))}
          </div>
          {h.mode === "default" && <p className="mt-2 text-xs text-muted-foreground">The original look: red glow, logo and headline.</p>}
        </div>
        {h.mode !== "default" && (
          <>
            <div>
              <span className={label}>{h.mode === "video" ? "Video (MP4, muted, loops)" : "Image"}</span>
              <label className="btn btn-ghost inline-flex cursor-pointer">{busy ? "Uploading…" : `+ Upload ${h.mode}`}<input type="file" accept={h.mode === "video" ? "video/mp4,video/webm" : "image/*"} className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0], "url"); e.target.value = ""; }} /></label>
              <input className={`${input} mt-2`} placeholder="…or paste a link" value={h.url} onChange={(e) => upd({ url: e.target.value })} />
            </div>
            {h.mode === "image" && (
              <div>
                <span className={label}>Phone image (optional, tall)</span>
                <label className="btn btn-ghost inline-flex cursor-pointer">+ Upload phone image<input type="file" accept="image/*" className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0], "mobileUrl"); e.target.value = ""; }} /></label>
                {h.mobileUrl && <button type="button" className="ml-3 text-xs text-muted-foreground underline" onClick={() => upd({ mobileUrl: "" })}>Remove</button>}
              </div>
            )}
            <div>
              <span className={label}>Darken background — {h.overlay}%</span>
              <input type="range" min={0} max={80} value={h.overlay} onChange={(e) => upd({ overlay: Number(e.target.value) })} className="w-full accent-primary" />
            </div>
          </>
        )}
        <div>
          <span className={label}>Logo</span>
          <div className="grid grid-cols-4 gap-2">
            {(["default", "image", "video", "none"] as const).map((m) => (
              <button key={m} type="button" onClick={() => upd({ logoMode: m })} className={`h-11 border text-xs font-semibold uppercase tracking-widest ${(h.logoMode ?? "default") === m ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`}>{m === "none" ? "Hide" : m}</button>
            ))}
          </div>
          {(h.logoMode === "image" || h.logoMode === "video") && (
            <div className="mt-3 space-y-2">
              <label className="btn btn-ghost inline-flex cursor-pointer">{busy ? "Uploading…" : `+ Upload logo ${h.logoMode}`}<input type="file" accept={h.logoMode === "video" ? "video/mp4,video/webm" : "image/*"} className="hidden" disabled={busy} onChange={(e) => { void upload(e.target.files?.[0], "logoUrl"); e.target.value = ""; }} /></label>
              <input className={input} placeholder="…or paste a link" value={h.logoUrl ?? ""} onChange={(e) => upd({ logoUrl: e.target.value })} />
              <span className={label}>Logo size — {h.logoSize || 120}px</span>
              <input type="range" min={40} max={320} value={h.logoSize || 120} onChange={(e) => upd({ logoSize: Number(e.target.value) })} className="w-full accent-primary" />
            </div>
          )}
        </div>
        <div>
          <span className={label}>Headline (new line = Enter)</span>
          <textarea rows={2} className={`${input} h-auto py-2`} value={h.headline} onChange={(e) => upd({ headline: e.target.value })} />
        </div>
        <div>
          <span className={label}>Small text under headline (optional)</span>
          <input className={input} value={h.subtext} onChange={(e) => upd({ subtext: e.target.value })} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" disabled={busy} onClick={save}>Save</button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => setH(HERO_DEFAULT)}>Reset to default</button>
          {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
        </div>
      </div>
      <div>
        <span className={label}>Preview</span>
        <div className="relative flex aspect-video items-center justify-center overflow-hidden border border-border text-center">
          {h.mode !== "default" && h.url ? (
            <>
              {h.mode === "video" ? <video key={h.url} src={h.url} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" /> : <img src={h.url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-background" style={{ opacity: h.overlay / 100 }} />
            </>
          ) : <div aria-hidden className="hero-glow" />}
          <div className="relative flex flex-col items-center px-4">
            {(h.logoMode === "image" || h.logoMode === "video") && h.logoUrl && (h.logoMode === "video" ? <video key={h.logoUrl} src={h.logoUrl} autoPlay muted loop playsInline className="mb-3 h-16 w-auto object-contain" /> : <img src={h.logoUrl} alt="" className="mb-3 h-16 w-auto object-contain" />)}
            <p className="font-display text-xl font-semibold uppercase leading-tight">{h.headline.split("\n").map((l, i) => <span key={i} className="block">{l}</span>)}</p>
            {h.subtext && <p className="mt-2 text-xs text-muted-foreground">{h.subtext}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
