import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CURRENCY, INSTAGRAM_URL, ORDERING_ENABLED, PHONE_NUMBER, WHATSAPP_CHANNEL_URL } from "@/config";
import { cart } from "@/lib/cart";
import { coverColor, getProduct, imageName, loadCatalog, LOW_STOCK, onSale, products, stockFor } from "@/data/products";
import { PriceTag, ProductCard, SoonLock } from "@/components/site/Sections";
import { RatingStars } from "@/components/site/RatingStars";
import { FavoriteButton } from "@/components/site/FavoriteButton";
import { NotFoundView } from "@/components/site/NotFoundView";
import { guideFor, loadSizeGuides, type SizeGuide } from "@/lib/size-guides";

const price = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: CURRENCY, maximumFractionDigits: 0 }).format(n);

export const Route = createFileRoute("/product/$id")({
  loader: async ({ params }) => {
    await loadCatalog();
    const product = getProduct(params.id);
    if (!product) throw notFound();
    return { product };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Not found — Vice" }, { name: "robots", content: "noindex" }] };
    const t = `${loaderData.product.name} — Vice`;
    const d = `${loaderData.product.name}, ${price(loaderData.product.price)}. Vice streetwear.`;
    return {
      meta: [
        { title: t },
        { name: "description", content: d },
        { property: "og:title", content: t },
        { property: "og:description", content: d },
        { property: "og:type", content: "product" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ProductPage,
  notFoundComponent: () => <NotFoundView />,
  errorComponent: () => <NotFoundView title="This piece didn't load" />,
});

function ProductPage() {
  const { product: p } = Route.useLoaderData();
  return <ProductView key={p.id} />;
}

function ProductView() {
  const { product: p } = Route.useLoaderData();
  const [img, setImg] = useState(0);
  const [color, setColor] = useState(coverColor(p.colors)?.name);
  const [size, setSize] = useState(p.sizes.length === 1 ? p.sizes[0] : "");
  const [qty, setQty] = useState(1);
  const [guide, setGuide] = useState(false);
  const [guides, setGuides] = useState<SizeGuide[]>([]);
  useEffect(() => { if (!guide) return; const o = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = o; }; }, [guide]);
  useEffect(() => { loadSizeGuides().then(setGuides).catch(() => setGuides([])); }, []);
  const sizeGuide = guideFor(guides, p.id, p.category);
  const [sizeErr, setSizeErr] = useState(false);
  const left = stockFor(p, size || undefined, color);
  const sizeLeft = (sz: string) => stockFor(p, sz, color);
  const colorImgs = p.colors.find((c) => c.name === color)?.images;
  const images = colorImgs?.length ? colorImgs : p.images;
  const pickColor = (c: string) => { setColor(c); setImg(0); };
  const maxQty = Math.min(10, left ?? 10);
  const available = p.inStock && !p.comingSoon && left !== 0;
  const soon = !!p.comingSoon;
  const related = products.filter((x) => x.id !== p.id && (x.category === p.category || x.type === p.type)).slice(0, 4);

  return (
    <div className="mx-auto max-w-7xl px-5 py-10 md:py-16">
      <Link to="/" hash="drops" className="nav-link">← Back to shop</Link>
      <div className="mt-6 grid gap-10 md:grid-cols-2">
        <div>
          <div className="glass relative aspect-[4/5] overflow-hidden border border-border">
            <img src={images[img] ?? images[0]} alt={p.name} width={768} height={960} className={`h-full w-full object-cover ${soon ? "scale-110 blur-[10px]" : ""}`} />
            {soon && <SoonLock big />}
            {imageName(images[img] ?? "") && <span className="absolute bottom-3 left-3 bg-background/80 px-2 py-1 text-[10px] font-semibold uppercase tracking-[.2em] backdrop-blur">{imageName(images[img] ?? "")}</span>}
            {!available && !soon && <span className="absolute right-3 top-3 bg-primary px-2 py-1 text-[10px] font-semibold uppercase tracking-[.2em] text-primary-foreground">Sold out</span>}
            {onSale(p) && <span className="absolute left-3 top-3 bg-destructive px-2 py-1 text-[10px] font-bold uppercase tracking-[.2em] text-destructive-foreground">Sale</span>}
          </div>
          <div className="mt-3 flex flex-wrap gap-3">
            {images.map((src, i) => (
              <button key={i} onClick={() => setImg(i)} aria-label={imageName(src) || `Image ${i + 1}`} className="flex w-16 flex-col items-center gap-1">
                <span className={`block h-20 w-16 overflow-hidden border ${i === img ? "border-primary" : "border-border"}`}><img src={src} alt="" className={`h-full w-full object-cover ${soon ? "scale-110 blur-[4px]" : ""}`} /></span>
                {imageName(src) && <span className="w-full truncate text-center text-[10px] uppercase tracking-wider text-muted-foreground">{imageName(src)}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-7">
          <div>
            {p.dropName && <p className="nav-link mb-2 text-primary">{p.dropName}</p>}
            <h1 className="font-display text-3xl font-semibold uppercase tracking-tight md:text-5xl">{p.name}</h1>
            <p className="mt-3 text-xl"><PriceTag p={p} /></p>
            <div className="mt-3 flex items-center gap-4"><RatingStars productId={p.id} /><FavoriteButton productId={p.id} className="shrink-0" /></div>
            {p.description && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{p.description}</p>}
            {p.details && p.details.length > 0 && (
              <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t border-border pt-4 text-sm">
                {p.details.map((d, i) => <div key={i} className="contents"><dt className="text-muted-foreground">{d.label}</dt><dd>{d.value}</dd></div>)}
              </dl>
            )}
          </div>

          {p.colors.length > 0 && <div>
            <p className="nav-link mb-3">Color — <span className="text-foreground">{color}</span></p>
            <div className="flex gap-2">
              {p.colors.map((c) => (
                <button key={c.name} title={c.name} aria-label={c.name} onClick={() => pickColor(c.name)} className={`swatch h-9 w-9 ${c.name === color ? "swatch-on" : ""} ${c.soldOut ? "opacity-40" : ""}`} style={{ background: c.hex }} />
              ))}
            </div>
          </div>}

          <div>
            <div className="mb-3 flex items-center justify-between">
              <p className="nav-link">Size</p>
              {p.sizes.length > 1 && sizeGuide && sizeGuide.rows.length > 0 && <button onClick={() => setGuide(true)} className="nav-link underline underline-offset-4">Size guide</button>}
            </div>
            <div className="flex flex-wrap gap-2">
              {p.sizes.map((s) => (
                <button key={s} onClick={() => { setSize(s); setQty((q) => Math.max(1, Math.min(q, sizeLeft(s) ?? 10))); }} className={`h-11 min-w-12 border px-4 text-xs font-semibold uppercase tracking-wider ${sizeLeft(s) === 0 ? "line-through opacity-50" : ""} ${s === size ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-foreground"}`}>{s}</button>
              ))}
            </div>
          </div>

          {left != null && !soon && (
            <div className="flex items-center gap-3">
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full border-2 font-display text-lg font-semibold tabular-nums ${left <= LOW_STOCK ? "border-primary text-primary" : "border-foreground/60"}`}>{left}</span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.2em]">{left === 0 ? "Sold out" : left <= LOW_STOCK ? "Low stock" : "In stock"}</p>
                <p className="text-xs text-muted-foreground">{left === 0 ? `This size is sold out` : `${left <= LOW_STOCK ? "Only " : ""}${left} ${left === 1 ? "piece" : "pieces"} left${size && p.sizes.length > 1 ? ` in size ${size}` : ""}`}</p>
              </div>
            </div>
          )}

          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <p className="nav-link">Quantity</p>
              <span className="text-[10px] uppercase tracking-[.25em] text-muted-foreground">Max {maxQty}</span>
            </div>
            <div className="grid grid-cols-[3.5rem_1fr_3.5rem] items-stretch border border-foreground/70">
              <button onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1} className="h-14 border-r border-border text-lg transition hover:bg-foreground hover:text-background disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-foreground" aria-label="Less">−</button>
              <div className="flex flex-col items-center justify-center">
                <span key={qty} className="font-display text-2xl font-semibold leading-none tabular-nums animate-in fade-in slide-in-from-bottom-1">{String(qty).padStart(2, "0")}</span>
                <span className="mt-1 text-[9px] uppercase tracking-[.3em] text-muted-foreground">{qty === 1 ? "Piece" : "Pieces"}</span>
              </div>
              <button onClick={() => setQty(Math.min(maxQty, qty + 1))} disabled={qty >= maxQty} className="h-14 border-l border-border text-lg transition hover:bg-foreground hover:text-background disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-foreground" aria-label="More">+</button>
            </div>
          </div>

          {available ? (
            ORDERING_ENABLED ? (
              <div>
                <button type="button" onClick={() => { if (!size) { setSizeErr(true); return; } cart.addProduct(p, { color, size, qty }); }} className="btn btn-primary w-full">Add to cart</button>
                {sizeErr && !size && <p className="mt-2 text-xs text-primary">Choose a size first.</p>}
              </div>
            ) : (
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">Order on Instagram</a>
            )
          ) : !soon ? (
            <div className="flex flex-col gap-2">
              <a href={`https://wa.me/${PHONE_NUMBER.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi Vice! Will "${p.name}"${size ? ` in size ${size}` : ""} be restocked?`)}`} target="_blank" rel="noopener noreferrer" className="btn btn-primary w-full">Ask about restock on WhatsApp</a>
              <a href={WHATSAPP_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="btn btn-ghost w-full">Join the channel for restock alerts</a>
            </div>
          ) : (
            <a href={WHATSAPP_CHANNEL_URL} target="_blank" rel="noopener noreferrer" className="btn btn-primary h-auto min-h-12 w-full flex-col gap-1 py-2"><span>Notify me</span><span className="text-[10px] font-medium normal-case tracking-normal opacity-90">Follow us on the WhatsApp channel</span></a>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-8 font-display text-2xl font-semibold uppercase md:text-4xl">You may also like</h2>
          <div className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">{related.map((x) => <ProductCard key={x.id} p={x} />)}</div>
        </section>
      )}

      {guide && sizeGuide && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-5 backdrop-blur-sm" onClick={() => setGuide(false)}>
          <div role="dialog" aria-label="Size guide" className="glass max-h-[90vh] w-full max-w-md overflow-y-auto border border-border p-6" onClick={(e) => e.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-display text-xl font-semibold uppercase">Size guide</h3>
              <button onClick={() => setGuide(false)} aria-label="Close" className="icon-btn">✕</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-muted-foreground"><th className="py-2 pr-3">Size</th>{sizeGuide.columns.map((c) => <th key={c} className="pr-3">{c} (cm)</th>)}</tr></thead>
                <tbody>{sizeGuide.rows.map((r) => <tr key={r.size} className="border-t border-border"><td className="py-2 pr-3 font-semibold">{r.size}</td>{sizeGuide.columns.map((c, i) => <td key={c} className="pr-3 tabular-nums">{r.values[i] || "—"}</td>)}</tr>)}</tbody>
              </table>
            </div>
            {sizeGuide.fitNote && <p className="mt-4 text-xs text-muted-foreground"><span className="font-semibold uppercase tracking-wider text-foreground">Fit · </span>{sizeGuide.fitNote}</p>}
            {sizeGuide.howToMeasure && <p className="mt-2 text-xs text-muted-foreground"><span className="font-semibold uppercase tracking-wider text-foreground">How to measure · </span>{sizeGuide.howToMeasure}</p>}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
