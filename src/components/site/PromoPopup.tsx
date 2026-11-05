import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useExtras } from "@/lib/site-extras";

const SEEN = "vice-popup-closed";

/** Dashboard-managed promo popup. After closing, a small side tab lets the visitor reopen it. */
export function PromoPopup() {
  const { popup, ready } = useExtras();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState(false);
  const [copied, setCopied] = useState(false);
  const sig = `${popup.headline}|${popup.coupon}`;

  useEffect(() => {
    if (!ready || !popup.enabled) return;
    if (sessionStorage.getItem(SEEN) === sig) { setTab(true); return; }
    const t = setTimeout(() => setOpen(true), Math.max(0, popup.delay) * 1000);
    return () => clearTimeout(t);
  }, [ready, popup.enabled, popup.delay, sig]);

  if (!ready || !popup.enabled) return null;
  const close = () => { setOpen(false); setTab(true); sessionStorage.setItem(SEEN, sig); };
  const copy = () => { navigator.clipboard?.writeText(popup.coupon); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  return (
    <>
      {tab && !open && (
        <button onClick={() => setOpen(true)} className="promo-tab fixed left-0 top-1/2 z-[60] -translate-y-1/2 border border-l-0 border-border bg-background px-2 py-5 text-xs font-bold uppercase tracking-widest text-foreground shadow-lg">
          <span className="block [writing-mode:vertical-rl] rotate-180">{popup.headline}</span>
        </button>
      )}
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/70 p-4 backdrop-blur-sm" onClick={close}>
          <div role="dialog" aria-modal="true" className="promo-pop relative grid w-full max-w-3xl overflow-hidden border border-border bg-background shadow-2xl sm:grid-cols-2" onClick={(e) => e.stopPropagation()}>
            <button onClick={close} aria-label="Close" className="absolute right-3 top-3 z-10 grid h-8 w-8 place-items-center bg-background/80 text-lg">×</button>
            <div className="flex flex-col items-center justify-center gap-4 p-8 text-center sm:p-10">
              {popup.eyebrow && <p className="font-display text-2xl font-semibold uppercase sm:text-3xl">{popup.eyebrow}</p>}
              <p className="font-display text-5xl font-bold uppercase leading-none sm:text-6xl">{popup.headline}</p>
              {popup.text && <p className="text-sm text-muted-foreground">{popup.text}</p>}
              {popup.coupon && (
                <button onClick={copy} className="w-full border-2 border-dashed border-primary px-4 py-3 font-mono text-lg font-bold tracking-[.2em]">
                  {copied ? "COPIED ✓" : popup.coupon}
                </button>
              )}
              <Link to="/shop" search={{ filter: "all", sort: "newest" }} onClick={close} className="btn btn-primary h-12 w-full">{popup.button || "Shop now"}</Link>
              <button onClick={close} className="text-xs text-muted-foreground underline">No thanks</button>
            </div>
            {popup.image && <img src={popup.image} alt="" className="hidden h-full min-h-[420px] w-full object-cover sm:block" />}
          </div>
        </div>
      )}
    </>
  );
}
