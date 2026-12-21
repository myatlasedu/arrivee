"use client";

import { useState } from "react";
import { Kpi, LoadError, PageTitle, pct } from "@/components/admissions/ui";
import { Labelled } from "@/components/setup/canvas";
import { control } from "@/components/setup/ui";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useAnalytics } from "@/services/reception.service";
import { mins } from "@/components/reception/ui";

/*
 * The desk's figures over a date range (the last 30 days by default): how many came, how long they waited for their
 * host and stayed, and visitors by purpose, gate, hour of arrival and day. One call: reception/analytics/.
 */

const day = (d: Date) => d.toLocaleDateString("en-CA");
const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return day(d); };

/** Bars as rows, each its share of the largest */
function Bars({ title, rows, empty }: { title: string; rows: { label: string; count: number }[]; empty: string }) {
  const top = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card className="gap-3 p-5">
      <b className="text-small font-semibold">{title}</b>
      {rows.length ? (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-5 items-center gap-3 text-small">
              <span className="col-span-2 truncate text-muted-foreground">{r.label}</span>
              <span className="col-span-3 flex items-center gap-2">
                <span className="h-2 rounded-pill bg-accent" style={{ width: pct(r.count, top) }} aria-hidden />
                <span className="tabular-nums">{r.count}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="py-4 text-center text-small text-muted-foreground">{empty}</p>}
    </Card>
  );
}

/** Columns over time or the hours of the day */
function Columns({ title, rows }: { title: string; rows: { label: string; count: number }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.count));
  return (
    <Card className="gap-3 p-5">
      <b className="text-small font-semibold">{title}</b>
      <div className="flex h-40 items-end gap-1" role="img" aria-label={`${title}: ${rows.map((r) => `${r.label} ${r.count}`).join(", ")}`}>
        {rows.map((r) => (
          <span key={r.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${r.label}: ${r.count}`}>
            <span className={cn("w-full rounded-t-md", r.count ? "bg-accent" : "bg-secondary")} style={{ height: r.count ? pct(r.count, top) : "4%" }} />
          </span>
        ))}
      </div>
      <div className="flex justify-between text-caption text-muted-foreground"><span>{rows[0]?.label}</span><span>{rows.at(-1)?.label}</span></div>
    </Card>
  );
}

export function DeskAnalytics() {
  const [from, setFrom] = useState(ago(29));
  const [to, setTo] = useState(day(new Date()));
  const stats = useAnalytics(from, to);
  const s = stats.data;
  const hour = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString("en-IN", { hour: "numeric" });

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageTitle title="Desk analytics" sub="Who came, when, why, and how long they waited for their host.">
        <div className="flex flex-wrap items-end gap-3">
          <Labelled id="an-from" label="From"><input id="an-from" type="date" value={from} max={to} className={control} onChange={(e) => setFrom(e.target.value)} /></Labelled>
          <Labelled id="an-to" label="To"><input id="an-to" type="date" value={to} min={from} className={control} onChange={(e) => setTo(e.target.value)} /></Labelled>
        </div>
      </PageTitle>
      {from > to && <p role="alert" className="text-small text-destructive">The start date is after the end date. Pick a start on or before {to}.</p>}

      {stats.error && !s ? <LoadError what="The desk's figures" message={(stats.error as ApiError).message} retry={() => void stats.refetch()} />
        : !s ? <div className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28 rounded-4xl" />)}</div>
          : (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
                <Kpi label="Visits" value={s.total} />
                <Kpi label="Came" value={s.came} sub={pct(s.came, s.total)} />
                <Kpi label="Didn't come" value={s.no_show} />
                <Kpi label="Turned away" value={s.turned_away} />
                <Kpi label="Average wait for host" value={s.avg_wait == null ? "–" : mins(s.avg_wait)} sub={s.avg_wait == null ? "Mark Host came to measure it" : undefined} />
                <Kpi label="Average stay" value={s.avg_stay == null ? "–" : mins(s.avg_stay)} sub={`${s.host_alerts} host alerts`} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <Columns title="Visits by day" rows={s.by_day.map((d) => ({ label: new Date(`${d.day}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }), count: d.count }))} />
                <Columns title="Arrivals by hour" rows={s.by_hour.map((h) => ({ label: hour(h.hour), count: h.count }))} />
                <Bars title="By purpose" rows={s.by_purpose} empty="No visits in these dates." />
                <Bars title="By gate" rows={s.by_gate} empty="No visits in these dates." />
              </div>
            </>
          )}
    </div>
  );
}
