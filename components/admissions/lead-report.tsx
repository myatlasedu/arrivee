"use client";

import { useState } from "react";
import type { LeadNumbers, LeadSettings } from "@/api/admissions.api";
import { LoadError, of, PageTitle, pct } from "@/components/admissions/ui";
import { control } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useLeadReport, useLeadSettings, useSaveLeadSettings } from "@/services/admissions.service";
import { useMe } from "@/services/auth.service";
import { useSetup } from "@/store/setup.store";

/*
 * The lead report: which sources bring families who join, how each counsellor's leads are going, and why leads are
 * dropped. The admin also changes the points here, and who takes new leads. A counsellor sees their own numbers.
 */

const minutes = (n: number | null) => (n === null ? "–" : n < 60 ? `${n} min` : n < 1440 ? `${Math.round(n / 60)} h` : `${Math.round(n / 1440)} d`);

export function LeadReportPage() {
  const { data, error, refetch } = useLeadReport();
  const settings = useLeadSettings();
  const save = useSaveLeadSettings();
  const notify = useSetup((s) => s.notify);
  const admin = useMe().data?.user.desk === "admin";
  if (error && !data) return <LoadError what="The lead report" message={(error as ApiError).message} retry={() => void refetch()} />;

  const away = settings.data?.away ?? [];
  const takes = (id: number, on: boolean) => save.mutate({ away: on ? away.filter((x) => x !== id) : [...away, id] }, { onError: (e) => notify(`Not saved: ${e.message}`) });

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Lead report" sub={admin ? "Which sources bring families who join, how each counsellor is doing, and why leads are dropped." : "How your own leads are going."} />
      {!data ? [0, 1].map((i) => <Skeleton key={i} className="h-56 rounded-2xl" />) : (
        <>
          <Section title="Sources" empty={!data.sources.length && "No leads yet"}>
            <Rows head={["Source", "Leads", "Interested", "Joined", "Dropped", "Invalid"]}
              rows={data.sources.map((s) => ({ key: s.source, cells: [s.label, s.leads, share(s, "interested"), share(s, "joined"), share(s, "dropped"), s.invalid] }))} />
          </Section>
          <Section title="Counsellors" empty={!data.counsellors.length && "Add counsellors under Your school"}>
            <Rows head={["Counsellor", "Open", "First call after", "Overdue", "Interested", "Joined", ...(admin ? ["Taking new leads"] : [])]}
              rows={data.counsellors.map((c) => ({
                key: String(c.id),
                cells: [
                  <span key="n" className="flex flex-col"><b className="font-semibold">{c.name}</b><span className="text-caption text-muted-foreground">{c.campus_name}</span></span>,
                  c.open, minutes(c.first_call_minutes), <span key="o" className={cn(c.overdue && "font-semibold text-error")}>{c.overdue}</span>, share(c, "interested"), share(c, "joined"),
                  ...(admin ? [<Switch key="t" aria-label={`${c.name} takes new leads`} checked={!away.includes(c.id)} disabled={!settings.data || save.isPending} onCheckedChange={(on) => takes(c.id, on)} />] : []),
                ],
              }))} />
            {admin && <p className="pt-3 text-small text-muted-foreground">New leads go to whoever has the fewest open leads at the campus. Turn someone off while they are away; their current leads stay with them.</p>}
          </Section>
          <Section title="Why leads are dropped" empty={!data.reasons.length && "No lead has been dropped"}>
            <Rows head={["Reason", "Type", "Leads"]} rows={data.reasons.map((r) => ({ key: r.type + r.reason, cells: [r.reason, r.type, r.n] }))} />
          </Section>
          {settings.data ? <Points key={JSON.stringify(settings.data.rules)} rules={settings.data.rules} admin={admin} /> : settings.error ? <LoadError what="The points" message={settings.error.message} retry={() => void settings.refetch()} /> : <Skeleton className="h-56 rounded-2xl" />}
        </>
      )}
    </div>
  );
}

const share = (n: LeadNumbers, k: "interested" | "joined" | "dropped") => <span title={of(n[k], n.leads)}>{n[k]} <span className="text-muted-foreground">{pct(n[k], n.leads)}</span></span>;

function Section({ title, empty, children }: { title: string; empty: string | false; children: React.ReactNode }) {
  return <Card className="gap-0 p-5"><h2 className="pb-3 text-h3 font-semibold">{title}</h2>{empty ? <p className="text-small text-muted-foreground">{empty}</p> : children}</Card>;
}

function Rows({ head, rows }: { head: string[]; rows: { key: string; cells: React.ReactNode[] }[] }) {
  return (
    <Table>
      <TableHeader><TableRow>{head.map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{rows.map((r) => <TableRow key={r.key}>{r.cells.map((c, i) => <TableCell key={i} className="tabular-nums">{c}</TableCell>)}</TableRow>)}</TableBody>
    </Table>
  );
}

const GROUPS = [["source", "Where the lead came from"], ["recent", "How recently the family was active"], ["action", "What the family did"], ["call", "What the counsellor logged"]] as const;

/** Every rule's points: the admin edits them, a counsellor reads them. Saved only on Save. */
function Points({ rules, admin }: { rules: LeadSettings["rules"]; admin: boolean }) {
  const save = useSaveLeadSettings();
  const notify = useSetup((s) => s.notify);
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries(rules.map((r) => [r.key, String(r.points)])));
  const changed = rules.filter((r) => v[r.key] !== String(r.points));
  const wrong = changed.some((r) => !/^-?\d+$/.test(v[r.key]) || Math.abs(Number(v[r.key])) > 200);
  const custom = rules.some((r) => Number(v[r.key]) !== r.start);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    save.mutate({ points: Object.fromEntries(changed.map((r) => [r.key, Number(v[r.key])])) }, { onSuccess: () => notify("Saved the points. Every lead uses them now.") });
  };
  return (
    <Card className="gap-0 p-5">
      <h2 className="text-h3 font-semibold">Points</h2>
      <p className="pt-1 pb-4 text-small text-muted-foreground">150 or more is Hot, 70 to 149 Warm, below 70 Cool. A total never goes below 0.</p>
      <form onSubmit={submit} className="flex flex-col gap-6">
        <div className="grid gap-6 md:grid-cols-2">
          {GROUPS.map(([group, title]) => (
            <fieldset key={group} className="flex flex-col gap-2">
              <legend className="pb-2 text-small font-semibold">{title}</legend>
              {rules.filter((r) => r.group === group).map((r) => (
                <label key={r.key} className="flex min-h-11 items-center justify-between gap-4 text-small">
                  <span>{r.label}</span>
                  {admin ? <input type="number" min={-200} max={200} step={1} value={v[r.key]} onChange={(e) => setV({ ...v, [r.key]: e.target.value })} className={cn(control, "w-24 text-right tabular-nums")} /> : <b className="tabular-nums">{r.points}</b>}
                </label>
              ))}
            </fieldset>
          ))}
        </div>
        {admin && (
          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            <p role={save.error || wrong ? "alert" : "status"} className={cn("min-w-0 flex-1 text-small", save.error || wrong ? "text-error" : "text-muted-foreground")}>
              {save.error?.message ?? (wrong ? "Use whole numbers from −200 to 200" : changed.length ? "" : "Change a number to save")}
            </p>
            {custom && <Button type="button" variant="ghost" onClick={() => setV(Object.fromEntries(rules.map((r) => [r.key, String(r.start)])))}>Use the starting points</Button>}
            <Button type="submit" disabled={!changed.length || wrong || save.isPending}>{save.isPending ? "Saving…" : "Save the points"}</Button>
          </div>
        )}
      </form>
    </Card>
  );
}
