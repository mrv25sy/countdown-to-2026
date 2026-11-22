import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cart } from "@/lib/cart";
import { CURRENCY, DROP_ACTIVE, ORDERING_ENABLED, INSTAGRAM_URL, WHATSAPP_CHANNEL_URL } from "@/config";
import { instaGallery, visibleDrops, customSections, banners, resolveImage, sectionAnchor, bundles, getProduct, products, sortByCategory, onSale, finalPrice, backImage, coverColor, stockFor, type Product, type BannerPlacement, type BannerSize } from "@/data/products";
import { DropsCarousel } from "./DropsCarousel";
import { RatingStars } from "./RatingStars";
import { FavoriteButton } from "./FavoriteButton";
import { Lock, X } from "lucide-react";

const price = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: CURRENCY, maximumFractionDigits: 0 }).format(n);

function FadeUp({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

function SectionHead({ eyebrow, title, link, sub }: { eyebrow?: string; title: string; link?: "drops" | "singles"; sub?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="nav-link mb-2 text-primary">{eyebrow}</p>}
        <h2 className="font-display text-3xl font-semibold uppercase tracking-tight md:text-5xl">{title}</h2>
        {sub && <p className="mt-2 text-sm text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
}

export function PriceTag({ p, className = "" }: { p: Product; className?: string }) {
  if (!onSale(p)) return <span className={`text-muted-foreground ${className}`}>{price(p.price)}</span>;
  return (
    <span className={`inline-flex items-baseline gap-2 ${className}`}>
      <span className="text-muted-foreground line-through">{price(p.price)}</span>
      <span className="font-bold text-foreground">{price(finalPrice(p))}</span>
    </span>
  );
}

export function SoonLock({ big = false }: { big?: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0 grid place-items-center bg-background/20">
      <div className="flex flex-col items-center gap-2 text-foreground">
        <span className={`grid place-items-center rounded-full border border-border bg-background/80 backdrop-blur ${big ? "h-20 w-20" : "h-14 w-14"}`}>
          <Lock size={big ? 32 : 22} strokeWidth={1.8} />
        </span>
        <span className={`bg-primary px-3 py-1 font-bold uppercase tracking-[.3em] text-primary-foreground ${big ? "text-sm" : "text-[11px]"}`}>Soon</span>
      </div>
    </div>
  );
}

export function ProductCard({ p }: { p: Product }) {
  const available = p.inStock && !p.comingSoon;
  const soon = !!p.comingSoon;
  const onHome = useLocation({ select: (l) => l.pathname === "/" });
  const [pick, setPick] = useState<string | undefined>(undefined);
  const shown = p.colors.find((c) => c.name === pick) ?? coverColor(p.colors);
  const imgs = shown?.images?.length ? shown.images : p.images;
  const back = !soon && imgs.length > 1 ? backImage(imgs) : undefined;
  void onHome;
  return (
    <article className="group relative flex flex-col">
      <Link to="/product/$id" params={{ id: p.id }} className="relative block aspect-[4/5] overflow-hidden bg-muted">
        <img src={imgs[0]} alt={p.name} loading="lazy" width={768} height={768} className={`h-full w-full object-cover transition-all duration-700 group-hover:scale-[1.03] ${back ? "group-hover:opacity-0" : ""} ${soon ? "scale-110 blur-[7px]" : ""}`} />
        {back && <img src={back} alt={`${p.name} back view`} loading="lazy" width={768} height={768} className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100" />}
        {soon && <SoonLock />}
        {!soon && (!available || onSale(p) || p.badge) && (
          <span className="absolute left-2 top-2 flex flex-col items-start gap-1">
            {p.badge && <span className="bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.12em] text-primary-foreground">{p.badge}</span>}
            {!available && <span className="bg-background/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.12em] text-foreground">Sold out</span>}
            {available && onSale(p) && <span className="bg-destructive px-2 py-0.5 text-[10px] font-bold uppercase tracking-[.12em] text-destructive-foreground">Sale</span>}
          </span>
        )}
      </Link>
      <div className="absolute right-2 top-2"><FavoriteButton productId={p.id} /></div>
      <div className="flex flex-col gap-1.5 pt-3 sm:pt-4">
        <h3 className="line-clamp-1 text-xs font-normal uppercase tracking-wide sm:text-sm"><Link to="/product/$id" params={{ id: p.id }} className="hover:underline">{p.name}</Link></h3>
        <p className="flex items-baseline gap-2 text-xs sm:text-sm">
          {onSale(p) && <span className="text-foreground/90 line-through opacity-90">{price(p.price)}</span>}
          <span className={`text-foreground ${onSale(p) ? "font-bold" : ""}`}>{price(finalPrice(p))}</span>
        </p>
        {p.colors.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-2.5">
            {p.colors.map((c) => (
              <button key={c.name} type="button" title={c.name} aria-label={c.name} onMouseEnter={() => setPick(c.name)} onClick={() => setPick(c.name)}
                className={`swatch h-5 w-5 sm:h-6 sm:w-6 ${c.name === shown?.name ? "swatch-on" : ""} ${c.soldOut ? "opacity-40" : ""}`} style={{ background: c.hex }} />
            ))}
          </div>
        )}
        {!soon && (available ? (
          <button type="button" onClick={() => cart.addProduct(p, { color: shown?.name })} className="btn btn-primary mt-2 h-10 w-full text-[10px] sm:text-xs">Add to cart</button>
        ) : (
          <button type="button" disabled className="btn btn-ghost mt-2 h-10 w-full text-[10px] opacity-50 sm:text-xs">Sold out</button>
        ))}
      </div>
    </article>
  );
}

const wrap = "mx-auto max-w-7xl px-5 py-20 md:py-28";
const grid = "grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-5 md:gap-y-14";

export function DropsSection() {
  if (!DROP_ACTIVE || visibleDrops().length === 0) return null;
  return (
    <section id="drops" className={wrap}>
      <FadeUp>
        <SectionHead title="Drops" />
        <DropsCarousel />
      </FadeUp>
    </section>
  );
}

/** Custom sections created from the dashboard: products whose type is "section:<Name>". */
export function CustomSections() {
  const fromProducts = products.filter((p) => p.type.startsWith("section:") && p.type.length > 8).map((p) => p.type.slice(8));
  const names = [...new Set([...customSections.map((s) => s.name), ...fromProducts])];
  return (
    <>
      {names.map((n) => {
        const meta = customSections.find((s) => s.name === n);
        return (
        <section key={n} id={sectionAnchor(n)} className={wrap}>
          <FadeUp>
            <SectionHead {...(meta?.eyebrow ? { eyebrow: meta.eyebrow } : {})} title={meta?.title || n} />
            {meta?.description && <p className="-mt-4 mb-8 max-w-3xl whitespace-pre-line text-base leading-relaxed text-muted-foreground">{meta.description}</p>}
            {products.some((p) => p.type === `section:${n}`)
              ? <div className={grid}>{products.filter((p) => p.type === `section:${n}`).map((p) => <ProductCard key={p.id} p={p} />)}</div>
              : !meta?.description && <p className="text-sm text-muted-foreground">New pieces coming soon.</p>}
          </FadeUp>
        </section>
        );
      })}
    </>
  );
}

const TITLE_SIZE: Record<BannerSize, string> = {
  s: "text-2xl md:text-4xl",
  m: "text-4xl md:text-6xl",
  l: "text-5xl md:text-8xl",
  xl: "text-6xl md:text-9xl",
};

export function CrewBanner({ placement = "after-drops" }: { placement?: BannerPlacement }) {
  const list = banners.filter((b) => b.placement === placement).map((b) => ({ ...b, src: resolveImage(b.src) })).filter((b) => b.src);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(0);
  const startX = useRef<number | null>(null);
  useEffect(() => {
    if (list.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % list.length), 5000);
    return () => clearInterval(t);
  }, [list.length, paused]);
  if (list.length === 0) return null;
  const go = (d: number) => { setI((n) => (n + d + list.length) % list.length); setPaused((p) => p + 1); };
  return (
    <section className="relative w-full touch-pan-y select-none overflow-hidden" aria-label="Vice lookbook"
      onPointerDown={(e) => { startX.current = e.clientX; }}
      onPointerUp={(e) => { if (startX.current === null) return; const dx = e.clientX - startX.current; startX.current = null; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); }}
      onPointerCancel={() => { startX.current = null; }}>
      <div className="flex transition-transform duration-700 ease-out" style={{ transform: `translateX(-${(i % list.length) * 100}%)` }}>
        {list.map((b, k) => (
          <div key={k} className="relative w-full shrink-0">
            <img src={b.src} alt={b.title || "Vice lookbook"} loading={k === 0 ? "eager" : "lazy"} width={1920} height={710} draggable={false} className="aspect-[4/5] max-h-[80svh] w-full object-cover object-center sm:aspect-[16/9] md:aspect-[2.2/1] md:max-h-none lg:aspect-[2.7/1]" />
            {(b.title || b.subtitle) && (
              <div className="banner-overlay pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                {b.title && <h2 className={`font-display font-black uppercase leading-none tracking-tight ${TITLE_SIZE[b.titleSize ?? "l"]}`}>{b.title}</h2>}
                {b.subtitle && <p className="mt-4 max-w-2xl text-[11px] font-semibold uppercase tracking-[.25em] md:text-sm">{b.subtitle}</p>}
              </div>
            )}
          </div>
        ))}
      </div>
      {list.length > 1 && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2">
          {list.map((_, k) => (
            <button key={k} type="button" aria-label={`Photo ${k + 1}`} onClick={() => setI(k)} className={`h-1.5 w-6 transition-colors ${k === i % list.length ? "bg-primary" : "bg-foreground/40"}`} />
          ))}
        </div>
      )}
    </section>
  );
}

export function SinglesSection() {
  const items = products.filter((p) => p.type === "single");
  return (
    <section id="singles" className={wrap}>
      <FadeUp>
        <SectionHead eyebrow="Everyday" title="Singles" sub="Hoodies, T-shirts and caps for every day." link="singles" />
        {items.length > 0 ? (
          <div className={grid}>{sortByCategory(items).map((p) => <ProductCard key={p.id} p={p} />)}</div>
        ) : (
          <p className="py-6 text-sm text-muted-foreground">No pieces available right now.</p>
        )}
      </FadeUp>
    </section>
  );
}

export function BundlesSection() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section id="fit" className={wrap}>
      <FadeUp>
        <SectionHead eyebrow="Bundles" title="Get the Fit" sub="Pieces that go together, for less." />
        <div className="grid gap-5 md:grid-cols-3">
          {bundles.map((b) => {
            const items = b.productIds.map(getProduct).filter(Boolean) as Product[];
            const full = items.reduce((s, p) => s + p.price, 0);
            return (
              <button key={b.id} type="button" onClick={() => setOpen(b.id)} className="group relative block aspect-[4/5] overflow-hidden bg-muted text-left">
                {b.cover ? (
                  <img src={b.cover} alt={b.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                ) : (
                  <div className="grid h-full grid-cols-2 gap-0.5">{items.slice(0, 4).map((p) => <img key={p.id} src={p.images[0]} alt="" loading="lazy" className="h-full w-full object-cover" />)}</div>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-background via-background/70 to-transparent p-5 pt-16">
                  {full > b.price && <span className="mb-2 inline-block bg-primary px-2 py-1 text-[10px] font-semibold uppercase tracking-[.2em] text-primary-foreground">Save {price(full - b.price)}</span>}
                  <h3 className="font-display text-xl font-semibold uppercase">{b.name}</h3>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-semibold">{price(b.price)}</span>
                    <span className="text-sm text-muted-foreground line-through">{price(full)}</span>
                    <span className="nav-link ml-auto group-hover:text-primary">View bundle →</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </FadeUp>
      {open && <BundleModal id={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function BundleModal({ id, onClose }: { id: string; onClose: () => void }) {
  const b = bundles.find((x) => x.id === id);
  const [picks, setPicks] = useState<Record<number, string>>({});
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", k);
    const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, [onClose]);
  if (!b) return null;
  const items = b.productIds.map(getProduct).filter(Boolean) as Product[];
  const full = items.reduce((s, p) => s + p.price, 0);
  const ready = items.every((p, i) => p.sizes.length <= 1 || !!picks[i]);
  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto bg-background/80 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label={b.name}>
      <div className="mx-auto my-8 w-[min(1100px,94vw)] border border-border bg-background p-5 sm:p-8" onClick={(e) => e.stopPropagation()}>
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="nav-link text-primary">Bundle</p>
            <h2 className="font-display text-3xl font-semibold uppercase md:text-4xl">{b.name}</h2>
            <p className="mt-1 text-sm"><b>{price(b.price)}</b> <s className="text-muted-foreground">{price(full)}</s></p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="btn btn-ghost h-10 w-10 px-0"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p, i) => (
            <div key={p.id + i} className="border border-border p-3">
              <Link to="/product/$id" params={{ id: p.id }} className="group block">
                <img src={p.images[0]} alt={p.name} loading="lazy" className="aspect-[4/5] w-full object-cover transition group-hover:opacity-90" />
                <p className="mt-2 text-sm font-medium uppercase group-hover:underline">{p.name}</p>
              </Link>
              <p className="text-xs text-muted-foreground">Alone: {price(finalPrice(p))} · <Link to="/product/$id" params={{ id: p.id }} className="text-primary underline">Buy single</Link></p>
              {p.sizes.length > 1 && (
                <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Size for ${p.name}`}>
                  {p.sizes.map((sz) => {
                    const out = stockFor(p, sz) === 0;
                    const on = picks[i] === sz;
                    return <button key={sz} type="button" disabled={out} onClick={() => setPicks((x) => ({ ...x, [i]: sz }))}
                      className={`h-9 min-w-10 border px-2 text-xs font-semibold uppercase ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"} ${out ? "cursor-not-allowed line-through opacity-40" : ""}`}>{sz}</button>;
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="mt-8">
          {!ORDERING_ENABLED ? (
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">Order on Instagram</a>
          ) : items.every((p) => p.inStock && !p.comingSoon) ? (
            <button type="button" disabled={!ready} onClick={() => { cart.addBundle(b.id, items.map((p, i) => ({ size: p.sizes.length === 1 ? p.sizes[0] : picks[i] }))); onClose(); }} className="btn btn-primary w-full disabled:opacity-50">{ready ? `Add bundle to cart — ${price(b.price)}` : "Choose a size for each piece"}</button>
          ) : (
            <button type="button" disabled className="btn btn-ghost w-full opacity-50">Sold out</button>
          )}
        </div>
      </div>
    </div>
  );
}


export function CommunitySection() {
  return (
    <section id="community" className={wrap}>
      <FadeUp>
        <div className="glass border border-border p-8 text-center md:p-16">
          <h2 className="font-display text-3xl font-semibold uppercase tracking-tight md:text-5xl">Join the journey</h2>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">First to know about drops, restocks and new singles.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <a href={WHATSAPP_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary">WhatsApp Channel</a>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">@vicestoree</a>
          </div>
        </div>
      </FadeUp>
    </section>
  );
}

export function InstagramSection() {
  const { title, posts } = instaGallery;
  if (posts.length === 0) return null;
  return (
    <section id="instagram" className="mx-auto max-w-7xl px-5 py-16 md:px-8">
      <h2 className="mb-8 text-center font-display text-3xl font-semibold uppercase tracking-tight md:text-4xl">{title}</h2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {posts.map((p, i) => (
          <a key={p.src + i} href={p.href || INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden bg-muted">
            <img src={p.src} alt={`Vice on Instagram ${i + 1}`} loading="lazy" className="aspect-square w-full object-cover transition-transform duration-700 group-hover:scale-105" />
          </a>
        ))}
      </div>
    </section>
  );
}
