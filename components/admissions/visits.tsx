"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon, Calendar03Icon } from "@hugeicons/core-free-icons";
import type { VisitAction, VisitRow } from "@/api/admissions.api";
import { familyHref } from "@/components/admissions/leads";
import { Kpi, LoadError, PageTitle, Pill } from "@/components/admissions/ui";
import { Who } from "@/components/setup/data-table";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ApiError } from "@/lib/http";
import { useCampus, useVisitAction, useVisits } from "@/services/admissions.service";
import { useSetup } from "@/store/setup.store";

/*
 * Visit day, after Keyed's Admissions v2: the families visiting on a day, and checking them in (which completes the
 * journey's Visit day step), out, or marking them as not come. One call per day and campus.
 */

const TONE: Record<string, string> = {
  pending: "bg-warn-soft text-warn", expected: "bg-accent-soft text-accent", checked_in: "bg-success-soft text-success",
  checked_out: "bg-secondary text-foreground", no_show: "bg-error-soft text-error", cancelled: "bg-secondary text-muted-foreground", rejected: "bg-error-soft text-error",
};
/** What can be done next, from each status */
const NEXT: Record<string, [VisitAction, string][]> = {
  pending: [["approve", "Approve"], ["cancel", "Cancel"]],
  expected: [["check_in", "Check in"], ["no_show", "Didn't come"], ["cancel", "Cancel"]],
  checked_in: [["check_out", "Check out"]],
};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shift = (day: string, n: number) => { const d = new Date(`${day}T00:00:00`); d.setDate(d.getDate() + n); return iso(d); };
const time = (at: string) => new Date(at).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export function VisitDayPage() {
  const campus = useCampus();
  const [day, setDay] = useState(() => iso(new Date()));
  const { data, error, refetch } = useVisits(day);
  const act = useVisitAction();
  const notify = useSetup((s) => s.notify);
  const today = iso(new Date());
  const n = (statuses: string[]) => data?.filter((v) => statuses.includes(v.status)).length;

  const run = async (v: VisitRow, action: VisitAction, label: string) => {
    try {
      await act.mutateAsync({ id: v.id, action });
      notify(`${v.child_name || v.name}: ${label.toLowerCase()}`);
    } catch (e) {
      notify(`Not changed: ${(e as Error).message}`);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Visit day" sub="Families visiting the campus. Checking a family in completes their Visit day step.">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" aria-label="The day before" onClick={() => setDay(shift(day, -1))}><HugeiconsIcon icon={ArrowLeft01Icon} /></Button>
          <Input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Day" className="w-40" />
          <Button variant="outline" size="icon" aria-label="The day after" onClick={() => setDay(shift(day, 1))}><HugeiconsIcon icon={ArrowRight01Icon} /></Button>
          {day !== today && <Button variant="ghost" onClick={() => setDay(today)}>Today</Button>}
        </div>
      </PageTitle>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Booked" value={data?.length} sub={new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} />
        <Kpi label="Still to come" value={n(["pending", "expected"])} />
        <Kpi label="Checked in" value={n(["checked_in", "checked_out"])} />
        <Kpi label="Didn't come or cancelled" value={n(["no_show", "cancelled", "rejected"])} />
      </div>

      <Card className="gap-0 p-2">
        {error && !data ? <LoadError what="The visits" message={(error as ApiError).message} retry={() => void refetch()} />
          : !data ? <div className="flex flex-col gap-3 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-2xl" />)}</div>
            : !data.length ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon"><HugeiconsIcon icon={Calendar03Icon} /></EmptyMedia>
                  <EmptyTitle>No family visits on this day</EmptyTitle>
                  <EmptyDescription>Families book a visit from their portal, in a slot set under Visit slots.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    {["Time", "Family", "Gate", "Status", ""].map((h, i) => <TableHead key={i} className="h-10 text-caption font-semibold tracking-wider text-muted-foreground uppercase">{h}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...data].sort((a, b) => a.expected_at.localeCompare(b.expected_at)).map((v) => (
                    <TableRow key={v.id}>
                      <TableCell className="font-semibold tabular-nums">{time(v.expected_at)}</TableCell>
                      <TableCell>
                        {v.family
                          ? <Link href={familyHref(v.family, campus)} className="hover:underline"><Who name={v.child_name || v.name} sub={[v.name, v.phone_number].filter(Boolean).join(" · ")} /></Link>
                          : <Who name={v.name} sub={v.phone_number} />}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{v.gate_name || "Any gate"}</TableCell>
                      <TableCell><Pill className={TONE[v.status]}>{v.status_label}</Pill></TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex flex-wrap justify-end gap-1">
                          {(NEXT[v.status] ?? []).map(([action, label]) => (
                            <Button key={action} size="sm" variant={action === "check_in" ? "default" : action === "cancel" ? "ghost" : "outline"}
                              disabled={act.isPending} onClick={() => void run(v, action, label)}>{label}</Button>
                          ))}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
      </Card>
    </div>
  );
}
