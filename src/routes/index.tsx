import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowUpRight, Asterisk } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({ meta: [
    { title: "2026 — Year in Progress" },
    { name: "description", content: "Watch 2026 unfold. A live year progress bar, countdown, and a little perspective on every day." },
    { property: "og:title", content: "2026 — Year in Progress" },
    { property: "og:description", content: "Every day counts. Follow the progress of 2026 and count down to a new year." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
});

const DAY = 86_400_000;
const start = Date.UTC(2026, 0, 1);
const end = Date.UTC(2027, 0, 1);

function Index() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = now === null ? 0 : Math.max(0, Math.min(end - start, now - start));
  const progress = elapsed / (end - start) * 100;
  const remaining = now === null ? 0 : Math.max(0, end - Math.max(start, now));
  const completedDays = Math.floor(elapsed / DAY);
  const days = Math.floor(remaining / DAY);
  const hours = Math.floor(remaining / 3_600_000) % 24;
  const minutes = Math.floor(remaining / 60_000) % 60;
  const seconds = Math.floor(remaining / 1000) % 60;
  const dateLabel = now === null ? "—" : new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(now).toUpperCase();
  const stats = [{ value: days, label: "Days remaining" }, { value: hours, label: "Hours" }, { value: minutes, label: "Minutes" }, { value: seconds, label: "Seconds" }];

  return (
    <div className="year-page">
      <header className="page-header">
        <div className="wordmark"><Asterisk size={23} strokeWidth={1.8} /> year in progress</div>
        <div className="header-date">{dateLabel} · UTC</div>
      </header>
      <main>
        <section className="year-intro">
          <div className="eyebrow">A little perspective on time</div>
          <div className="year-heading">
            <h1>2026<span className="text-primary">.</span></h1>
            <div className="year-note">Not gone. Not yet.<span>Make the rest count.</span></div>
          </div>
        </section>
        <section className="progress-section" aria-label="2026 progress">
          <div className="progress-label">
            <div className="percentage">{now === null ? "—" : progress.toFixed(4)}<span>%</span></div>
            <div className="progress-caption"><i className="live-dot" />{progress >= 100 ? "YEAR COMPLETE" : "OF THE YEAR COMPLETE"}</div>
          </div>
          <progress className="year-progress" value={progress} max={100} aria-label="Percentage of 2026 elapsed" />
          <div className="progress-endpoints"><span>01 JAN 2026</span><span>01 JAN 2027</span></div>
        </section>
        <section className="stats" aria-label="Countdown to 2027">
          {stats.map(stat => <div className="stat" key={stat.label}><div className="stat-number">{now === null ? "—" : String(stat.value).padStart(2, "0")}</div><div className="stat-label">{stat.label}</div></div>)}
        </section>
        <section className="calendar-section">
          <div className="calendar-heading"><h2>The year, one day at a time</h2><span>365 DAYS. ONE YEAR.</span></div>
          <div className="day-grid" aria-label={`${completedDays} of 365 days completed`}>
            {Array.from({ length: 365 }, (_, i) => {
              const isPast = now !== null && i < completedDays;
              const isToday = now !== null && i === completedDays && elapsed < end - start && now >= start;
              const dayLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" }).format(start + i * DAY);
              return <div key={i} className={`day${isPast ? " past" : ""}${isToday ? " today" : ""}`} title={`${dayLabel}${isToday ? " · Today" : isPast ? " · Completed" : " · Ahead"}`} />;
            })}
          </div>
          <div className="calendar-bottom"><span className="calendar-summary">{now === null ? "—" : completedDays} days behind us. {now === null ? "—" : 365 - completedDays} still to write.</span><div className="legend"><span><i className="past-key" />Passed</span><span><i className="today-key" />Today</span><span><i />Ahead</span></div></div>
        </section>
      </main>
      <footer className="page-footer"><span>Time moves. So do you.</span><span className="footer-signature">ONWARD TO 2027 <ArrowUpRight size={13} /></span></footer>
    </div>
  );
}
