import { useEffect } from "react";
import { sectionHidden, useCatalogVersion } from "@/data/products";
import { loadHero, useHero } from "@/data/hero";
import { Logo } from "./Logo";

export function Hero() {
  useCatalogVersion();
  const h = useHero();
  useEffect(() => { void loadHero(); }, []);
  const media = h.mode !== "default" && h.url;
  const lines = (h.headline || "Street calls,\nwe answer").split("\n");
  return (
    <section id="top" className="relative flex min-h-[calc(100svh-6rem)] flex-col items-center justify-center overflow-hidden px-5 text-center">
      {media ? (
        <>
          {h.mode === "video" ? (
            <video key={h.url} className="absolute inset-0 h-full w-full object-cover" src={h.url} autoPlay muted loop playsInline />
          ) : (
            <picture>
              {h.mobileUrl && <source media="(max-width: 640px)" srcSet={h.mobileUrl} />}
              <img src={h.url} alt="" className="absolute inset-0 h-full w-full object-cover" />
            </picture>
          )}
          <div aria-hidden className="absolute inset-0 bg-background" style={{ opacity: h.overlay / 100 }} />
        </>
      ) : (
        <div aria-hidden className="hero-glow" />
      )}
      {(() => {
        const lm = h.logoMode ?? "default";
        const size = h.logoSize || 120;
        if (lm === "none") return null;
        if (lm === "video" && h.logoUrl) return <video key={h.logoUrl} src={h.logoUrl} autoPlay muted loop playsInline className="relative w-auto max-w-[80vw] object-contain" style={{ height: size }} />;
        if (lm === "image" && h.logoUrl) return <img src={h.logoUrl} alt="Vice" className="relative w-auto max-w-[80vw] object-contain" style={{ height: size }} />;
        return <Logo variant="red" className="relative h-[72px] w-10 shrink-0" />;
      })()}
      <h1 className="relative mt-7 font-display text-3xl font-semibold uppercase leading-[1.05] tracking-tight md:text-4xl lg:text-5xl">
        {lines.map((l, i) => <span key={i}>{l}{i < lines.length - 1 && <br />}</span>)}
      </h1>
      {h.subtext && <p className="relative mt-4 max-w-md text-sm text-muted-foreground">{h.subtext}</p>}
      <div className="relative mt-8 flex w-full max-w-md flex-row justify-center gap-3">
        <a href="#singles" className="btn btn-primary flex-1 sm:flex-none">Shop Singles</a>
        {!sectionHidden("hero-drops") && <a href="#drops" className="btn btn-ghost flex-1 sm:flex-none">View Drops</a>}
      </div>
    </section>
  );
}
