"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, Download04Icon, PrinterIcon } from "@hugeicons/core-free-icons";
import type { Visit } from "@/api/gate.api";
import { exportVisits } from "@/api/reception.api";
import { LoadError, PageTitle, pl } from "@/components/admissions/ui";
import { VisitRows } from "@/components/gate/home";
import { timeOf } from "@/components/gate/ui";
import { deskChips } from "@/components/reception/today";
import { minutesSince, mins, useNow } from "@/components/reception/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { useGateAction, useTodayVisits, useVisitList } from "@/services/gate.service";
import { useSetup } from "@/store/setup.store";

/*
 * Reception's working lists, each one card of visitor rows with their buttons: walk-ins to approve, everyone on
 * campus now (the roll call), and closing the day (no-shows, people still inside, badges out, the log).
 */

/** A titled card of visitors, with its loading, error and empty states */
function Board({ title, sub, query, empty, rows, right }: {
  title: string; sub?: string; query: { data?: unknown; error: unknown; refetch: () => unknown }; empty: string; rows: Visit[]; right?: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div><h2 className="text-h3 font-bold tracking-tight">{title}</h2>{sub && <p className="text-small text-muted-foreground">{sub}</p>}</div>
        {right}
      </div>
      <Card className="p-2">
        {query.error && !query.data ? <LoadError what={title} message={(query.error as ApiError).message} retry={() => void query.refetch()} />
          : !query.data ? <div className="flex flex-col gap-2 p-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)}</div>
            : rows.length ? <VisitRows visits={rows} actions extra={deskChips} />
              : <p className="flex flex-col items-center gap-2 px-4 py-8 text-center text-small text-muted-foreground"><HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-6 text-success" aria-hidden />{empty}</p>}
      </Card>
    </section>
  );
}

export function Approvals() {
  const pending = useVisitList({ when: "all", status: "pending" });
  const rows = pending.data?.results ?? [];
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageTitle title="Approvals" sub="Walk-ins the gate added. Check with the host, then approve them or turn them away." />
      <Board title={rows.length ? pl(rows.length, "visitor waiting", "visitors waiting") : "Waiting for approval"} query={pending} rows={rows} empty="Nobody is waiting for approval." />
    </div>
  );
}

export function OnCampus() {
  const list = useTodayVisits("checked_in");
  // Longest on campus first: the ones to check on
  const rows = [...(list.data ?? [])].sort((a, b) => minutesSince(b.checked_in_at) - minutesSince(a.checked_in_at));
  const people = rows.reduce((n, v) => n + v.party_size, 0);
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageTitle title="On campus now" sub="Everyone checked in and not yet out. Print it as the visitor roll call in an evacuation.">
        <Button variant="outline" className="print:hidden" onClick={() => window.print()}><HugeiconsIcon icon={PrinterIcon} data-icon="inline-start" /> Print roll call</Button>
      </PageTitle>
      <Board title={list.data ? `${pl(rows.length, "visit", "visits")}, ${pl(people, "person", "people")}` : "On campus"} query={list} rows={rows} empty="No visitors are on campus right now." />
      {/* The printed roll call: name, party, host, since when */}
      <table className="hidden w-full text-small print:table">
        <thead><tr className="text-left"><th>Name</th><th>People</th><th>Meeting</th><th>Badge</th><th>In since</th></tr></thead>
        <tbody>{rows.map((v) => <tr key={v.id}><td>{v.name}</td><td>{v.party_size}</td><td>{v.host_name}</td><td>{v.badge_number}</td><td>{v.checked_in_at ? `${timeOf(v.checked_in_at)} (${mins(minutesSince(v.checked_in_at))})` : ""}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

export function CloseDay() {
  const list = useTodayVisits();
  const act = useGateAction();
  const notify = useSetup((s) => s.notify);
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const now = useNow();
  const all = list.data ?? [];
  const late = all.filter((v) => v.status === "expected" && new Date(v.expected_at).getTime() < now);
  const inside = all.filter((v) => v.status === "checked_in");
  const badges = inside.filter((v) => v.badge_number);
  const markAll = async () => {
    setBusy(true);
    let done = 0;
    for (const v of late) {
      try { await act.mutateAsync({ id: v.id, action: "no_show" }); done += 1; } catch { /* the row stays, with its own button */ }
    }
    setBusy(false);
    notify(done === late.length ? `${pl(done, "visit", "visits")} marked as didn't come` : `${done} of ${late.length} marked. Try the rest one by one.`);
  };
  const download = async () => {
    setDownloading(true);
    try { await exportVisits({}); } catch (e) { notify(`The log didn't download: ${(e as ApiError).message}`); } finally { setDownloading(false); }
  };
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8">
      <PageTitle title="Close the day" sub="Before the desk shuts: mark who didn't come, make sure nobody is still inside, collect badges, and keep the day's log.">
        <Button variant="outline" disabled={downloading} onClick={() => void download()}><HugeiconsIcon icon={Download04Icon} data-icon="inline-start" /> {downloading ? "Downloading…" : "Download today's log"}</Button>
      </PageTitle>
      <Board title="Didn't arrive" sub="Expected earlier today and never checked in." query={list} rows={late} empty="Everyone expected so far has arrived."
        right={late.length > 1 && <Button size="sm" disabled={busy} onClick={() => void markAll()}>{busy ? "Marking…" : `Mark all ${late.length} as didn't come`}</Button>} />
      <Board title="Still on campus" sub="Check each one out, or confirm with their host they've left." query={list} rows={inside} empty="Nobody is still on campus." />
      {badges.length > 0 && (
        <Card className="gap-2 bg-warn-soft p-5 text-warn">
          <b className="text-small font-semibold">{pl(badges.length, "badge", "badges")} still out</b>
          <p className="text-small">{badges.map((v) => `${v.badge_number} (${v.name})`).join(", ")}</p>
        </Card>
      )}
    </div>
  );
}
