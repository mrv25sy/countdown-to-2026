import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useExtras } from "@/lib/site-extras";

const HIDDEN = "vice-popup-hidden";
const SEEN = "vice-popup-seen";

/** Dashboard-managed promo popup, opened from a small side tab.
 *  Close keeps the tab; Hide removes popup + tab until the visitor reopens the site (sessionStorage). */
export function PromoPopup() {
  const { popup, ready } = useExtras();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { try { setHidden(sessionStorage.getItem(HIDDEN) === "1"); } catch { /* ignore */ } }, []);

  useEffect(() => {
    if (!ready || !popup.enabled || popup.autoOpen === false) return;
    try { if (sessionStorage.getItem(HIDDEN) === "1" || sessionStorage.getItem(SEEN) === "1") return; } catch { /* ignore */ }
    const t = setTimeout(() => { setOpen(true); try { sessionStorage.setItem(SEEN, "1"); } catch { /* ignore */ } }, Math.max(0, popup.delay || 0) * 1000);
    return () => clearTimeout(t);
  }, [ready, popup.enabled, popup.autoOpen, popup.delay]);

  if (!ready || !popup.enabled || hidden) return null;
  const close = () => setOpen(false);
  const hide = () => { setOpen(false); setHidden(true); try { sessionStorage.setItem(HIDDEN, "1"); } catch { /* ignore */ } };
  const pos = popup.position ?? "center";
  const right = (popup.side ?? "left") === "right";
  const width = { sm: "max-w-md", md: "max-w-3xl", lg: "max-w-5xl" }[popup.size ?? "md"];
  const twoCol = (popup.size ?? "md") !== "sm";
  const place = { center: "items-center justify-center", "top-left": "items-start justify-start", "top-right": "items-start justify-end", "bottom-left": "items-end justify-start", "bottom-right": "items-end justify-end" }[pos];
  const copy = () => { navigator.clipboard?.writeText(popup.coupon); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} className={`promo-tab fixed ${right ? "right-0 border-r-0" : "left-0 border-l-0"} top-1/2 z-[60] -translate-y-1/2 border border-border bg-background px-2 py-5 text-xs font-bold uppercase tracking-widest text-foreground shadow-lg`}>
          <span className="block [writing-mode:vertical-rl] rotate-180">{popup.headline}</span>
        </button>
      )}
      {open && (
        <div className={`fixed inset-0 z-[70] flex ${place} bg-background/70 p-4 backdrop-blur-sm`} onClick={close}>
          <div role="dialog" aria-modal="true" className={`promo-pop promo-card relative grid max-h-[92vh] w-full ${width} overflow-y-auto rounded-2xl border border-border shadow-2xl ${twoCol && popup.image ? "sm:grid-cols-2" : ""}`} onClick={(e) => e.stopPropagation()}>
            <button onClick={close} aria-label="Close" className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background/80 text-foreground transition hover:bg-muted">✕</button>
            <div className="relative flex flex-col items-center justify-center gap-4 p-8 text-center sm:p-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-1 text-[10px] font-bold uppercase tracking-[.3em] text-muted-foreground">
                <span className="promo-dot h-1.5 w-1.5 rounded-full bg-primary" /> Exclusive offer
              </span>
              {popup.eyebrow && <p className="font-display text-xl font-semibold uppercase tracking-wide text-muted-foreground sm:text-2xl">{popup.eyebrow}</p>}
              <p className="promo-headline font-display text-6xl font-bold uppercase leading-none sm:text-7xl">{popup.headline}</p>
              {popup.text && <p className="text-sm text-muted-foreground">{popup.text}</p>}
              {popup.coupon && (
                <button onClick={copy} className="group w-full rounded-xl border-2 border-dashed border-primary/70 bg-primary/5 px-4 py-3 transition hover:bg-primary/10">
                  <span className="block text-[10px] uppercase tracking-[.3em] text-muted-foreground">{copied ? "Copied" : "Tap to copy"}</span>
                  <span className="font-mono text-lg font-bold tracking-[.25em]">{copied ? "✓ " + popup.coupon : popup.coupon}</span>
                </button>
              )}
              <Link to="/" hash="drops" onClick={close} className="promo-cta group h-13 w-full">
                <span className="relative z-10 flex items-center gap-2">{popup.button || "Shop now"}<span className="transition-transform group-hover:translate-x-1">→</span></span>
              </Link>
              <button onClick={hide} className="text-[11px] uppercase tracking-[.25em] text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline">Hide</button>
            </div>
            {popup.image && twoCol && <img src={popup.image} alt="" className={`hidden h-full ${popup.size === "lg" ? "min-h-[540px]" : "min-h-[420px]"} w-full object-cover sm:block`} />}
          </div>
        </div>
      )}
    </>
  );
}
