"use client";

import { useEffect, useState } from "react";
import { useDebounce } from "@/hooks/use-debounce";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { QrCodeIcon, Search01Icon, UserAdd01Icon } from "@hugeicons/core-free-icons";
import type { Visit } from "@/api/gate.api";
import { LoadError, PageTitle } from "@/components/admissions/ui";
import { timeOf, VisitActions, VisitStatus } from "@/components/gate/ui";
import { ReceptionActions } from "@/components/reception/ui";
import { Who } from "@/components/setup/data-table";
import { Card } from "@/components/ui/card";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { useDesk, useDeskArea, useDeskPath, useSearchVisits, useToday, useTodayVisits } from "@/services/gate.service";

/*
 * Today at the gate, as a live operations console: a clock that ticks, the number on campus right now (the one
 * figure the desk acts on), the two things to do next (scan, add), and the day's movement as a four-up strip.
 * Search and the arriving queue sit below it. Two calls on load: today's numbers and today's list.
 */

/** A pulsing green dot: the gate is live */
function LiveDot() {
  return (
    <span className="relative flex size-2.5" aria-hidden>
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
      <span className="relative inline-flex size-2.5 rounded-full bg-success" />
    </span>
  );
}

/** The header's live clock: the time now, ticking, with today's date */
export function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const time = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const date = now.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  return (
    <div className="inline-flex h-9 items-center gap-2.5 rounded-pill bg-foreground px-4 text-caption font-semibold text-background">
      <LiveDot />
      <span className="uppercase tracking-widest text-background/60">Live</span>
      <span className="tabular-nums">{time}</span>
      <span className="hidden text-background/60 sm:inline">{date}</span>
    </div>
  );
}

/** The four movement figures under the live number: label, the day's count, and which log status they open */
const MINIS = [
  ["Expected", "expected", "expected"],
  ["Waiting", "pending", "pending"],
  ["Left", "checked_out", "checked_out"],
  ["Turned away", "turned_away", "rejected"],
] as const;

export function GateToday() {
  const desk = useDesk().data;
  const today = useToday();
  // Today's visitors, soonest first: who is coming next
  const GATE_PATH = useDeskPath();
  const list = useTodayVisits();
  const next = list.data?.filter((v) => ["pending", "expected", "checked_in"].includes(v.status)) ?? [];
  const t = today.data;
  const tile = (status: string) => `${GATE_PATH}/visitors?status=${status}`;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageTitle title="Today at the gate" sub={desk ? [desk.gate_name, desk.campuses.length === 1 ? desk.campuses[0].name : "Every campus"].filter(Boolean).join(", ") : undefined}>
        <LiveClock />
      </PageTitle>

      {/* The live console: the one number the desk acts on, its two next actions, and the day's movement */}
      <section className="overflow-hidden rounded-4xl bg-side text-side-fg shadow-float">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 p-6 sm:p-7">
          <div className="flex flex-col gap-2">
            <span className="inline-flex items-center gap-2 text-caption font-semibold uppercase tracking-wider text-side-muted">
              <LiveDot /> On campus now
            </span>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <b className="text-display leading-none font-bold tracking-tight tabular-nums">{t?.on_site ?? "–"}</b>
              <span className="text-small text-side-muted">of {t?.total ?? 0} visitors today</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`${GATE_PATH}/scan`} className="inline-flex h-12 items-center gap-2 rounded-pill bg-side-on px-5 text-body font-semibold text-side-on-fg transition-colors duration-150 hover:bg-side-on/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <HugeiconsIcon icon={QrCodeIcon} /> Scan a pass
            </Link>
            <Link href={`${GATE_PATH}/add`} className="inline-flex h-12 items-center gap-2 rounded-pill border border-side-line px-5 text-body font-semibold text-side-fg transition-colors duration-150 hover:bg-side-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <HugeiconsIcon icon={UserAdd01Icon} /> Add a visitor
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px border-t border-side-line bg-side-line sm:grid-cols-4">
          {MINIS.map(([label, key, status]) => (
            <Link key={key} href={tile(status)} className="flex flex-col gap-0.5 bg-side px-6 py-4 transition-colors duration-150 hover:bg-side-hover focus-visible:outline-2 focus-visible:outline-focus">
              <span className="text-caption text-side-muted">{label}</span>
              <b className="text-h3 font-bold tabular-nums text-side-fg">{t ? (t[key] ?? "–") : "–"}</b>
            </Link>
          ))}
        </div>
      </section>

      <VisitSearch />

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-h3 font-bold tracking-tight">Arriving today</h2>
          <span className="text-caption font-semibold text-muted-foreground">{next.length ? `${next.length} ${next.length === 1 ? "person" : "people"} to see` : ""}</span>
        </div>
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

/** Find a visitor by name, mobile or pass code, any day; `extra` adds chips to each row (reception's watch flag) */
export function VisitSearch({ extra }: { extra?: (v: Visit) => React.ReactNode }) {
  const [text, setText] = useState("");
  const q = useDebounce(text.trim());
  const found = useSearchVisits(q);
  return (
    <Card className="gap-3 p-5">
      <InputGroup>
        <InputGroupAddon><HugeiconsIcon icon={Search01Icon} /></InputGroupAddon>
        <InputGroupInput type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Find a visitor by name, mobile or pass code" aria-label="Find a visitor" />
      </InputGroup>
      {q.length >= 2 && (
        found.isPending ? <Skeleton className="h-14 rounded-2xl" />
          : found.error ? <p role="alert" className="py-3 text-center text-small text-destructive">The search didn&apos;t run: {(found.error as ApiError).message}</p>
            : found.data?.length ? <VisitRows visits={found.data.slice(0, 8)} extra={extra} />
              : <p className="py-3 text-center text-small text-muted-foreground">No visitor matches “{q}”. Try their mobile number or pass code.</p>
      )}
    </Card>
  );
}

/** Visitors as rows: who, when and why, their status, and (on the home list) their next action */
export function VisitRows({ visits, actions, extra }: { visits: Visit[]; actions?: boolean; extra?: (v: Visit) => React.ReactNode }) {
  const GATE_PATH = useDeskPath();
  const reception = useDeskArea() === "reception";
  return (
    <ul className="flex flex-col">
      {visits.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors duration-150 hover:bg-muted">
          <Link href={`${GATE_PATH}/visitors/${v.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-focus">
            <span className="w-16 shrink-0 text-small font-semibold tabular-nums">{timeOf(v.expected_at)}</span>
            <span className="min-w-0 flex-1"><Who name={v.name} sub={[v.child_name ? `About ${v.child_name}` : v.purpose_label, v.host_name && `meeting ${v.host_name}`, v.party_size > 1 && `${v.party_size} people`].filter(Boolean).join(" · ")} /></span>
            {extra?.(v)}
            <VisitStatus v={v} />
          </Link>
          {actions && <span className="inline-flex flex-wrap gap-2"><VisitActions v={v} size="sm" />{reception && <ReceptionActions v={v} size="sm" />}</span>}
        </li>
      ))}
    </ul>
  );
}
