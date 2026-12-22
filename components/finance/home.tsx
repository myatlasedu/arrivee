"use client";

import Link from "next/link";
import { BarsCard } from "@/components/admissions/analytics";
import { dateOnly, inr, Kpi, LoadError, PageTitle, pl, SectionLabel } from "@/components/admissions/ui";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { FINANCE_PAGES } from "@/lib/setup-sections";
import { useFinanceSummary } from "@/services/finance.service";

/*
 * Finance's Home: what came in (all time and today), what waits to be checked, what was rejected; the last 14 days;
 * and the money split by campus, fee and how families paid. One call (finance/payments/summary/), shared with the menu.
 */

export function FinanceHome() {
  const { data: s, error, refetch } = useFinanceSummary();
  const title = (
    <PageTitle title="Finance" sub="The fees families pay for admission: what came in, what's waiting for you to check, and how families pay.">
      <Link href={`${FINANCE_PAGES.payments}?status=pending`} className={buttonVariants()}>Check receipts</Link>
    </PageTitle>
  );
  if (error && !s) return <div className="flex flex-col gap-6">{title}<LoadError what="The figures" message={error.message} retry={() => void refetch()} /></div>;
  if (!s) return <div className="flex flex-col gap-6">{title}<div aria-busy aria-label="Loading the figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div></div>;

  const max = Math.max(1, ...s.days.map((d) => Number(d.amount)));
  const split = (rows: typeof s.campuses) => rows.map((r) => ({ label: r.label, value: r.count, share: inr(r.amount) }));
  return (
    <div className="flex flex-col gap-6">
      {title}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Received" value={inr(s.received.amount)} sub={pl(s.received.count, "payment", "payments")} />
        <Link href={`${FINANCE_PAGES.payments}?status=pending`} className="rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <Kpi label="To check" value={s.to_check.count} sub={s.to_check.count ? `${inr(s.to_check.amount)} in receipts` : "Nothing waiting"} />
        </Link>
        <Kpi label="Today" value={inr(s.today.amount)} sub={pl(s.today.count, "payment", "payments")} />
        <Link href={`${FINANCE_PAGES.payments}?status=failed`} className="rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <Kpi label="Rejected" value={s.rejected.count} sub="Receipts sent back to the family" />
        </Link>
      </div>

      <section>
        <SectionLabel className="mt-2">The last 14 days</SectionLabel>
        <Card className="p-5">
          <ol aria-label="Received each day" className="flex h-40 items-end gap-1.5">
            {s.days.map((d) => (
              <li key={d.date} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${dateOnly(d.date)}: ${inr(d.amount)}, ${pl(d.count, "payment", "payments")}`}>
                <span className="sr-only">{dateOnly(d.date)}: {inr(d.amount)}</span>
                <i aria-hidden className="block rounded-t-thumb bg-accent" style={{ height: `${Number(d.amount) ? Math.max(3, (100 * Number(d.amount)) / max) : 0}%` }} />
              </li>
            ))}
          </ol>
          <div aria-hidden className="mt-2 flex justify-between text-caption text-muted-foreground"><span>{dateOnly(s.days[0].date)}</span><span>Today</span></div>
        </Card>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <BarsCard title="By campus" unit="approved" rows={split(s.campuses)} />
        <BarsCard title="By fee" unit="approved" rows={split(s.kinds)} />
        <BarsCard title="How families paid" unit="approved" rows={split(s.methods)} />
      </div>
    </div>
  );
}
