"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon, PlusSignIcon, Delete02Icon, Download01Icon, File01Icon, PencilEdit02Icon, Tick02Icon, UserAdd01Icon,
} from "@hugeicons/core-free-icons";
import { DESK_METHODS, type Application, type FamilyFile } from "@/api/admissions.api";
import { FamilyEmails } from "@/components/admissions/emails-log";
import { LeadCard } from "@/components/admissions/lead";
import { channelLabel, ChildForm, LeadForm, RemoveFamily } from "@/components/admissions/leads";
import { APPLICATION_STATUSES, dateOnly, dateTime, inr, LoadError, Pill, StatusPill } from "@/components/admissions/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { Avatar, control } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import {
  campusHref, useAddNote, useCampus, useDeleteApplications, useDeleteFamilies, useDeleteNote, useDeskPayment, useFamily,
  useReviewDocument, useReviewPayment, useSaveStep, useUpdateApplication,
} from "@/services/admissions.service";
import { useSetup, type Field, type Step } from "@/store/setup.store";

/*
 * The family file, after Keyed's Admissions v2 families/[id]: the family, and for each child the whole application —
 * the journey step by step (answers, edit, complete, skip), documents, payments and visits — with the team's notes and
 * the family's history beside it. Everything the school can change is changed here. One call: GET admissions/families/<id>.
 */

/** Answer types the school edits here; linked fields, files, visit slots and payments have their own flows */
const EDITABLE = new Set(["text", "textarea", "email", "tel", "number", "date", "select", "seg", "toggle", "chips", "tags"]);
const FEE_KIND: Record<string, string> = { registration_fee: "registration", admission_fee: "admission" };

/** The steps a child walks, in order (stage by stage), as the builder and the backend's ordered_steps() */
export const journeySteps = (a: Application) =>
  a.journey.stages.flatMap((g) => a.journey.steps.filter((s) => s.stage === g.id && s.enabled !== false));

/** An answer, as words */
export function answerText(a: Application, f: Field, value: unknown): string {
  if (value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)) return "";
  if (f.source === "campus") return a.campus_name || String(value);
  if (f.source === "academic_year") return a.academic_year_name || String(value);
  if (f.source === "grade") return a.grade_name || String(value);
  if (f.type === "file") return a.documents.find((d) => d.id === value)?.original_name || "Uploaded file";
  if (f.type === "slot") return "Booked (see Visits)";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  if (f.type === "date" && typeof value === "string") return dateOnly(value);
  return String(value);
}

export function FamilyFilePage() {
  const id = Number(useParams<{ id: string }>().id);
  const { data, error, refetch } = useFamily(id);
  if (error && !data) return <LoadError what="This family" message={(error as ApiError).message} retry={() => void refetch()} />;
  if (!data) return <FileSkeleton />;
  return <FileBody file={data} />;
}

function FileBody({ file }: { file: FamilyFile }) {
  const router = useRouter();
  const campus = useCampus();
  const removeFamily = useDeleteFamilies();
  const notify = useSetup((s) => s.notify);
  const { family, applications } = file;
  const [childId, setChildId] = useState(applications[0]?.id);
  const [drawer, setDrawer] = useState<"edit" | "child" | "note" | null>(null);
  const child = applications.find((a) => a.id === childId) ?? applications[0];
  const name = family.name || family.email;
  const form = child && formOf(child);
  const guardians = child ? guardiansOf(child) : [];
  const home = child ? homeOf(child) : "";

  const remove = async () => {
    try {
      await removeFamily.mutateAsync([family.id]);
      notify(`Removed ${family.name}`);
      router.push(campusHref("/admission/leads", campus));
    } catch (e) {
      notify(`Not removed: ${(e as Error).message}`);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* As Keyed's family file: breadcrumbs, the header card, the children, the journey, then the tabs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-small text-muted-foreground">
        <Link href={campusHref("/admission", campus)} className="hover:text-foreground">Home</Link><span aria-hidden>/</span>
        <Link href={campusHref("/admission/leads", campus)} className="hover:text-foreground">Leads</Link><span aria-hidden>/</span>
        <b className="font-medium text-foreground">{name}</b>
      </nav>

      <Card className="gap-0 p-6">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h2 font-bold tracking-tight">{name}</h1>
              {child && <StatusPill status={child.status} label={child.status === "in_progress" ? journeySteps(child).find((s) => s.id === child.current_step)?.title ?? "In progress" : child.status_label} />}
            </div>
            <p className="mt-1 text-small text-muted-foreground">
              {child ? [child.child_name || "Child not named yet", child.grade_name || "No grade", child.academic_year_name || "No year", child.campus_name || "No campus"].join(" · ") : "Lead, no child added yet"}
            </p>
            {child && <div className="mt-2 flex flex-wrap gap-1.5"><Pill className="bg-accent-soft text-accent">{child.reference}</Pill></div>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button render={<a href={`/admission/families/${family.id}/print`} target="_blank" rel="noopener" />} nativeButton={false} variant="outline">
              <HugeiconsIcon icon={Download01Icon} data-icon="inline-start" /> Download PDF
            </Button>
            <Button variant="outline" onClick={() => setDrawer("note")}><HugeiconsIcon icon={PencilEdit02Icon} data-icon="inline-start" /> Log a note</Button>
            <Button variant="outline" disabled={!file.lead.can_work} onClick={() => setDrawer("edit")}>Edit details</Button>
            {file.lead.can_work && <RemoveFamily busy={removeFamily.isPending} onRemove={() => void remove()} />}
          </div>
        </div>
        <div className="mt-5 grid gap-4 border-t pt-4 text-small sm:grid-cols-2 lg:grid-cols-3">
          {(guardians.length ? guardians : [{ relationship: "Parent", name, mobile: family.phone, email: family.email }]).map((g, i) => (
            <div key={i}>
              <b className="block font-semibold capitalize">{g.relationship || "Parent"}</b>{g.name}
              <br /><span className="text-muted-foreground">{[g.mobile, g.email].filter(Boolean).join(" · ") || "No contact given"}</span>
            </div>
          ))}
          <div><b className="block font-semibold">Home</b>{home || <span className="text-muted-foreground">Not given yet</span>}</div>
          <div>
            <b className="block font-semibold">Lead</b>{channelLabel(family.channel)} · {dateOnly(family.created_at)}
            {form?.row?.submitted_at && <><br /><span className="text-muted-foreground">Form sent {dateOnly(form.row.submitted_at)}</span></>}
          </div>
          {applications.length > 1 && <div><b className="block font-semibold">Siblings</b>{applications.filter((a) => a.id !== child?.id).map((a) => a.child_name || a.reference).join(", ")}</div>}
        </div>
      </Card>

      <LeadCard family={family} lead={file.lead} applying={file.lead.status === "applying"} />

      <div role="tablist" aria-label="Child" className="flex flex-wrap items-center gap-2">
        {applications.map((a) => (
          <button key={a.id} type="button" role="tab" aria-selected={a.id === child?.id} onClick={() => setChildId(a.id)}
            className={cn("inline-flex h-9 items-center gap-2 rounded-pill border px-3.5 text-small font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              a.id === child?.id ? "border-accent bg-accent-soft text-accent" : "border-border text-muted-foreground hover:bg-muted")}>
            {a.child_name || "Child"}<span className="text-caption font-medium text-muted-foreground">{a.status_label}</span>
          </button>
        ))}
        <Button size="sm" variant="outline" disabled={!file.lead.can_work} onClick={() => setDrawer("child")}><HugeiconsIcon icon={PlusSignIcon} data-icon="inline-start" /> Add child</Button>
      </div>

      {child ? <ChildFile key={child.id} a={child} file={file} onNote={() => setDrawer("note")} /> : (
        <Card>
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon"><HugeiconsIcon icon={UserAdd01Icon} /></EmptyMedia>
              <EmptyTitle>No child yet</EmptyTitle>
              <EmptyDescription>This is still a lead. Add their child to open an application on your journey.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent><Button disabled={!file.lead.can_work} onClick={() => setDrawer("child")}><HugeiconsIcon icon={UserAdd01Icon} data-icon="inline-start" /> Add child</Button></EmptyContent>
          </Empty>
        </Card>
      )}

      <Drawer open={drawer !== null} onClose={() => setDrawer(null)}>
        {drawer === "edit" && <LeadForm lead={family} onDone={() => setDrawer(null)} />}
        {drawer === "child" && <ChildForm familyId={family.id} parent={family.name} campusId={family.campus} onDone={(appId) => { setDrawer(null); if (appId) setChildId(appId); }} />}
        {drawer === "note" && <NoteForm file={file} childId={child?.id} onDone={() => setDrawer(null)} />}
      </Drawer>
    </div>
  );
}

/* ---------------- reading the application form ---------------- */

/** The application form step (id "form") and the answers on it */
function formOf(a: Application) {
  const step = a.journey.steps.find((s) => s.id === "form");
  return step ? { step, row: a.steps.find((p) => p.step_id === "form"), answers: a.steps.find((p) => p.step_id === "form")?.answers ?? {} } : undefined;
}

/** Parents and guardians from the form's repeating section that asks for a relationship */
function guardiansOf(a: Application) {
  const f = formOf(a);
  const sec = f?.step.sections.find((s) => s.repeat && s.fields.some((x) => /relation/i.test(x.key)));
  const rows = sec && Array.isArray(f!.answers[sec.id]) ? (f!.answers[sec.id] as Record<string, unknown>[]) : [];
  const pick = (r: Record<string, unknown>, re: RegExp) => String(Object.entries(r).find(([k]) => re.test(k))?.[1] ?? "");
  return rows.map((r) => ({ relationship: pick(r, /relation/i), name: pick(r, /name/i), mobile: pick(r, /mobile|phone/i), email: pick(r, /email/i) }));
}

/** The home address from the form's address section, in one line */
function homeOf(a: Application) {
  const f = formOf(a);
  const sec = f?.step.sections.find((s) => !s.repeat && /address|home/i.test(s.title));
  return sec ? sec.fields.filter((x) => x.type !== "toggle" && x.type !== "note").map((x) => answerText(a, x, f!.answers[x.key])).filter(Boolean).join(", ") : "";
}

/** Required answers still empty in a section (repeating sections: in every row) */
function missingIn(sec: Step["sections"][number], answers: Record<string, unknown>) {
  const empty = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length);
  const required = sec.fields.filter((f) => f.required && f.type !== "note" && !f.when);
  if (!sec.repeat) return required.filter((f) => empty(answers[f.key])).length;
  const rows = Array.isArray(answers[sec.id]) ? (answers[sec.id] as Record<string, unknown>[]) : [];
  return Math.max(0, sec.repeat.min - rows.length) + rows.reduce((n, r) => n + required.filter((f) => empty(r[f.key])).length, 0);
}

/* ---------------- one child: the journey, then the tabs ---------------- */

type StepState = "done" | "skipped" | "submitted" | "now" | "todo";
function stateOf(a: Application, st: Step): StepState {
  const row = a.steps.find((p) => p.step_id === st.id);
  if (row?.status === "done" || row?.status === "skipped" || row?.status === "submitted") return row.status;
  return st.id === a.current_step && a.status === "in_progress" ? "now" : "todo";
}
const TABS = [["overview", "Overview"], ["visit", "Visit"], ["payments", "Payments"], ["documents", "Documents"], ["notes", "Notes"], ["emails", "Emails"], ["audit", "Audit"]] as const;

function ChildFile({ a, file, onNote }: { a: Application; file: FamilyFile; onNote: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("overview");
  return (
    <>
      <Journey a={a} />
      <div role="tablist" className="mt-2 flex gap-1 overflow-x-auto overflow-y-hidden border-b">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
            className={cn("-mb-px border-b-2 px-3.5 py-2.5 text-small font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
              tab === key ? "border-accent text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {label}{key === "documents" && a.documents.some((d) => d.status === "submitted") && <i aria-label="To check" className="ml-1.5 inline-block size-2 rounded-full bg-warn" />}
          </button>
        ))}
      </div>
      {tab === "overview" && <OverviewTab a={a} />}
      {tab === "visit" && <VisitTab a={a} />}
      {tab === "payments" && <PaymentsTab a={a} />}
      {tab === "documents" && <DocumentsTab a={a} />}
      {tab === "notes" && <NotesTab file={file} childId={a.id} onAdd={onNote} />}
      {tab === "emails" && <FamilyEmails family={file.family.id} application={a.id} />}
      {tab === "audit" && <AuditTab file={file} childId={a.id} />}
    </>
  );
}

/** Keyed's chronology: the steps across, filled to where the child is; pick one to see it and act on it */
function Journey({ a }: { a: Application }) {
  const steps = journeySteps(a);
  const closed = ["not_offered", "withdrawn"].includes(a.status);
  const [picked, setPicked] = useState(steps.find((s) => s.id === a.current_step)?.id ?? steps.at(-1)?.id);
  const current = steps.find((s) => s.id === picked);
  const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

  return (
    <Card className="gap-0 overflow-visible p-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="text-h3 font-bold tracking-tight">{a.child_name || "This child"}&apos;s journey</h2>
          <p className="text-small text-muted-foreground">{[a.grade_name, a.academic_year_name, a.campus_name].filter(Boolean).join(", ") || "Grade and campus not chosen yet"}</p>
        </div>
        <ChildControls a={a} />
      </header>

      <ol aria-label={`${a.child_name || "The child"}'s journey`} className="flex overflow-x-auto px-3 pt-5 pb-3 [scrollbar-width:thin] sm:px-5">
        {steps.map((st, i) => {
          const state = stateOf(a, st);
          const done = state === "done", skipped = state === "skipped", here = state === "now" || state === "submitted";
          const passed = done || skipped;
          const row = a.steps.find((p) => p.step_id === st.id);
          const waiting = a.documents.some((d) => d.step_id === st.id && d.status === "submitted") || a.payments.some((p) => p.step_id === st.id && p.status === "pending");
          return (
            <li key={st.id} aria-current={here ? "step" : undefined} className="relative min-w-24 flex-1">
              {i < steps.length - 1 && <span aria-hidden className={cn("absolute top-3.5 left-1/2 h-0.5 w-full rounded-pill", passed ? "bg-accent" : "bg-border")} />}
              <button type="button" onClick={() => setPicked(st.id)} aria-pressed={picked === st.id}
                className="group relative flex w-full flex-col items-center gap-1.5 rounded-xl px-1 pb-3 text-center outline-none focus-visible:outline-2 focus-visible:outline-focus">
                <span className={cn("relative z-10 grid size-8 place-items-center rounded-full text-caption font-bold tabular-nums",
                  done && "bg-accent text-on-accent",
                  here && !closed && "bg-background text-accent ring-3 ring-accent",
                  here && closed && "bg-destructive text-background",
                  skipped && "bg-secondary text-muted-foreground",
                  state === "todo" && "border-2 border-dashed border-border bg-background text-muted-foreground")}>
                  {done ? <HugeiconsIcon icon={Tick02Icon} className="size-4" aria-hidden /> : skipped ? "–" : i + 1}
                  {waiting && <i className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-background bg-warn" />}
                </span>
                <span className={cn("text-caption leading-tight transition-colors duration-150", here ? "font-bold" : done ? "font-semibold" : "font-medium text-muted-foreground",
                  picked === st.id ? "text-accent" : "group-hover:text-foreground")}>{st.title}</span>
                <span className="text-caption text-muted-foreground tabular-nums">
                  {row?.completed_at ? shortDay(row.completed_at) : here ? <b className={closed ? "text-destructive" : "text-accent"}>{closed ? "Closed" : state === "submitted" ? "To check" : "Now"}</b> : skipped ? "Skipped" : " "}
                </span>
                <span aria-hidden className={cn("absolute bottom-0 left-1/2 h-0.5 -translate-x-1/2 rounded-pill bg-accent transition-[width,opacity] duration-200 motion-reduce:transition-none", picked === st.id ? "w-8 opacity-100" : "w-0 opacity-0")} />
              </button>
            </li>
          );
        })}
      </ol>

      {current && <StepPanel key={current.id} a={a} st={current} no={steps.indexOf(current) + 1} />}
    </Card>
  );
}

/** Change the child's status (offer, waiting list, joined…) or remove the application */
function ChildControls({ a }: { a: Application }) {
  const update = useUpdateApplication();
  const removeApp = useDeleteApplications();
  const notify = useSetup((s) => s.notify);
  const [sure, setSure] = useState(false);
  const setStatus = async (status: string) => {
    try {
      await update.mutateAsync({ id: a.id, body: { status } });
      notify(`${a.child_name || "The child"} is now ${APPLICATION_STATUSES.find(([k]) => k === status)?.[1].toLowerCase()}`);
    } catch (e) {
      notify(`Not changed: ${(e as Error).message}`);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={`status-${a.id}`} className="sr-only">Status</label>
      <Select id={`status-${a.id}`} value={a.status} disabled={update.isPending} onChange={(e) => void setStatus(e.target.value)} className="w-44">
        {APPLICATION_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
      {sure
        ? <Button size="sm" variant="destructive" disabled={removeApp.isPending} onClick={() => void removeApp.mutateAsync([a.id]).then(() => notify("Removed the application"), (e) => notify(`Not removed: ${(e as Error).message}`))}>Remove for good</Button>
        : <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setSure(true)}><HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" /> Remove</Button>}
    </div>
  );
}

/** One line for a step: what happened there, or what's waiting */
function summaryOf(a: Application, st: Step): string {
  const state = stateOf(a, st);
  const row = a.steps.find((p) => p.step_id === st.id);
  const pay = a.payments.find((p) => p.step_id === st.id && p.status === "success");
  if (pay) return `${inr(pay.amount)} by ${pay.gateway_payment_mode || pay.gateway}${pay.gateway_transaction_id ? `, ref ${pay.gateway_transaction_id}` : ""}`;
  if ((st.id === "slot" || st.id === "visit") && a.visits[0]) return `${dateTime(a.visits[0].expected_at)}${a.visits[0].gate ? `, ${a.visits[0].gate}` : ""}, pass ${a.visits[0].pass_code}`;
  if (st.id === "form" && state === "done") return `Sent with ${a.documents.length} documents`;
  if (state === "skipped") return "Skipped";
  if (state === "submitted") return "Sent by the family, waiting for the school";
  if (state === "now") return st.owner === "family" ? "Waiting for the family" : "Waiting for your team";
  if (state === "done") return row?.completed_at ? `Done ${dateTime(row.completed_at)}` : "Done";
  return "Not reached yet.";
}

/** The picked step: title and summary, its actions, then its answers and the documents, payment or visit it holds */
function StepPanel({ a, st, no }: { a: Application; st: Step; no: number }) {
  const save = useSaveStep();
  const notify = useSetup((s) => s.notify);
  const [editing, setEditing] = useState(false);
  const [desk, setDesk] = useState(false);
  const row = a.steps.find((p) => p.step_id === st.id);
  const state = stateOf(a, st);
  const finished = state === "done" || state === "skipped";
  const answers = row?.answers ?? {};
  const feeSource = st.sections.flatMap((s) => s.fields).find((f) => f.source && FEE_KIND[f.source])?.source;
  const hasVisit = st.id === "visit" || st.sections.some((s) => s.fields.some((f) => f.type === "slot"));
  const asks = st.sections.some((s) => s.fields.some((f) => f.type !== "note" && f.type !== "payment" && f.type !== "slot"));

  const run = async (body: { submit?: boolean; skip?: boolean }, words: string) => {
    try {
      await save.mutateAsync({ id: a.id, stepId: st.id, body: { answers, ...body } });
      notify(`${st.title}: ${words}`);
    } catch (e) {
      const err = e as ApiError;
      notify(err.body && typeof err.body === "object" && "answers" in err.body ? `${st.title} isn't complete. Edit answers to fill in what's missing.` : `Not saved: ${err.message}`);
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t px-5 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-body font-bold">Step {no} · {st.title}</p>
          <p className="text-small text-muted-foreground">{summaryOf(a, st)}</p>
        </div>
        {a.status === "in_progress" && (
          <div className="flex flex-wrap gap-2">
            {asks && st.id !== "form" && <Button size="sm" variant="outline" onClick={() => setEditing(true)}><HugeiconsIcon icon={PencilEdit02Icon} data-icon="inline-start" /> Edit answers</Button>}
            {!finished && st.skippable && <Button size="sm" variant="ghost" disabled={save.isPending} onClick={() => void run({ skip: true }, "skipped")}>Skip</Button>}
            {!finished && <Button size="sm" disabled={save.isPending} onClick={() => void run({ submit: true }, "completed")}><HugeiconsIcon icon={CheckmarkCircle02Icon} data-icon="inline-start" /> Mark complete</Button>}
          </div>
        )}
      </div>
      {row?.note && <p className="rounded-2xl bg-warn-soft px-4 py-3 text-small text-warn">{row.note}</p>}
      {st.id === "form" ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-small">{a.documents.length} documents on file. The answers are under Overview below, each section editable; the family sees your changes.</p>
      ) : asks && <div className="rounded-2xl bg-secondary/60 p-4"><Answers a={a} st={st} answers={answers} /></div>}
      {st.id !== "form" && <Documents a={a} stepId={st.id} />}
      {feeSource && <Payments a={a} stepId={st.id} source={feeSource} canTake={!finished && a.status === "in_progress"} onDesk={() => setDesk(true)} />}
      {hasVisit && a.visits.length > 0 && <VisitList a={a} />}

      <Drawer open={editing} onClose={() => setEditing(false)}>{editing && <StepEditor a={a} st={st} onDone={() => setEditing(false)} />}</Drawer>
      <Drawer open={desk} onClose={() => setDesk(false)}>{desk && <DeskPayment a={a} onDone={() => setDesk(false)} />}</Drawer>
    </div>
  );
}

const VISIT_WORDS: Record<string, string> = {
  pending: "Waiting for approval", expected: "Expected", checked_in: "On campus", checked_out: "Came and left", no_show: "Didn't come", cancelled: "Cancelled", rejected: "Turned away",
};

function VisitList({ a }: { a: Application }) {
  return (
    <ul className="flex flex-col divide-y">
      {a.visits.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-small first:pt-0 last:pb-0">
          <span className="flex flex-col"><b className="font-semibold">{dateTime(v.expected_at)}</b><span className="text-caption text-muted-foreground">{v.gate || "Any gate"}, pass {v.pass_code}</span></span>
          <Pill className={v.status === "checked_in" || v.status === "checked_out" ? "bg-success-soft text-success" : v.status === "expected" ? "bg-accent-soft text-accent" : undefined}>{VISIT_WORDS[v.status] ?? v.status}</Pill>
        </li>
      ))}
    </ul>
  );
}

/** A card with a title, like Keyed's Card: the tabs' building block */
function TabCard({ title, aside, className, children }: { title?: string; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <Card className={cn("gap-3 p-5", className)}>
      {(title || aside) && <div className="flex items-center gap-2.5">{title && <h3 className="text-h3 font-bold tracking-tight">{title}</h3>}{aside && <span className="ml-auto inline-flex items-center gap-1.5">{aside}</span>}</div>}
      {children}
    </Card>
  );
}

/** Overview: every section of the application form as a card, readable and editable */
function OverviewTab({ a }: { a: Application }) {
  const [editing, setEditing] = useState(false);
  const form = formOf(a);
  if (!form) return <TabCard><p className="text-small text-muted-foreground">This journey has no application form.</p></TabCard>;
  const sections = form.step.sections.filter((s) => s.fields.some((f) => f.type !== "note"));
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      {sections.map((sec) => {
        const missing = missingIn(sec, form.answers);
        return (
          <TabCard key={sec.id} title={sec.title} aside={<>
            {missing > 0 && <Pill className="bg-warn-soft text-warn">{missing} missing</Pill>}
            {a.status === "in_progress" && <Button size="xs" variant="outline" onClick={() => setEditing(true)}><HugeiconsIcon icon={PencilEdit02Icon} data-icon="inline-start" /> Edit</Button>}
          </>}>
            <Answers a={a} st={{ ...form.step, sections: [sec] }} answers={form.answers} bare />
          </TabCard>
        );
      })}
      <Drawer open={editing} onClose={() => setEditing(false)}>{editing && <StepEditor a={a} st={form.step} onDone={() => setEditing(false)} />}</Drawer>
    </div>
  );
}

function VisitTab({ a }: { a: Application }) {
  if (!a.visits.length) return <TabCard><Empty><EmptyHeader><EmptyTitle>No visit booked</EmptyTitle><EmptyDescription>The family books a visit on their slot booking step.</EmptyDescription></EmptyHeader></Empty></TabCard>;
  return <TabCard title="Campus visit"><VisitList a={a} /></TabCard>;
}

function PaymentsTab({ a }: { a: Application }) {
  const tone = (s: string) => (s === "success" ? "bg-success-soft text-success" : s === "pending" ? "bg-warn-soft text-warn" : s === "failed" ? "bg-error-soft text-error" : undefined);
  const head = (h: string) => <th key={h} className="pb-2 text-left text-caption font-semibold text-muted-foreground">{h}</th>;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <TabCard title="Payments">
        <div className="overflow-x-auto">
          <table className="w-full text-small">
            <thead><tr className="border-b">{["Fee", "Amount", "Mode", "Status", "Date"].map(head)}</tr></thead>
            <tbody className="divide-y">
              {a.payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5">{p.kind_label}</td>
                  <td className="py-2.5 font-mono tabular-nums">{inr(p.amount)}</td>
                  <td className="py-2.5">{p.gateway_payment_mode || p.gateway}{p.receipt_url && <a href={p.receipt_url} target="_blank" rel="noopener" className="ml-2 text-accent underline">Receipt</a>}</td>
                  <td className="py-2.5"><Pill className={tone(p.status)}>{p.status === "success" ? "Paid" : p.status === "pending" ? "To check" : p.status.replace(/_/g, " ")}</Pill>{p.failure_reason && <small className="mt-0.5 block text-muted-foreground">{p.failure_reason}</small>}</td>
                  <td className="py-2.5 whitespace-nowrap">{dateOnly(p.paid_at ?? p.created_at)}</td>
                </tr>
              ))}
              {!a.payments.length && <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">No payments yet</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-caption text-muted-foreground">Approve receipts and take desk payments on the fee step in the journey above.</p>
      </TabCard>
      <TabCard title="Fee plan">
        {Object.entries(a.fees).length ? Object.entries(a.fees).map(([source, fee]) => (
          <div key={source} className="flex items-start justify-between gap-3 border-b py-2 last:border-0">
            <span className="min-w-0"><b className="block text-small font-semibold">{source === "registration_fee" ? "Application fee" : "Admission fee"}</b>
              <span className="block truncate text-caption text-muted-foreground">{fee.lines.map((l) => l.label).join(", ") || "No plan published"}</span></span>
            <b className="tabular-nums">{inr(fee.amount)}</b>
          </div>
        )) : <p className="text-small text-muted-foreground">No fee plan for this campus and grade.</p>}
      </TabCard>
    </div>
  );
}

function DocumentsTab({ a }: { a: Application }) {
  const steps = journeySteps(a).filter((st) => a.documents.some((d) => d.step_id === st.id));
  if (!steps.length) return <TabCard><Empty><EmptyHeader><EmptyTitle>No documents yet</EmptyTitle><EmptyDescription>Files the family uploads on any step show here.</EmptyDescription></EmptyHeader></Empty></TabCard>;
  return <div className="flex flex-col gap-4">{steps.map((st) => <TabCard key={st.id} title={st.title}><Documents a={a} stepId={st.id} /></TabCard>)}</div>;
}

/* ---------------- notes, audit ---------------- */

function NotesTab({ file, childId, onAdd }: { file: FamilyFile; childId: number; onAdd: () => void }) {
  const remove = useDeleteNote();
  const notify = useSetup((s) => s.notify);
  const notes = file.notes.filter((n) => !n.application || n.application === childId);
  return (
    <TabCard title="Notes" aside={<Button size="xs" variant="outline" onClick={onAdd}>Log a note</Button>}>
      {notes.length ? (
        <ul className="flex flex-col divide-y">
          {notes.map((n) => (
            <li key={n.id} className="flex items-start justify-between gap-3 py-3">
              <span className="min-w-0"><b className="block text-body font-semibold whitespace-pre-wrap">{n.body}</b>
                <span className="text-small text-muted-foreground">{n.author} · {dateTime(n.created_at)}{n.application ? "" : " · whole family"}</span></span>
              <Button size="xs" variant="ghost" aria-label="Delete this note" onClick={() => void remove.mutateAsync({ familyId: file.family.id, noteId: n.id }).then(() => notify("Note deleted"))}>
                <HugeiconsIcon icon={Delete02Icon} />
              </Button>
            </li>
          ))}
        </ul>
      ) : <Empty><EmptyHeader><EmptyTitle>No notes yet</EmptyTitle><EmptyDescription>Notes stay with the team. Families never see them.</EmptyDescription></EmptyHeader></Empty>}
    </TabCard>
  );
}

function NoteForm({ file, childId, onDone }: { file: FamilyFile; childId?: number; onDone: () => void }) {
  const add = useAddNote();
  const notify = useSetup((s) => s.notify);
  const [body, setBody] = useState("");
  const [about, setAbout] = useState(childId ? String(childId) : "");
  const save = async () => {
    try {
      await add.mutateAsync({ familyId: file.family.id, body: body.trim(), application: about ? Number(about) : null });
      notify("Note saved");
      onDone();
    } catch { /* the drawer shows the error */ }
  };
  return (
    <SheetForm title="Log a note" description="For the team only. Families never see notes." submitLabel="Save the note" onSubmit={() => void save()}
      saving={add.isPending} error={(add.error as ApiError | null)?.message} canSave={!!body.trim()} why="Write the note first">
      <Group title="Note">
        <Labelled id="n-body" label="Note"><Textarea id="n-body" autoFocus rows={6} value={body} maxLength={5000} onChange={(e) => setBody(e.target.value)} /></Labelled>
        {file.applications.length > 0 && (
          <Labelled id="n-about" label="About">
            <Select id="n-about" value={about} onChange={(e) => setAbout(e.target.value)}>
              <option value="">The whole family</option>
              {file.applications.map((x) => <option key={x.id} value={x.id}>{x.child_name || x.reference}</option>)}
            </Select>
          </Labelled>
        )}
      </Group>
    </SheetForm>
  );
}

function AuditTab({ file, childId }: { file: FamilyFile; childId: number }) {
  const rows = file.activity.filter((x) => !x.application || x.application === childId);
  return (
    <TabCard title="Audit" aside={<span className="text-caption text-muted-foreground">What the team and the family did, newest first</span>}>
      <div className="overflow-x-auto">
        <table className="w-full text-small">
          <thead><tr className="border-b">{["When", "Who", "What"].map((h) => <th key={h} className="pb-2 text-left text-caption font-semibold text-muted-foreground">{h}</th>)}</tr></thead>
          <tbody className="divide-y">
            {rows.map((x) => (
              <tr key={x.id}><td className="py-2.5 pr-4 whitespace-nowrap">{dateTime(x.at)}</td><td className="py-2.5 pr-4">{x.by}</td><td className="py-2.5">{x.text}</td></tr>
            ))}
            {!rows.length && <tr><td colSpan={3} className="py-6 text-center text-muted-foreground">Nothing yet</td></tr>}
          </tbody>
        </table>
      </div>
    </TabCard>
  );
}


/** A titled part of a step (a form section, its documents, its payment) */
const Block = ({ id, title, aside, children }: { id?: string; title: string; aside?: React.ReactNode; children: React.ReactNode }) => (
  <section id={id} className="flex scroll-mt-28 flex-col gap-3">
    <div className="flex items-center justify-between gap-3 border-b pb-2">
      <h4 className="text-small font-semibold">{title}</h4>{aside}
    </div>
    {children}
  </section>
);

/** A step's answers, one block per section; a repeating section shows one small card per row */
/** A step's answers, section by section. bare: one section inside a card that already has its title, in Keyed's
 *  label-then-answer rows (a file links to the upload) */
export function Answers({ a, st, answers, bare }: { a: Application; st: Step; answers: Record<string, unknown>; bare?: boolean }) {
  const sections = st.sections.filter((sec) => sec.fields.some((f) => f.type !== "note"));
  if (!sections.length) return <p className="text-small text-muted-foreground">Nothing to fill in on this step.</p>;
  const rowsOf = (fields: Field[], values: Record<string, unknown>) => (
    <dl className="grid grid-cols-5 gap-x-3 gap-y-2 text-small">
      {fields.map((f) => {
        const text = answerText(a, f, values[f.key]);
        const doc = f.type === "file" ? a.documents.find((d) => d.id === values[f.key]) : undefined;
        return (
          <div key={f.id} className="contents">
            <dt className="col-span-2 text-muted-foreground">{f.label}</dt>
            <dd className="col-span-3 min-w-0 break-words">
              {doc?.url ? <a href={doc.url} target="_blank" rel="noopener" className="block truncate font-medium text-accent underline">{doc.original_name}</a>
                : text || <span className="text-muted-foreground">Not given</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
  if (bare) {
    const sec = sections[0];
    const fields = sec.fields.filter((f) => f.type !== "note");
    if (!sec.repeat) return rowsOf(fields, answers);
    const rows = Array.isArray(answers[sec.id]) ? (answers[sec.id] as Record<string, unknown>[]) : [];
    return rows.length
      ? <div className="flex flex-col gap-3">{rows.map((r, i) => <div key={i} className="rounded-2xl border p-4"><b className="mb-2 block text-small font-semibold">{sec.repeat?.one || "Entry"} {i + 1}</b>{rowsOf(fields, r)}</div>)}</div>
      : <p className="text-small text-muted-foreground">None added yet.</p>;
  }
  const grid = (fields: Field[], values: Record<string, unknown>) => (
    <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {fields.map((f) => {
        const text = answerText(a, f, values[f.key]);
        return (
          <div key={f.id} className={cn("flex min-w-0 flex-col gap-1", f.width === "full" && "sm:col-span-2")}>
            <dt className="text-caption text-muted-foreground">{f.label}</dt>
            <dd className={cn("text-small break-words", text ? "font-medium" : "text-muted-foreground")}>{text || "Not answered"}</dd>
          </div>
        );
      })}
    </dl>
  );
  return (
    <div className="flex flex-col gap-6">
      {sections.map((sec) => {
        const fields = sec.fields.filter((f) => f.type !== "note");
        const rows = sec.repeat ? (Array.isArray(answers[sec.id]) ? (answers[sec.id] as Record<string, unknown>[]) : []) : null;
        return (
          <Block key={sec.id} id={`sec-${a.id}-${st.id}-${sec.id}`} title={sec.title} aside={rows ? <span className="text-caption text-muted-foreground">{rows.length} added</span> : undefined}>
            {rows
              ? rows.length
                ? <div className="grid gap-3">{rows.map((r, i) => (
                    <div key={i} className="rounded-2xl border p-4"><b className="mb-3 block text-caption font-semibold text-muted-foreground">{sec.repeat?.one || "Entry"} {i + 1}</b>{grid(fields, r)}</div>
                  ))}</div>
                : <p className="text-small text-muted-foreground">None added yet.</p>
              : grid(fields, answers)}
          </Block>
        );
      })}
    </div>
  );
}

/** The school edits a step's answers (the ones that are plain answers), saves them, or saves and completes the step */
function StepEditor({ a, st, onDone }: { a: Application; st: Step; onDone: () => void }) {
  const save = useSaveStep();
  const notify = useSetup((s) => s.notify);
  const saved = a.steps.find((p) => p.step_id === st.id)?.answers ?? {};
  const [values, setValues] = useState<Record<string, unknown>>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: string, v: unknown) => setValues((x) => ({ ...x, [k]: v }));
  const editable = (f: Field) => EDITABLE.has(f.type) && !f.source;
  const done = ["done", "skipped"].includes(a.steps.find((p) => p.step_id === st.id)?.status ?? "");

  const send = async (submit: boolean) => {
    setErrors({});
    try {
      await save.mutateAsync({ id: a.id, stepId: st.id, body: { answers: values, submit: submit || undefined } });
      notify(submit ? `${st.title}: completed` : `Saved ${st.title}`);
      onDone();
    } catch (e) {
      // Errors come back under answers, keyed by answer key: each shows under its question
      const answers = ((e as ApiError).body as { answers?: unknown } | undefined)?.answers;
      if (answers && typeof answers === "object") setErrors(Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, String(Array.isArray(v) ? v[0] : v)])));
    }
  };

  return (
    <SheetForm title={st.title} description={`${a.child_name || "Child"} · answers the school can change`} submitLabel={done ? "Save changes" : "Save"}
      onSubmit={() => void send(false)} saving={save.isPending} error={(save.error as ApiError | null)?.message}
      danger={!done ? <Button type="button" variant="outline" disabled={save.isPending} onClick={() => void send(true)}><HugeiconsIcon icon={CheckmarkCircle02Icon} data-icon="inline-start" /> Save and complete</Button> : undefined}>
      {st.sections.map((sec) => {
        const fields = sec.fields.filter((f) => f.type !== "note");
        if (!fields.length) return null;
        if (sec.repeat) return (
          <Group key={sec.id} title={sec.title}>
            <p className="text-small text-muted-foreground">Rows the family added are kept as they are.</p>
            <Answers a={a} st={{ ...st, sections: [sec] }} answers={saved} />
          </Group>
        );
        return (
          <Group key={sec.id} title={sec.title}>
            {fields.map((f) => {
              const id = `a-${f.id}`;
              const v = values[f.key];
              const error = errors[f.key];
              if (!editable(f)) return (
                <Labelled key={f.id} id={id} label={f.label}>
                  <p id={id} className="text-small text-muted-foreground">{answerText(a, f, v) || "Not answered"} · {f.source ? "set on the application" : "changed by the family"}</p>
                </Labelled>
              );
              const label = <>{f.label}{f.required && <span className="text-error"> *</span>}</>;
              return (
                <Labelled key={f.id} id={id} label={label} error={error}>
                  {f.type === "textarea" ? <Textarea id={id} value={String(v ?? "")} aria-invalid={!!error} onChange={(e) => set(f.key, e.target.value)} />
                    : f.type === "toggle" ? <Switch id={id} checked={!!v} onCheckedChange={(on) => set(f.key, !!on)} />
                      : f.type === "select" || f.type === "seg" ? (
                        <Select id={id} value={String(v ?? "")} aria-invalid={!!error} onChange={(e) => set(f.key, e.target.value)}>
                          <option value="">Not answered</option>
                          {f.options.map((o) => <option key={o}>{o}</option>)}
                        </Select>
                      )
                        : f.type === "chips" || f.type === "tags" ? (
                          <Input id={id} value={Array.isArray(v) ? v.join(", ") : ""} placeholder="Separate with commas" aria-invalid={!!error}
                            onChange={(e) => set(f.key, e.target.value.split(",").map((x) => x.trim()).filter(Boolean))} />
                        )
                          : <input id={id} type={f.type === "tel" ? "tel" : f.type === "email" ? "email" : f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                            value={String(v ?? "")} aria-invalid={!!error} className={control} onChange={(e) => set(f.key, e.target.value)} />}
                </Labelled>
              );
            })}
          </Group>
        );
      })}
    </SheetForm>
  );
}

/* ---------------- documents, payments ---------------- */

function Documents({ a, stepId }: { a: Application; stepId: string }) {
  const review = useReviewDocument();
  const notify = useSetup((s) => s.notify);
  const [asking, setAsking] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const docs = a.documents.filter((d) => d.step_id === stepId);
  if (!docs.length) return null;

  const decide = async (docId: number, decision: "approve" | "reupload") => {
    try {
      await review.mutateAsync({ id: a.id, docId, decision, note });
      notify(decision === "approve" ? "Approved" : "Asked the family to upload it again");
      setAsking(null);
      setNote("");
    } catch (e) {
      notify(`Not saved: ${(e as Error).message}`);
    }
  };

  return (
    <Block id={`sec-${a.id}-${stepId}-documents`} title="Documents" aside={<span className="text-caption text-muted-foreground">{docs.filter((d) => d.status === "approved").length} of {docs.length} approved</span>}>
        <ul className="flex flex-col divide-y">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <a href={d.url} target="_blank" rel="noopener" className="inline-flex min-w-0 items-center gap-2 text-small font-semibold hover:underline">
                  <HugeiconsIcon icon={File01Icon} className="size-4 shrink-0" aria-hidden /><span className="truncate">{d.original_name || d.field_key}</span>
                </a>
                <span className="flex items-center gap-2">
                  <Pill className={d.status === "approved" ? "bg-success-soft text-success" : d.status === "submitted" ? "bg-warn-soft text-warn" : "bg-error-soft text-error"}>
                    {d.status === "approved" ? "Approved" : d.status === "submitted" ? "To check" : "Asked again"}
                  </Pill>
                  {d.status !== "approved" && <Button size="sm" disabled={review.isPending} onClick={() => void decide(d.id, "approve")}>Approve</Button>}
                  {d.status === "submitted" && <Button size="sm" variant="ghost" onClick={() => { setAsking(d.id); setNote(""); }}>Ask again</Button>}
                </span>
              </div>
              {d.reupload_note && <p className="text-caption text-muted-foreground">{d.reupload_note}</p>}
              {asking === d.id && (
                <div className="flex flex-wrap gap-2">
                  <Input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="What's wrong, so the family knows what to upload" className="min-w-60 flex-1" aria-label="What's wrong" />
                  <Button size="sm" disabled={!note.trim() || review.isPending} onClick={() => void decide(d.id, "reupload")}>Send</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
    </Block>
  );
}

function Payments({ a, stepId, source, canTake, onDesk }: { a: Application; stepId: string; source: string; canTake: boolean; onDesk: () => void }) {
  const review = useReviewPayment();
  const notify = useSetup((s) => s.notify);
  const [rejecting, setRejecting] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const pays = a.payments.filter((p) => p.step_id === stepId);
  const paid = pays.some((p) => p.status === "success");

  const decide = async (payId: number, decision: "approve" | "reject") => {
    try {
      await review.mutateAsync({ id: a.id, payId, decision, note });
      notify(decision === "approve" ? "Payment approved" : "Payment not accepted; the family can send it again");
      setRejecting(null);
    } catch (e) {
      notify(`Not saved: ${(e as Error).message}`);
    }
  };

  return (
    <Block title="Payment" aside={!paid && canTake ? <Button size="sm" variant="outline" onClick={onDesk}>Take it at the desk</Button> : undefined}>
      {pays.length ? (
        <ul className="flex flex-col divide-y">
          {pays.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-3 text-small">
                <span className="flex min-w-0 flex-col">
                  <b>{p.kind_label}, {inr(p.amount)}</b>
                  <span className="text-caption text-muted-foreground">{[p.gateway_payment_mode || p.gateway, p.gateway_transaction_id, dateTime(p.paid_at ?? p.created_at)].filter(Boolean).join(", ")}</span>
                </span>
                <span className="flex items-center gap-2">
                  {p.receipt_url && <a href={p.receipt_url} target="_blank" rel="noopener" className="text-small underline">Receipt</a>}
                  <Pill className={p.status === "success" ? "bg-success-soft text-success" : p.status === "pending" ? "bg-warn-soft text-warn" : "bg-error-soft text-error"}>
                    {p.status === "success" ? "Paid" : p.status === "pending" ? "To check" : p.status.replace(/_/g, " ")}
                  </Pill>
                  {p.status === "pending" && <>
                    <Button size="sm" disabled={review.isPending} onClick={() => void decide(p.id, "approve")}>Approve</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setRejecting(p.id); setNote(""); }}>Not accepted</Button>
                  </>}
                </span>
              </div>
              {p.failure_reason && <p className="text-caption text-muted-foreground">{p.failure_reason}</p>}
              {rejecting === p.id && (
                <div className="flex flex-wrap gap-2">
                  <Input autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why, so the family can send the right receipt" className="min-w-60 flex-1" aria-label="Why" />
                  <Button size="sm" variant="destructive" disabled={!note.trim() || review.isPending} onClick={() => void decide(p.id, "reject")}>Not accepted</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="text-small text-muted-foreground">{Number(a.fees[source]?.amount) > 0 ? `${inr(a.fees[source].amount)} to pay. Not paid yet.` : "No fee is set for this child's campus, year and grade yet."}</p>}
    </Block>
  );
}

/** A fee paid at the desk: recorded as paid now, and its step completes */
function DeskPayment({ a, onDone }: { a: Application; onDone: () => void }) {
  const pay = useDeskPayment();
  const notify = useSetup((s) => s.notify);
  const feeSteps = journeySteps(a).flatMap((st) => st.sections.flatMap((sec) => sec.fields
    .filter((f) => f.source && FEE_KIND[f.source] && !a.payments.some((p) => p.kind === FEE_KIND[f.source!] && p.status === "success"))
    .map((f) => ({ step: st, source: f.source! }))));
  const [stepId, setStepId] = useState(feeSteps[0]?.step.id ?? "");
  const [method, setMethod] = useState("cash");
  const [reference, setReference] = useState("");
  const chosen = feeSteps.find((x) => x.step.id === stepId);
  const amount = chosen ? a.fees[chosen.source]?.amount : undefined;

  const submit = async () => {
    try {
      await pay.mutateAsync({ id: a.id, body: { step_id: stepId, method, reference } });
      notify(`Recorded ${amount ? inr(amount) : "the payment"} as paid`);
      onDone();
    } catch { /* the drawer shows the error */ }
  };

  return (
    <SheetForm title="Take a payment at the desk" description={`${a.child_name || "Child"} · recorded as paid now, and its step completes`}
      submitLabel={amount ? `Record ${inr(amount)} as paid` : "Record as paid"} onSubmit={() => void submit()} saving={pay.isPending}
      error={(pay.error as ApiError | null)?.message} canSave={!!chosen} why="No fee is left to pay">
      <Group title="Payment">
        <Labelled id="d-step" label="Fee">
          <Select id="d-step" value={stepId} onChange={(e) => setStepId(e.target.value)}>
            {feeSteps.map((x) => <option key={x.step.id} value={x.step.id}>{x.step.title}{a.fees[x.source] ? ` · ${inr(a.fees[x.source].amount)}` : ""}</option>)}
          </Select>
        </Labelled>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="d-method" label="Paid by">
            <Select id="d-method" value={method} onChange={(e) => setMethod(e.target.value)}>{DESK_METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          </Labelled>
          <Labelled id="d-ref" label="Reference">
            <input id="d-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Cheque or transaction number" className={control} />
          </Labelled>
        </div>
      </Group>
    </SheetForm>
  );
}

function FileSkeleton() {
  return (
    <div aria-busy aria-label="Loading the family" className="flex flex-col gap-4">
      <Skeleton className="h-4 w-20" />
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2"><Skeleton className="h-28 rounded-4xl" /><Skeleton className="h-96 rounded-4xl" /></div>
        <div className="flex flex-col gap-4"><Skeleton className="h-56 rounded-4xl" /><Skeleton className="h-72 rounded-4xl" /></div>
      </div>
    </div>
  );
}
