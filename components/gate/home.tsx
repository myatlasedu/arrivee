"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { QrCodeIcon, Search01Icon, UserAdd01Icon } from "@hugeicons/core-free-icons";
import { pageVisits, type Visit } from "@/api/gate.api";
import { Kpi, LoadError, PageTitle } from "@/components/admissions/ui";
import { timeOf, VisitActions, VisitStatus } from "@/components/gate/ui";
import { Who } from "@/components/setup/data-table";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { GATE_PATH } from "@/lib/setup-sections";
import { cn } from "@/lib/utils";
import { useDesk, useSearchVisits, useToday } from "@/services/gate.service";

/*
 * Today at the gate, after myaisee's Today's Visitor: today's numbers, a search, Scan a pass and Add a visitor, and
 * who is expected next with their check-in button. Two calls on load: today's numbers and today's list.
 */

function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function GateToday() {
  const desk = useDesk().data;
  const today = useToday();
  const [text, setText] = useState("");
  const q = useDebounced(text.trim());
  const found = useSearchVisits(q);
  // Today's visitors, soonest first: who is coming next
  const list = useQuery({ queryKey: ["gate", "visitors", "today-list"], queryFn: () => pageVisits({ page: 1, pageSize: 50, q: "", filters: {} }), staleTime: 30_000, refetchInterval: 60_000 });
  const next = list.data?.results.filter((v) => ["pending", "expected", "checked_in"].includes(v.status)) ?? [];
  const t = today.data;
  const tile = (status: string) => `${GATE_PATH}/visitors?status=${status}`;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageTitle title="Today at the gate" sub={desk ? [desk.gate_name, desk.campuses.length === 1 ? desk.campuses[0].name : "Every campus"].filter(Boolean).join(", ") : undefined} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {([["Expected", t?.expected, "expected"], ["Waiting for approval", t?.pending, "pending"], ["On campus now", t?.on_site, "checked_in"], ["Left", t?.checked_out, "checked_out"]] as const).map(([label, value, status]) => (
          <Link key={label} href={tile(status)} className="rounded-4xl focus-visible:outline-2 focus-visible:outline-focus">
            <Kpi label={label} value={value} />
          </Link>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link href={`${GATE_PATH}/scan`} className={cn(buttonVariants({ size: "lg" }), "h-14 text-body")}><HugeiconsIcon icon={QrCodeIcon} data-icon="inline-start" /> Scan a pass</Link>
        <Link href={`${GATE_PATH}/add`} className={cn(buttonVariants({ size: "lg", variant: "outline" }), "h-14 text-body")}><HugeiconsIcon icon={UserAdd01Icon} data-icon="inline-start" /> Add a visitor</Link>
      </div>

      <Card className="gap-3 p-5">
        <InputGroup>
          <InputGroupAddon><HugeiconsIcon icon={Search01Icon} /></InputGroupAddon>
          <InputGroupInput type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a visitor by name, mobile or pass code" aria-label="Find a visitor" />
        </InputGroup>
        {q.length >= 2 && (
          found.isPending ? <Skeleton className="h-14 rounded-2xl" />
            : found.data?.length ? <VisitRows visits={found.data.slice(0, 8)} />
              : <p className="py-3 text-center text-small text-muted-foreground">No visitor matches “{q}”. Try their mobile number or pass code.</p>
        )}
      </Card>

      <section className="flex flex-col gap-3">
        <h2 className="text-h3 font-bold tracking-tight">Arriving today</h2>
        <Card className="p-2">
          {list.error && !list.data ? <LoadError what="Today's visitors" message={(list.error as ApiError).message} retry={() => void list.refetch()} />
            : !list.data ? <div className="flex flex-col gap-2 p-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}</div>
              : next.length ? <VisitRows visits={next} actions />
                : <p className="px-4 py-8 text-center text-small text-muted-foreground">Nobody else is expected today. Add a walk-in with Add a visitor.</p>}
        </Card>
      </section>
    </div>
  );
}

/** Visitors as rows: who, when and why, their status, and (on the home list) their next action */
export function VisitRows({ visits, actions }: { visits: Visit[]; actions?: boolean }) {
  return (
    <ul className="flex flex-col">
      {visits.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors duration-150 hover:bg-muted">
          <Link href={`${GATE_PATH}/visitors/${v.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-focus">
            <span className="w-16 shrink-0 text-small font-semibold tabular-nums">{timeOf(v.expected_at)}</span>
            <span className="min-w-0 flex-1"><Who name={v.name} sub={[v.child_name ? `About ${v.child_name}` : v.purpose_label, v.host_name && `meeting ${v.host_name}`, v.party_size > 1 && `${v.party_size} people`].filter(Boolean).join(" · ")} /></span>
            <VisitStatus v={v} />
          </Link>
          {actions && <VisitActions v={v} size="sm" />}
        </li>
      ))}
    </ul>
  );
}
