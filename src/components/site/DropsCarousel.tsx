import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { drops } from "@/data/products";

export function DropsCarousel() {
  const [viewportRef, api] = useEmblaCarousel({ loop: true, align: "center", startIndex: drops.length > 1 ? 1 : 0, duration: 35 });
  const [selected, setSelected] = useState(drops.length > 1 ? 1 : 0);
  const onSelect = useCallback(() => { if (api) setSelected(api.selectedScrollSnap()); }, [api]);

  useEffect(() => {
    if (!api) return;
    onSelect();
    api.on("select", onSelect).on("reInit", onSelect);
    return () => { api.off("select", onSelect).off("reInit", onSelect); };
  }, [api, onSelect]);

  return (
    <div className="drops-carousel" role="region" aria-roledescription="carousel" aria-label="Current drops" onKeyDown={(event) => {
      if (event.key === "ArrowLeft") { event.preventDefault(); api?.scrollPrev(); }
      if (event.key === "ArrowRight") { event.preventDefault(); api?.scrollNext(); }
    }}>
      <div className="drops-viewport" ref={viewportRef}>
        <div className="drops-track">
          {drops.map((drop, index) => (
            <div className="drops-slide" key={drop.name} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${drops.length}`}>
              <article className={`drops-card${selected === index ? " is-selected" : ""}`}>
                <Link to="/drop/$name" params={{ name: drop.name }} className="drops-card-link" tabIndex={selected === index ? 0 : -1} onClick={(event) => {
                  if (selected !== index) { event.preventDefault(); api?.scrollTo(index); }
                }} draggable={false}>
                  <img src={drop.cover} alt={drop.name} loading="lazy" width={768} height={960} draggable={false} className="drops-cover" />
                  <div className="drops-card-caption">
                    <h3 className="font-display text-xl font-semibold uppercase md:text-3xl">{drop.name}</h3>
                    <p className="mt-2 text-xs md:text-sm">{drop.tagline}</p>
                    <span className="drops-card-cta">View drop <ArrowRight size={16} /></span>
                  </div>
                </Link>
              </article>
            </div>
          ))}
        </div>
      </div>
      <div className="drops-navigation">
        <span className="drops-counter" aria-live="polite" aria-atomic="true">{String(selected + 1).padStart(2, "0")} <span>/ {String(drops.length).padStart(2, "0")}</span></span>
        <div className="drops-arrows">
          <Button variant="outline" size="icon" aria-label="Previous drop" title="Previous drop" onClick={() => api?.scrollPrev()} disabled={drops.length < 2}><ArrowLeft /></Button>
          <Button variant="outline" size="icon" aria-label="Next drop" title="Next drop" onClick={() => api?.scrollNext()} disabled={drops.length < 2}><ArrowRight /></Button>
        </div>
      </div>
    </div>
  );
}