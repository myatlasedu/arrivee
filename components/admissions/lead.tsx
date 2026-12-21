"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Call02Icon } from "@hugeicons/core-free-icons";
import type { Lead, LeadFile, LeadStatus } from "@/api/admissions.api";
import { ago, dateOnly, dateTime, pl } from "@/components/admissions/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Chip } from "@/components/setup/data-table";
import { Group } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { control } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { campusHref, useAssignLeads, useCampus, useLeadOptions, useLeadStep } from "@/services/admissions.service";
import { useMe } from "@/services/auth.service";
import { useSetup } from "@/store/setup.store";

/*
 * Working a lead: its points and status, and the drawers that log a call, set it aside for later, drop it or give it to
 * a counsellor. The Leads list and the family file use the same ones. The server decides points, status and who may act.
 */

const HEAT = { hot: ["Hot", "warn"], warm: ["Warm", "neutral"], cool: ["Cool", "neutral"] } as const;
/** The points, and what they mean while the lead is open */
export const HeatPill = ({ lead }: { lead: Lead }) => (
  <span className="flex items-center gap-2"><b className="min-w-8 font-bold tabular-nums">{lead.points}</b>{lead.status !== "dropped" && lead.status !== "joined" && <Chip tone={HEAT[lead.heat][1]}>{HEAT[lead.heat][0]}</Chip>}</span>
);

const STATUS_TONE: Record<LeadStatus, React.ComponentProps<typeof Chip>["tone"]> = {
  new: "accent", trying: "neutral", interested: "success", applying: "success", joined: "success", later: "warn", dropped: "neutral",
};
export const LeadStatusChip = ({ lead }: { lead: Lead }) => (
  <Chip tone={STATUS_TONE[lead.status]}>{lead.status === "dropped" && lead.drop_type_label ? `Dropped: ${lead.drop_type_label}` : lead.status_label}</Chip>
);

const callTime = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** When to call next, in red once it's past */
export function NextCall({ lead }: { lead: Lead }) {
  if (!lead.next_call_at || lead.status === "joined" || lead.status === "dropped") return <span className="text-muted-foreground">–</span>;
  if (lead.status === "later" && !lead.overdue) return <span>Look again {dateOnly(lead.next_call_at)}</span>;
  return (
    <span className="flex flex-col">
      <span className={cn("whitespace-nowrap", lead.overdue && "font-semibold text-error")}>{callTime(lead.next_call_at)}</span>
      {(lead.overdue || lead.missed_calls > 0) && (
        <span className="text-caption text-muted-foreground">{[lead.overdue && "Overdue", lead.missed_calls > 0 && pl(lead.missed_calls, "missed call", "missed calls")].filter(Boolean).join(" · ")}</span>
      )}
    </span>
  );
}

/* ---------------- the drawers ---------------- */

type Who = { id: number; name: string; email: string; campus: number | null; campus_name?: string };
export type LeadAsk = { kind: "call" | "later"; lead: Who } | { kind: "drop"; lead: Who; applying: boolean; source: string } | { kind: "assign"; leads: Who[] };
const nameOf = (l: Who) => l.name || l.email;

export function LeadDrawer({ ask, onClose }: { ask: LeadAsk | null; onClose: () => void }) {
  return (
    <Drawer open={!!ask} onClose={onClose}>
      {ask?.kind === "call" && <CallForm lead={ask.lead} onDone={onClose} />}
      {ask?.kind === "later" && <LaterForm lead={ask.lead} onDone={onClose} />}
      {ask?.kind === "drop" && <DropForm lead={ask.lead} applying={ask.applying} source={ask.source} onDone={onClose} />}
      {ask?.kind === "assign" && <AssignForm leads={ask.leads} onDone={onClose} />}
    </Drawer>
  );
}

/** One of a few answers, as big tappable buttons */
function Pick({ label, items, value, onChange }: { label: string; items: readonly { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2 sm:grid-cols-2">
      {items.map((i) => (
        <label key={i.value} className={cn("flex min-h-11 cursor-pointer items-center rounded-container border px-4 py-2 text-small font-semibold transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
          value === i.value ? "border-accent bg-accent-soft text-accent" : "border-border text-foreground hover:bg-muted")}>
          <input type="radio" name={label} value={i.value} checked={value === i.value} onChange={() => onChange(i.value)} className="sr-only" />{i.label}
        </label>
      ))}
    </div>
  );
}

const Choices = () => <div aria-busy aria-label="Loading the choices" className="grid gap-2 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11 rounded-2xl" />)}</div>;

function NoteBox({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <Labelled id={id} label="Note">
      <textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(control, "h-auto resize-y py-2")} />
    </Labelled>
  );
}

function CallForm({ lead, onDone }: { lead: Who; onDone: () => void }) {
  const options = useLeadOptions();
  const step = useLeadStep();
  const notify = useSetup((s) => s.notify);
  const [outcome, setOutcome] = useState("");
  const [note, setNote] = useState("");
  const [when, setWhen] = useState("");
  const error = (step.error ?? options.error) as ApiError | null;
  const callback = outcome === "callback";

  const save = () => step.mutate(
    { id: lead.id, step: { action: "call", body: { outcome, note: note.trim(), next_call_at: when ? new Date(when).toISOString() : null } } },
    { onSuccess: () => { notify(`Logged the call to ${nameOf(lead)}`); onDone(); } },
  );
  return (
    <SheetForm title="Log a call" description={nameOf(lead)} submitLabel="Save the call" onSubmit={save} saving={step.isPending}
      canSave={!!outcome && (!callback || !!when)} why={outcome ? "Choose when to call back" : "Choose what happened"} error={error && !error.fields.next_call_at ? error.message : undefined}>
      <Group title="What happened?">{options.data ? <Pick label="What happened?" items={options.data.outcomes} value={outcome} onChange={setOutcome} /> : <Choices />}</Group>
      <Group title="Next">
        <Labelled id="call-when" label={callback ? "Call back at" : "Call again at"} error={(step.error as ApiError | null)?.fields.next_call_at}>
          <input id="call-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={control} />
        </Labelled>
        {!callback && <p className="text-small text-muted-foreground">Leave it empty for 10 am on the next working day.</p>}
        <NoteBox id="call-note" value={note} onChange={setNote} placeholder="What they said" />
      </Group>
    </SheetForm>
  );
}

function LaterForm({ lead, onDone }: { lead: Who; onDone: () => void }) {
  const step = useLeadStep();
  const notify = useSetup((s) => s.notify);
  const [day, setDay] = useState("");
  const [note, setNote] = useState("");
  const error = step.error as ApiError | null;
  const save = () => step.mutate({ id: lead.id, step: { action: "later", body: { review_on: day, note } } }, { onSuccess: () => { notify(`${nameOf(lead)} comes back on ${dateOnly(day)}`); onDone(); } });
  return (
    <SheetForm title="Interested later" description={`${nameOf(lead)} leaves the call list until the day you choose.`} submitLabel="Save" onSubmit={save} saving={step.isPending}
      canSave={!!day} why="Choose a day" error={error && !error.fields.review_on ? error.message : undefined}>
      <Group title="Look again">
        <Labelled id="later-day" label="On" error={error?.fields.review_on}><input id="later-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} className={control} /></Labelled>
        <NoteBox id="later-note" value={note} onChange={setNote} placeholder="Which year they want, and why" />
      </Group>
    </SheetForm>
  );
}

/** Each drop type's dot, as in the Arrivee-Admin design */
const DOT: Record<string, string> = { not_a_fit: "bg-error", invalid: "bg-error/50", later: "bg-accent", not_interested: "bg-fg-muted", do_not_contact: "bg-fg" };
const RING: Record<string, string> = { not_a_fit: "border-error", invalid: "border-error/50", later: "border-accent", not_interested: "border-fg-muted", do_not_contact: "border-fg" };
const focusWithin = "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus";

/** Drop the lead, after the Arrivee-Admin design: type, then its reasons, then a remark. "Interested later" keeps the lead and asks when to look again. */
function DropForm({ lead, applying, source, onDone }: { lead: Who; applying: boolean; source: string; onDone: () => void }) {
  const options = useLeadOptions();
  const step = useLeadStep();
  const notify = useSetup((s) => s.notify);
  const [type, setType] = useState("");
  const [reason, setReason] = useState("");
  const [remark, setRemark] = useState("");
  const [day, setDay] = useState("");
  const later = type === "later";
  const reasons = options.data?.drop_types.find((t) => t.value === type)?.reasons ?? [];
  const error = (step.error ?? options.error) as ApiError | null;

  const save = () => step.mutate(
    { id: lead.id, step: later ? { action: "later", body: { review_on: day, note: [reason, remark.trim()].filter(Boolean).join(". ") } } : { action: "drop", body: { type, reason, note: remark } } },
    { onSuccess: () => { notify(later ? `${nameOf(lead)} comes back on ${dateOnly(day)}` : `Dropped ${nameOf(lead)}. You can reopen it any time.`); onDone(); } },
  );
  return (
    <SheetForm title="Drop the lead" description={[nameOf(lead), lead.campus_name, options.data?.sources.find((s) => s.value === source)?.label].filter(Boolean).join(" · ")}
      submitLabel={later ? "Move to Later" : applying ? "Drop and withdraw" : "Drop the lead"} onSubmit={save} saving={step.isPending}
      canSave={!!reason && (!later || !!day)} why={!type ? "Choose a type" : !reason ? "Choose a reason" : "Choose a day to look again"} error={error && !error.fields.review_on ? error.message : undefined}>
      <Group title="Type">
        {options.data ? (
          <div role="radiogroup" aria-label="Type" className="flex flex-col gap-2">
            {options.data.drop_types.map((t) => (
              <label key={t.value} className={cn("flex cursor-pointer items-center gap-3 rounded-container border-2 bg-surface px-4 py-3 transition-colors duration-150", focusWithin, type === t.value ? RING[t.value] : "border-border hover:bg-muted")}>
                <input type="radio" name="drop-type" value={t.value} checked={type === t.value} onChange={() => { setType(t.value); setReason(""); }} className="sr-only" />
                <span aria-hidden className={cn("size-3 shrink-0 rounded-full", DOT[t.value])} />
                <span className="flex min-w-0 flex-col">
                  <b className="text-small font-bold text-foreground">{t.label}</b>
                  <span className="text-caption text-muted-foreground">{t.hint}</span>
                </span>
              </label>
            ))}
          </div>
        ) : <div aria-busy aria-label="Loading the types" className="flex flex-col gap-2">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>}
      </Group>
      {type && (
        <>
          <Group title="Reason">
            <div role="radiogroup" aria-label="Reason" className="flex flex-wrap gap-2">
              {reasons.map((r) => (
                <label key={r} className={cn("inline-flex min-h-11 cursor-pointer items-center rounded-pill border px-4 text-small font-semibold transition-colors duration-150", focusWithin,
                  reason === r ? "border-accent bg-accent text-on-accent" : "border-border bg-surface text-foreground hover:bg-muted")}>
                  <input type="radio" name="drop-reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="sr-only" />{r}
                </label>
              ))}
            </div>
          </Group>
          {later && (
            <Group title="Look again on">
              <input id="drop-day" type="date" aria-label="Look again on" aria-invalid={!!error?.fields.review_on} value={day} onChange={(e) => setDay(e.target.value)} className={control} />
              {error?.fields.review_on && <p role="alert" className="text-small text-error">{error.fields.review_on}</p>}
            </Group>
          )}
          <Group title="Remark">
            <textarea aria-label="Remark" rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder="Optional" className={cn(control, "h-auto resize-y py-3")} />
          </Group>
          {applying && !later && <p role="alert" className="mt-6 rounded-container bg-warn-soft p-4 text-small text-warn">This family has an open application. Dropping the lead withdraws it, and reopening the lead doesn&apos;t bring it back.</p>}
        </>
      )}
    </SheetForm>
  );
}

function AssignForm({ leads, onDone }: { leads: Who[]; onDone: () => void }) {
  const options = useLeadOptions();
  const assign = useAssignLeads();
  const notify = useSetup((s) => s.notify);
  const [to, setTo] = useState("");
  // Only counsellors who can take every one of them: a lead stays at its campus
  const campuses = new Set(leads.map((l) => l.campus).filter(Boolean));
  const fits = options.data?.counsellors.filter((c) => !campuses.size || (campuses.size === 1 && campuses.has(c.campus))) ?? [];
  const save = () => assign.mutate({ ids: leads.map((l) => l.id), counsellor: to ? Number(to) : null }, {
    onSuccess: ({ moved, skipped }) => { notify(skipped.length ? `Assigned ${moved}. Not assigned: ${skipped.join(", ")}` : `Assigned ${pl(moved, "lead", "leads")}`); onDone(); },
  });
  return (
    <SheetForm title={leads.length === 1 ? "Assign the lead" : `Assign ${leads.length} leads`} description={leads.length === 1 ? nameOf(leads[0]) : "Their follow-ups and history move with them."}
      submitLabel="Assign" onSubmit={save} saving={assign.isPending} error={((assign.error ?? options.error) as ApiError | null)?.message}>
      <Group title="Counsellor">
        {options.data ? (
          <Labelled id="assign-to" label="Give to">
            <Select id="assign-to" value={to} onChange={(e) => setTo(e.target.value)}>
              <option value="">Share out automatically (unassigned leads only)</option>
              {fits.map((c) => <option key={c.id} value={c.id}>{c.name}, {c.campus_name}: {pl(c.open_leads, "open lead", "open leads")}</option>)}
            </Select>
          </Labelled>
        ) : <Skeleton className="h-9 rounded-3xl" />}
        {campuses.size > 1 && <p className="text-small text-warn">These leads are at different campuses. Tick leads from one campus to choose a counsellor.</p>}
      </Group>
    </SheetForm>
  );
}

/* ---------------- on the family file ---------------- */

export function LeadCard({ family, lead, applying }: { family: Who; lead: LeadFile; applying: boolean }) {
  const campus = useCampus();
  const me = useMe().data;
  const step = useLeadStep();
  const notify = useSetup((s) => s.notify);
  const [ask, setAsk] = useState<LeadAsk | null>(null);
  const admin = me?.user.desk === "admin";
  const go = async (action: "reopen" | "take", done: string) => {
    try {
      await step.mutateAsync({ id: family.id, step: { action } });
      notify(done);
    } catch (e) {
      notify((e as Error).message);
    }
  };

  return (
    <Card className="gap-4 p-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-h3 font-semibold">Lead</h2>
        <HeatPill lead={lead} />
        <LeadStatusChip lead={lead} />
        <span className="flex-1" />
        {lead.status === "dropped" ? (
          <Button variant="outline" disabled={!lead.can_work || step.isPending} onClick={() => void go("reopen", "Lead reopened")}>Reopen the lead</Button>
        ) : (
          <>
            {!lead.counsellor && me?.user.desk === "counsellor" && <Button variant="outline" disabled={step.isPending} onClick={() => void go("take", "This lead is yours now")}>Take this lead</Button>}
            <Button disabled={!lead.can_work} onClick={() => setAsk({ kind: "call", lead: family })}><HugeiconsIcon icon={Call02Icon} data-icon="inline-start" /> Log a call</Button>
            {lead.status !== "joined" && <Button variant="outline" disabled={!lead.can_work} onClick={() => setAsk({ kind: "later", lead: family })}>Interested later</Button>}
            {lead.status !== "joined" && <Button variant="ghost" disabled={!lead.can_work} onClick={() => setAsk({ kind: "drop", lead: family, applying, source: lead.source })}>Drop the lead</Button>}
          </>
        )}
        {admin && <Button variant="outline" onClick={() => setAsk({ kind: "assign", leads: [family] })}>{lead.counsellor ? "Reassign" : "Assign"}</Button>}
      </div>
      {!lead.can_work && <p className="text-small text-muted-foreground">View only: this is {lead.counsellor_name}&apos;s lead. Ask your admin to reassign it to you.</p>}
      {lead.missed_calls >= 3 && ["new", "trying"].includes(lead.status) && <p className="text-small text-warn">{lead.missed_calls} calls with no answer. Set it aside for later, or drop it as Unreachable.</p>}
      {lead.same_phone.length > 0 && (
        <p className="text-small text-warn">Same phone number as {lead.same_phone.map((f, i) => (
          <span key={f.id}>{i > 0 && ", "}<Link href={campusHref(`/admission/families/${f.id}`, campus)} className="font-semibold underline underline-offset-4">{f.name}</Link></span>
        ))}. It may be the same family.</p>
      )}

      <div className="grid gap-6 border-t pt-4 text-small md:grid-cols-3">
        <dl className="flex flex-col gap-3">
          <div><dt className="font-semibold">Counsellor</dt><dd>{lead.counsellor_name || "Unassigned"}</dd></div>
          <div><dt className="font-semibold">Next call</dt><dd><NextCall lead={lead} /></dd></div>
          {lead.drop_reason && <div><dt className="font-semibold">Dropped because</dt><dd>{lead.drop_reason}</dd></div>}
        </dl>
        <div>
          <h3 className="font-semibold">Why {lead.points} points</h3>
          <ul className="mt-1 flex flex-col gap-1">
            {lead.breakdown.map((b) => <li key={b.label} className="flex justify-between gap-4"><span className="text-muted-foreground">{b.label}</span><span className="tabular-nums">{b.points > 0 ? `+${b.points}` : `−${-b.points}`}</span></li>)}
          </ul>
        </div>
        <div>
          <h3 className="font-semibold">Calls</h3>
          {lead.calls.length ? (
            <ul className="mt-1 flex max-h-48 flex-col gap-2 overflow-y-auto">
              {lead.calls.map((c) => <li key={c.id}><span className="font-medium">{c.label}</span> <span className="text-caption text-muted-foreground" title={dateTime(c.at)}>{ago(c.at)}, {c.by}</span>{c.note && <span className="block text-muted-foreground">{c.note}</span>}</li>)}
            </ul>
          ) : <p className="mt-1 text-muted-foreground">Not called yet</p>}
        </div>
      </div>
      <LeadDrawer ask={ask} onClose={() => setAsk(null)} />
    </Card>
  );
}
