"use client";

import Link from "next/link";
import type { Bar } from "@/api/admissions.api";
import { inr, LoadError, PageTitle, pct, pl, SectionLabel } from "@/components/admissions/ui";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { campusHref, useAdmissionsAnalytics, useCampus } from "@/services/admissions.service";

/*
 * Analytics, after Keyed's Admissions v2 Analytics: a card of bars for progress, step, class, programme, fees, source,
 * channel and payment method, then the campuses side by side. One call for the page.
 */

type Row = Bar & { share?: string; href?: string };

/** Label, a bar scaled to the largest, the count and its share; a bar with a link opens the children behind it */
export function BarsCard({ title, unit, rows }: { title: string; unit?: string; rows: Row[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((n, r) => n + r.value, 0);
  return (
    <Card className="gap-3 p-5">
      <h2 className="flex items-baseline gap-2 text-h3 font-semibold">{title}{unit && <span className="text-small font-normal text-muted-foreground">{unit}</span>}</h2>
      {rows.length ? (
        <ul className="-mx-2 flex flex-col">
          {rows.map((r) => {
            const share = r.share ?? pct(r.value, total);
            const body = (
              <>
                <span className="truncate" title={r.label}>{r.label}</span>
                <span aria-hidden className="h-3"><i className="block h-full rounded-r-thumb bg-accent" style={{ width: `${r.value ? Math.max(1.5, (100 * r.value) / max) : 0}%` }} /></span>
                <span className="text-right whitespace-nowrap"><b className="font-bold tabular-nums">{r.value}</b>{share && <span className="ml-1.5 text-caption text-muted-foreground tabular-nums">{share}</span>}</span>
              </>
            );
            const cls = "grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-container px-2 py-1.5 text-small sm:grid-cols-[10rem_minmax(0,1fr)_4.5rem]";
            return (
              <li key={r.label}>
                {r.href ? <Link href={r.href} className={cn(cls, "transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus")}>{body}</Link> : <div className={cls}>{body}</div>}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-small text-muted-foreground">Nothing to show yet</p>}
    </Card>
  );
}

const COLUMNS = [["leads", "Leads"], ["applications", "Applications"], ["submitted", "Form sent"], ["fee", "Fee paid"], ["visit", "Visit booked"], ["enrolled", "Enrolled"], ["dropped", "Dropped"]] as const;

export function AnalyticsPage() {
  const campus = useCampus();
  const { data: a, error, refetch } = useAdmissionsAnalytics();
  if (error && !a) return <LoadError what="Analytics" message={error.message} retry={() => void refetch()} />;
  const title = <PageTitle title="Analytics" sub="How far children have come, what they applied for, how families pay and how they found you." />;
  if (!a) return <div className="flex flex-col gap-6">{title}<div aria-busy aria-label="Loading analytics" className="grid gap-4 lg:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}</div></div>;

  const n = a.applications;
  return (
    <div className="flex flex-col gap-6">
      {title}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <BarsCard title="Progress" unit={`of ${pl(n, "child", "children")}`}
          rows={[{ label: "Applications", value: n, share: pct(n, n) }, ...a.steps.map((s) => ({ label: `${s.label} done`, value: s.reached, share: pct(s.reached, n) })), { label: "Enrolled", value: a.enrolled, share: pct(a.enrolled, n) }]} />
        <BarsCard title="Step today" unit="children"
          rows={a.steps.map((s, i) => ({ label: `${i + 1} ${s.label}`, value: s.here, share: "", href: campusHref("/admission/applications", campus, `stage=${encodeURIComponent(s.stage)}&step=${encodeURIComponent(s.step)}`) }))} />
        <BarsCard title="Class" unit="children" rows={a.classes} />
        <BarsCard title="Programme" unit="children" rows={a.programmes} />
        <BarsCard title="Fee payments" unit={`${inr(a.fees.amount)} received`}
          rows={[{ label: "Approved", value: a.fees.approved }, { label: "Receipt to check", value: a.fees.to_check }, { label: "Not accepted", value: a.fees.not_accepted }]} />
        <BarsCard title="Payment method" unit="approved payments" rows={a.fees.methods} />
        <BarsCard title="Source" unit="what families say" rows={a.heard} />
        <BarsCard title="Channel" unit="leads" rows={a.sources} />
      </div>

      {a.campuses && a.campuses.length > 1 && (
        <section>
          <SectionLabel className="mt-2">Campuses</SectionLabel>
          <Card className="p-2">
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Campus</TableHead>{COLUMNS.map(([k, l]) => <TableHead key={k} className="text-right">{l}</TableHead>)}</TableRow></TableHeader>
              <TableBody>
                {a.campuses.map((c) => (
                  <TableRow key={c.campus_id}>
                    <TableCell><Link href={campusHref("/admission/analytics", String(c.campus_id))} className="font-semibold underline-offset-4 hover:underline">{c.name}</Link></TableCell>
                    {COLUMNS.map(([k]) => <TableCell key={k} className="text-right tabular-nums">{c[k]}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </section>
      )}
    </div>
  );
}
