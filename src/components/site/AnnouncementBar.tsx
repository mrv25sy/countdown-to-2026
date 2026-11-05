import { useExtras } from "@/lib/site-extras";

export function AnnouncementBar() {
  const { ticker } = useExtras();
  const items = ticker.items.map((t) => t.trim()).filter(Boolean);
  if (ticker.hidden || items.length === 0) return null;
  const row = [...items, ...items, ...items, ...items];
  return (
    <div className="relative z-50 overflow-hidden border-b border-border bg-background/60 py-2">
      <div className="marquee flex w-max" role="marquee" aria-label={items.join(". ")} style={{ animationDuration: `${Math.max(4, ticker.speed)}s` }}>
        {[0, 1].map((k) => (
          <div key={k} className="flex shrink-0 gap-10 pr-10" aria-hidden="true">
            {row.map((t, i) => (
              <span key={i} className="flex items-center gap-10 text-[10px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
                {t}
                <span className="text-primary">●</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
