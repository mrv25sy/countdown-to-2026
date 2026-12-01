import { createFileRoute } from "@tanstack/react-router";
import { PRIVACY_INTRO, PRIVACY_SECTIONS, PRIVACY_UPDATED } from "@/data/privacy";

const title = "Privacy Policy — Vice";
const description = "How Vice collects, uses and protects your personal information.";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-12 md:py-20">
      <p className="nav-link text-muted-foreground">Legal</p>
      <h1 className="mt-2 font-display text-4xl font-semibold uppercase tracking-wider md:text-5xl">Privacy Policy</h1>
      <p className="mt-3 text-sm text-muted-foreground">Effective & last updated: {PRIVACY_UPDATED}</p>
      <div className="mt-8 space-y-4 text-muted-foreground">{PRIVACY_INTRO.map((p) => <p key={p}>{p}</p>)}</div>
      <div className="mt-10 space-y-10">
        {PRIVACY_SECTIONS.map((s, i) => (
          <section key={s.title} className="border-t border-border pt-6">
            <h2 className="font-display text-xl font-semibold uppercase tracking-wide"><span className="mr-3 text-primary tabular-nums">{String(i + 1).padStart(2, "0")}</span>{s.title}</h2>
            {s.text && <p className="mt-3 text-muted-foreground">{s.text}</p>}
            {s.items && (
              <ul className="mt-3 space-y-2">
                {s.items.map((it) => {
                  const k = it.indexOf(": ");
                  return <li key={it} className="flex gap-3 text-muted-foreground"><span className="mt-2 h-1.5 w-1.5 shrink-0 bg-primary" />{k > 0 && k < 40 ? <span><strong className="text-foreground">{it.slice(0, k)}:</strong>{it.slice(k + 1)}</span> : <span>{it}</span>}</li>;
                })}
              </ul>
            )}
            {s.after && <p className="mt-3 text-muted-foreground">{s.after}</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
