"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, UserAdd01Icon } from "@hugeicons/core-free-icons";
import type { Visit } from "@/api/gate.api";
import { LoadError, PageTitle, pl } from "@/components/admissions/ui";
import { LiveClock, VisitRows, VisitSearch } from "@/components/gate/home";
import { VisitActions } from "@/components/gate/ui";
import { LONG_WAIT_MINUTES, minutesSince, OVERSTAY_MINUTES, ReceptionActions, TimeChip, WatchFlag } from "@/components/reception/ui";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { RECEPTION_PATH } from "@/lib/setup-sections";
import { cn } from "@/lib/utils";
import { useDesk, useToday, useTodayVisits, useVisitList } from "@/services/gate.service";

/*
 * Reception's day on one screen: today's numbers, the arrivals by time, and what needs the desk now (walk-ins to
 * approve, visitors waiting too long for their host, anyone on campus too long). Three calls: today/, today's list,
 * and every visit still waiting for approval (any day).
 */

/** Chips reception adds to every visitor row: the watch flag and how long they've waited or stayed */
export const deskChips = (v: Visit) => <><WatchFlag v={v} /><TimeChip v={v} /></>;

const TILES = [
  ["Expected", "expected", "expected"], ["Waiting approval", "pending", "pending"], ["On campus", "on_site", "checked_in"],
  ["Left", "checked_out", "checked_out"], ["Admission visits", "admissions", ""], ["Turned away", "turned_away", "rejected"],
] as const;

export function ReceptionToday() {
  const desk = useDesk().data;
  const today = useToday();
  const list = useTodayVisits();
  const pending = useVisitList({ when: "all", status: "pending" });
  const t = today.data;
  const visits = list.data ?? [];
  const onSite = visits.filter((v) => v.status === "checked_in");
  const waiting = onSite.filter((v) => !v.met_at && minutesSince(v.checked_in_at) >= LONG_WAIT_MINUTES && minutesSince(v.checked_in_at) < OVERSTAY_MINUTES);
  const overstay = onSite.filter((v) => minutesSince(v.checked_in_at) >= OVERSTAY_MINUTES);
  const approvals = pending.data?.results ?? [];
  const now = approvals.length + waiting.length + overstay.length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <PageTitle title="Reception today" sub={desk ? (desk.campuses.length === 1 ? desk.campuses[0].name : "Every campus") : undefined}>
        <LiveClock />
      </PageTitle>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {TILES.map(([label, key, status]) => {
          const body = (
            <Card className={cn("h-full gap-1 p-4 transition-colors duration-150", status && "hover:bg-muted/60", key === "pending" && t?.pending && "border-warn bg-warn-soft")}>
              <span className="text-small text-muted-foreground">{label}</span>
              {t ? <b className="text-h2 font-bold tabular-nums">{t[key]}</b> : <Skeleton className="h-8 w-10" />}
            </Card>
          );
          return status ? <Link key={key} href={`${RECEPTION_PATH}/visitors?status=${status}`} className="rounded-4xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">{body}</Link> : <div key={key}>{body}</div>;
        })}
      </div>

      <VisitSearch extra={deskChips} />

      <div className="grid items-start gap-6 lg:grid-cols-5">
        <section className="flex flex-col gap-3 lg:col-span-3">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-h3 font-bold tracking-tight">Arrivals today</h2>
            <Link href={`${RECEPTION_PATH}/add`} className="inline-flex items-center gap-1 text-small font-semibold text-accent hover:underline"><HugeiconsIcon icon={UserAdd01Icon} className="size-4" aria-hidden /> Add a visitor</Link>
          </div>
          <Card className="p-2">
            {list.error && !list.data ? <LoadError what="Today's visitors" message={(list.error as ApiError).message} retry={() => void list.refetch()} />
              : !list.data ? <div className="flex flex-col gap-2 p-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}</div>
                : visits.length ? <VisitRows visits={visits} actions extra={deskChips} />
                  : <p className="px-4 py-8 text-center text-small text-muted-foreground">Nobody is booked today. Walk-ins you or the gate add show here.</p>}
          </Card>
        </section>

        <section className="flex flex-col gap-3 lg:col-span-2">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-h3 font-bold tracking-tight">Needs you now</h2>
            {now > 0 && <span className="text-caption font-semibold text-muted-foreground">{pl(now, "thing", "things")}</span>}
          </div>
          <Card className="gap-0 p-2">
            {pending.error && !pending.data ? <LoadError what="Visitors to approve" message={(pending.error as ApiError).message} retry={() => void pending.refetch()} />
              : !pending.data || !list.data ? <div className="flex flex-col gap-2 p-3">{[0, 1].map((i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
                : !now ? (
                  <p className="flex flex-col items-center gap-2 px-4 py-8 text-center text-small text-muted-foreground">
                    <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-6 text-success" aria-hidden />
                    Nothing waiting on the desk. New walk-ins from the gate show here.
                  </p>
                ) : (
                  <ul className="flex flex-col">
                    {approvals.map((v) => <NeedRow key={`a${v.id}`} v={v} why={`${v.source_label}${v.gate_name ? ` at ${v.gate_name}` : ""}, waiting for you to approve`} />)}
                    {waiting.map((v) => <NeedRow key={`w${v.id}`} v={v} why={`${v.host_name ? `${v.host_name} hasn't come` : "No host chosen"} after ${minutesSince(v.checked_in_at)} minutes`} />)}
                    {overstay.map((v) => <NeedRow key={`o${v.id}`} v={v} why="On campus longer than expected. Check they're still here, or check them out." />)}
                  </ul>
                )}
          </Card>
        </section>
      </div>
    </div>
  );
}

/** One thing for the desk to do: who, why, and the buttons to do it */
function NeedRow({ v, why }: { v: Visit; why: string }) {
  return (
    <li className="flex flex-col gap-2 rounded-2xl px-3 py-3 transition-colors duration-150 hover:bg-muted">
      <Link href={`${RECEPTION_PATH}/visitors/${v.id}`} className="flex flex-col rounded-xl focus-visible:outline-2 focus-visible:outline-focus">
        <span className="flex flex-wrap items-center gap-2"><b className="text-small font-semibold">{v.name}</b><WatchFlag v={v} /><TimeChip v={v} /></span>
        <span className="text-caption text-muted-foreground">{why}</span>
      </Link>
      <span className="flex flex-wrap gap-2"><VisitActions v={v} size="sm" /><ReceptionActions v={v} size="sm" /></span>
    </li>
  );
}

