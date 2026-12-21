"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar01Icon, Copy01Icon } from "@hugeicons/core-free-icons";
import type { CampusMetrics, Metrics, Overview, Score } from "@/api/admissions.api";
import { inr, Kpi, LoadError, of, pct, Pill, pl, SectionLabel } from "@/components/admissions/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useCampus, useOverview } from "@/services/admissions.service";
import { useSetup } from "@/store/setup.store";

/*
 * Admissions Home, after Keyed's Admissions v2 Home: the score, a synopsis, the headline numbers, every campus side
 * by side (or one campus's classes), the pipeline through this school's own journey, and this week's visits.
 * One call: GET admissions/overview (?campus_id from the header's campus bar).
 */

const dayLabel = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", o);

/** Good 85+, Average 60 to 84, Low under 60; grey while there are too few applications to judge */
function band(s: Score) {
  if (s.calibrating || s.value == null) return { label: "Calibrating", text: "text-muted-foreground", soft: "bg-secondary text-muted-foreground" };
  if (s.value >= 85) return { label: "Good", text: "text-success", soft: "bg-success-soft text-success" };
  if (s.value >= 60) return { label: "Average", text: "text-warn", soft: "bg-warn-soft text-warn" };
  return { label: "Low", text: "text-error", soft: "bg-error-soft text-error" };
}

/** The score ring: the arc is the score out of 100, in its band's colour */
function ScoreRing({ s, size, stroke, big }: { s: Score; size: number; stroke: number; big?: boolean }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, b = band(s), on = !s.calibrating && s.value != null;
  return (
    <span role="img" aria-label={on ? `Score ${s.value} out of 100, ${b.label}` : "Score calibrating"} className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-secondary" />
        {on && s.value! > 0 && (
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" stroke="currentColor"
            className={b.text} strokeDasharray={`${(c * s.value!) / 100} ${c}`} />
        )}
      </svg>
      <span className={cn("relative font-bold tabular-nums", big ? "text-h1" : "text-small", on ? "text-foreground" : "text-muted-foreground")}>
        {on ? s.value : big ? <span className="text-caption font-semibold">Calibrating</span> : "–"}
      </span>
    </span>
  );
}

const Num = ({ v, sub }: { v: React.ReactNode; sub?: string }) => (
  <TableCell className="text-right tabular-nums">
    <span className={cn("font-semibold", v === 0 && "text-muted-foreground")}>{v}</span>
    {sub && <span className="block text-caption text-muted-foreground">{sub}</span>}
  </TableCell>
);
const Head = ({ children, num }: { children?: React.ReactNode; num?: boolean }) => (
  <TableHead className={cn("h-10 text-caption font-semibold tracking-wider text-muted-foreground uppercase", num && "text-right")}>{children}</TableHead>
);

export function AdmissionsHome() {
  const campus = useCampus();
  console.log("AdmissionsHome campus", campus);
  const { data, error, refetch } = useOverview();
  const school = useSetup((s) => s.school?.name);
  console.log("AdmissionsHome school", data);
  if (error && !data) return <LoadError what="Home" message={(error as ApiError).message} retry={() => void refetch()} />;
  if (!data) return <HomeSkeleton />;

  const all = !campus;
  const m = all ? data.scope : data.campuses[0];
  const scopeName = all ? "All campuses" : data.campuses[0]?.name ?? "";
  const now = new Date(data.now);

  return (
    <div className="flex flex-col">
      <span className="inline-flex w-fit items-center gap-2 rounded-pill bg-secondary px-3 py-1 text-caption font-semibold text-muted-foreground">
        <HugeiconsIcon icon={Calendar01Icon} className="size-4" aria-hidden />
        {now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })} · {now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
      </span>
      <h1 className="mt-3 text-h1 font-bold tracking-tight text-foreground">{scopeName}</h1>
      {school && all && <p className="mt-1 text-small text-muted-foreground">{school}</p>}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ScoreCard m={m} scopeName={scopeName} campuses={all ? data.campuses : []} />
        <Synopsis m={m} scopeName={scopeName} now={data.now} />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Kpi label="Leads" value={m.leads.total} sub={`Not started ${of(m.leads.not_started, m.leads.total)}`} />
        <Kpi label="Applications" value={m.applications} sub={`${of(m.leads.applied, m.leads.total)} leads`} />
        <Kpi label="Visits booked" value={m.visits_booked} sub={`Visited ${of(m.visited, m.applications)}`} />
        <Kpi label="Enrolled" value={m.enrolled} sub={of(m.enrolled, m.applications)} />
        <Kpi label="Fees received" value={inr(m.fees.received)} sub={`From ${pl(m.fees.payments, "payment", "payments")}`} />
      </div>

      {all && data.campuses.length > 1 && (
        <>
          <SectionLabel>Campuses</SectionLabel>
          <Matrix d={data} />
        </>
      )}

      <SectionLabel>Pipeline</SectionLabel>
      <Pipeline m={m} />

      <SectionLabel>Classes</SectionLabel>
      <Classes m={m} />

      <SectionLabel>This week</SectionLabel>
      <Week m={m} />
    </div>
  );
}

function ScoreCard({ m, scopeName, campuses }: { m: Metrics; scopeName: string; campuses: CampusMetrics[] }) {
  const b = band(m.score);
  return (
    <Card className="flex-row flex-wrap items-start gap-6 p-6">
      <div className="flex flex-col items-center gap-3">
        <ScoreRing s={m.score} size={132} stroke={12} big />
        <Pill className={b.soft}>{b.label}</Pill>
      </div>
      <div className="flex min-w-56 flex-1 flex-col gap-3">
        <b className="text-small font-semibold text-foreground">Score · {scopeName}</b>
        <p className="text-small text-muted-foreground">
          Pending with the school <b className="text-foreground tabular-nums">{m.score.pending} of {m.score.of}</b> ({pct(m.score.pending, m.score.of)})
        </p>
        <ul className="flex flex-col divide-y divide-border">
          {m.score.owners.length ? m.score.owners.map((o) => (
            <li key={o.label} className="flex items-center justify-between gap-3 py-2 text-small">
              <span className="truncate text-foreground">{o.label}</span>
              <b className="tabular-nums">{o.n}</b>
            </li>
          )) : <li className="py-2 text-small text-muted-foreground">Nothing is waiting on the school.</li>}
        </ul>
        {campuses.length > 1 && (
          <div className="flex flex-wrap gap-4 border-t pt-3">
            {campuses.map((c) => (
              <span key={c.campus_id} className="flex items-center gap-2">
                <ScoreRing s={c.score} size={38} stroke={5} />
                <span className="flex flex-col"><b className="text-small">{c.name}</b>
                  <span className="text-caption text-muted-foreground">{c.score.calibrating ? "Calibrating" : `${c.score.pending} pending`}</span></span>
              </span>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function Synopsis({ m, scopeName, now }: { m: Metrics; scopeName: string; now: string }) {
  const notify = useSetup((s) => s.notify);
  const s = m.synopsis;
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const copy = async () => {
    const text = [
      `Admissions · ${scopeName} · ${new Date(now).toLocaleDateString("en-IN")}`, "",
      `Score - ${m.score.calibrating ? "Calibrating" : `${m.score.value} (${band(m.score).label})`}`,
      `Pending with school - ${m.score.pending} of ${m.score.of}`,
      `Leads - ${m.leads.total} (new today ${m.leads.today})`,
      `Applications - ${m.applications}`,
      `Visits tomorrow - ${s.visits_tomorrow}`,
      `Offers open - ${s.offers_open}`,
      `Enrolled - ${m.enrolled}`,
      `Fees received - ${inr(m.fees.received)}`,
    ].join("\n");
    try { await navigator.clipboard.writeText(text); notify("Copied the synopsis"); } catch { notify("Couldn't copy. Your browser blocked the clipboard."); }
  };
  const cells: [string, number, string][] = [
    ["New leads today", m.leads.today, `Last 7 days ${m.leads.last7}`],
    ["Visits tomorrow", s.visits_tomorrow, tomorrow.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })],
    ["Offers open", s.offers_open, `${m.accepted} accepted`],
    ["Form not submitted, 7+ days", s.quiet, m.applications ? of(s.quiet, m.applications) : "Nil"],
  ];
  return (
    <Card className="gap-4 p-6">
      <div className="flex items-center justify-between gap-3">
        <b className="text-small font-semibold">Synopsis · {new Date(now).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</b>
        <Button variant="ghost" size="sm" onClick={() => void copy()}><HugeiconsIcon icon={Copy01Icon} data-icon="inline-start" /> Copy</Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {cells.map(([label, v, sub]) => (
          <div key={label} className="flex flex-col gap-1 rounded-2xl bg-secondary p-4">
            <span className="text-caption text-muted-foreground">{label}</span>
            <b className={cn("text-h2 font-bold tabular-nums", !v && "text-muted-foreground")}>{v}</b>
            <span className="text-caption text-muted-foreground">{sub}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Every campus side by side, with the total */
function Matrix({ d }: { d: Overview }) {
  const s = d.scope;
  const rows: [string, (x: Metrics) => React.ReactNode][] = [
    ["Leads", (x) => x.leads.total],
    ["Applications", (x) => x.applications],
    ["Pending with school", (x) => x.score.pending],
    ["Visits booked", (x) => x.visits_booked],
    ["Offered", (x) => x.offered],
    ["Accepted", (x) => x.accepted],
    ["Enrolled", (x) => x.enrolled],
    ["Fees received", (x) => inr(x.fees.received)],
  ];
  return (
    <Card className="p-2">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <Head />
            {d.campuses.map((c) => (
              <Head key={c.campus_id} num>
                <span className="inline-flex items-center gap-2 normal-case tracking-normal"><ScoreRing s={c.score} size={32} stroke={4} /><span className="text-small text-foreground">{c.name}</span></span>
              </Head>
            ))}
            <Head num><span className="inline-flex items-center gap-2 normal-case tracking-normal"><ScoreRing s={s.score} size={32} stroke={4} /><span className="text-small text-foreground">All campuses</span></span></Head>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(([label, f]) => (
            <TableRow key={label}>
              <TableCell className="font-semibold">{label}</TableCell>
              {d.campuses.map((c) => <Num key={c.campus_id} v={f(c)} />)}
              <Num v={f(s)} sub={label === "Leads" && s.leads.no_campus ? `${s.leads.no_campus} with no campus` : undefined} />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

/** Leads, then each step of the published journey: still on it, and moved past it */
function Pipeline({ m }: { m: Metrics }) {
  const n = m.applications, L = m.leads;
  const bar = (here: number, moved: number, width: number) => (
    <span className="flex h-2.5 overflow-hidden rounded-pill bg-secondary" style={{ width: `${Math.max(width, here + moved ? 2 : 0)}%` }}>
      <i className="bg-accent" style={{ flex: here }} /><i className="bg-accent/35" style={{ flex: moved }} />
    </span>
  );
  return (
    <Card className="p-2">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <Head>Step</Head><Head num>Total</Head><Head num>Still here</Head><Head num>Moved on</Head>
            <Head><span className="inline-flex items-center gap-3 normal-case tracking-normal">
              <span className="inline-flex items-center gap-1"><i className="size-2.5 rounded-full bg-accent" />Still here</span>
              <span className="inline-flex items-center gap-1"><i className="size-2.5 rounded-full bg-accent/35" />Moved on</span>
            </span></Head>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="font-semibold">Leads</TableCell>
            <Num v={L.total} sub="100%" /><Num v={L.not_started} sub={`${pct(L.not_started, L.total)} not started`} /><Num v={L.applied} sub={`${pct(L.applied, L.total)} applied`} />
            <TableCell className="w-2/5">{bar(L.not_started, L.applied, 100)}</TableCell>
          </TableRow>
          <TableRow className="hover:bg-transparent">
            <TableCell colSpan={5} className="py-2 text-caption text-muted-foreground">{pl(L.applied, "lead", "leads")} = {pl(n, "child", "children")}</TableCell>
          </TableRow>
          {m.pipeline.map((p, i) => {
            const total = p.here + p.moved;
            return (
              <TableRow key={p.step}>
                <TableCell><span className="inline-flex items-center gap-2"><span className="grid size-6 place-items-center rounded-full bg-secondary text-caption font-semibold">{i + 1}</span><b>{p.label}</b></span></TableCell>
                <Num v={total} sub={n ? `${pct(total, n)} of ${n}` : "–"} />
                <Num v={p.here} sub={total ? pct(p.here, total) : "–"} />
                <Num v={p.moved} sub={total ? pct(p.moved, total) : "–"} />
                <TableCell>{bar(p.here, p.moved, n ? (100 * total) / n : 0)}</TableCell>
              </TableRow>
            );
          })}
          <TableRow className="hover:bg-transparent">
            <TableCell className="font-bold">Enrolled</TableCell><Num v={m.enrolled} sub={n ? `${pct(m.enrolled, n)} of ${n}` : "–"} /><TableCell /><TableCell /><TableCell />
          </TableRow>
          {!m.pipeline.length && (
            <TableRow className="hover:bg-transparent"><TableCell colSpan={5} className="py-6 text-center text-small text-muted-foreground">Publish the journey to see its steps here.</TableCell></TableRow>
          )}
        </TableBody>
      </Table>
    </Card>
  );
}

/** Each academic year's classes: applied, offered, accepted and enrolled */
function Classes({ m }: { m: Metrics }) {
  return (
    <Card className="p-2">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent"><Head>Class</Head><Head num>Applied</Head><Head num>Offered</Head><Head num>Accepted</Head><Head num>Enrolled</Head></TableRow>
        </TableHeader>
        <TableBody>
          {m.classes.map((y) => {
            const t = (k: "applied" | "offered" | "accepted" | "enrolled") => y.grades.reduce((n, r) => n + r[k], 0);
            return [
              <TableRow key={y.year} className="bg-secondary/60 hover:bg-secondary/60">
                <TableCell className="font-bold">{y.year}</TableCell><Num v={t("applied")} /><Num v={t("offered")} /><Num v={t("accepted")} /><Num v={t("enrolled")} />
              </TableRow>,
              ...y.grades.map((r) => (
                <TableRow key={`${y.year}-${r.grade}`}>
                  <TableCell className="pl-6">{r.grade}</TableCell><Num v={r.applied} /><Num v={r.offered} /><Num v={r.accepted} /><Num v={r.enrolled} />
                </TableRow>
              )),
            ];
          })}
          {!m.classes.length && <TableRow className="hover:bg-transparent"><TableCell colSpan={5} className="py-6 text-center text-small text-muted-foreground">No applications yet.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </Card>
  );
}

/** The next seven days' visits, and what's open this week */
function Week({ m }: { m: Metrics }) {
  const s = m.synopsis;
  return (
    <Card className="gap-4 p-6">
      <b className="text-small font-semibold">Visits booked <span className="font-normal text-muted-foreground">{m.visits_booked}</span></b>
      <div className="grid grid-cols-7 gap-2">
        {m.week.map((w) => (
          <div key={w.date} className="flex flex-col items-center gap-1 rounded-2xl bg-secondary py-3">
            <span className="text-caption text-muted-foreground">{dayLabel(w.date, { weekday: "short" })}</span>
            <span className="text-caption text-muted-foreground">{dayLabel(w.date, { day: "numeric", month: "short" })}</span>
            <b className={cn("text-h3 tabular-nums", w.visits ? "text-accent" : "text-muted-foreground")}>{w.visits}</b>
          </div>
        ))}
      </div>
      <ul className="flex flex-col divide-y divide-border">
        {([["Offers open", s.offers_open], ["Form not submitted, 7+ days", s.quiet], ["Visits tomorrow", s.visits_tomorrow]] as const).map(([t, v]) => (
          <li key={t} className="flex items-center justify-between py-2 text-small"><span>{t}</span><Pill className="bg-secondary text-foreground">{v}</Pill></li>
        ))}
      </ul>
    </Card>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy aria-label="Loading Home" className="flex flex-col gap-4">
      <Skeleton className="h-6 w-64 rounded-pill" />
      <Skeleton className="h-9 w-56" />
      <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-64 rounded-4xl" /><Skeleton className="h-64 rounded-4xl" /></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 rounded-4xl" />)}</div>
      <Skeleton className="h-72 rounded-4xl" />
    </div>
  );
}
