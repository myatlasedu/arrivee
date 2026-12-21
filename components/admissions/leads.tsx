"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar03Icon, Call02Icon, Cancel01Icon, Delete02Icon, PlusSignIcon, UserAdd01Icon, UserMultipleIcon, UserSwitchIcon } from "@hugeicons/core-free-icons";
import { pageFamilies, type LeadInput, type LeadRow } from "@/api/admissions.api";
import { HeatPill, LeadDrawer, LeadStatusChip, NextCall, type LeadAsk } from "@/components/admissions/lead";
import { ago, Kpi, of } from "@/components/admissions/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Chip, DataTable, Two, Who } from "@/components/setup/data-table";
import { Group } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { control } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Select as Picker, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { zodRule } from "@/lib/form";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { staffSchema } from "@/schemas/school.schema";
import { admissionKeys, campusHref, useAddChild, useCampus, useCreateLead, useDeleteFamilies, useLeadOptions, useLeadStep, useLeadSummary, useUpdateLead, useYearsAndGrades } from "@/services/admissions.service";
import { useMe } from "@/services/auth.service";
import { useCampusNames } from "@/services/campus.service";
import { useSetup } from "@/store/setup.store";

/*
 * Leads, after Keyed's Admissions v2 Leads: every family that has asked about admission, most points first. A counsellor
 * opens on their own calls, the admin on every lead. A lead becomes an application when a child is added.
 * Calls: the numbers (once per campus), the choices (once) and the paged list (per search, filter and page).
 */

export const CHANNELS = [["walk_in", "Walk-in"], ["phone", "Phone call"], ["website", "Website"], ["portal", "Family portal"], ["referral", "Referral"], ["event", "Event"], ["social", "Social media"], ["other", "Other"]] as const;
export const channelLabel = (v: string) => CHANNELS.find(([k]) => k === v)?.[1] ?? v.replace(/_/g, " ");
/** Which leads: the server's ?view and ?counsellor for each */
const VIEWS = {
  counsellor: [["calls", "To call", { view: "to_call", counsellor: "me" }], ["mine", "My leads", { counsellor: "me" }], ["all", "All leads", {}], ["free", "Unassigned", { counsellor: "none" }]],
  admin: [["all", "All leads", {}], ["calls", "To call", { view: "to_call" }], ["free", "Unassigned", { counsellor: "none" }]],
} as const satisfies Record<string, readonly (readonly [string, string, Record<string, string>])[]>;
const HEATS = [["hot", "Hot"], ["warm", "Warm"], ["cool", "Cool"]] as const;
export const familyHref = (id: number, campus: string) => campusHref(`/admission/families/${id}`, campus);

/** A filter above the list: "all" sends nothing */
function Filter({ label, all, value, onChange, items }: { label: string; all: string; value: string; onChange: (v: string) => void; items: readonly { value: string; label: string }[] }) {
  return (
    <Picker value={value} onValueChange={(v) => onChange(v ?? "all")}>
      <SelectTrigger size="sm" aria-label={label} className="min-w-32"><SelectValue>{(v: string) => items.find((i) => i.value === v)?.label ?? all}</SelectValue></SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value="all">{all}</SelectItem>
          {items.map((i) => <SelectItem key={i.value} value={i.value}>{i.label}</SelectItem>)}
        </SelectGroup>
      </SelectContent>
    </Picker>
  );
}

/** Waits for who is signed in: it decides which list opens first */
export function LeadsPage() {
  const me = useMe();
  if (me.isPending) return <div aria-busy aria-label="Loading leads" className="flex flex-col gap-6"><Skeleton className="h-10 w-40" /><Skeleton className="h-24" /><Skeleton className="h-96" /></div>;
  return <LeadsList counsellor={me.data?.user.desk === "counsellor"} />;
}

function LeadsList({ counsellor }: { counsellor: boolean }) {
  const router = useRouter();
  const campus = useCampus();
  const summary = useLeadSummary().data;
  const options = useLeadOptions().data;
  const remove = useDeleteFamilies();
  const step = useLeadStep();
  const notify = useSetup((s) => s.notify);
  const views = counsellor ? VIEWS.counsellor : VIEWS.admin;
  const [view, setView] = useState<string>(views[0][0]);
  const [status, setStatus] = useState("all");
  const [heat, setHeat] = useState("all");
  const [source, setSource] = useState("all");
  const [who, setWho] = useState("all");
  const [capturing, setCapturing] = useState(false);
  const [addFor, setAddFor] = useState<LeadRow | null>(null);
  const [ask, setAsk] = useState<LeadAsk | null>(null);
  const picked = (v: string) => (v === "all" ? "" : v);

  // Someone else's lead: say why nothing opens, rather than let the save fail
  const work = (f: LeadRow, run: () => void) => (f.lead.can_work ? run() : notify(`This is ${f.lead.counsellor_name}'s lead. Ask your admin to reassign it.`));
  const reopen = async (f: LeadRow) => {
    try {
      await step.mutateAsync({ id: f.id, step: { action: "reopen" } });
      notify(`Reopened ${f.name || f.email}`);
    } catch (e) {
      notify(`Not reopened: ${(e as Error).message}`);
    }
  };

  return (
    <DataTable<LeadRow>
      title="Leads"
      sub="Every family that has asked about admission, most points first. A lead becomes an application when a child is added."
      add={{ label: "Capture a lead", icon: PlusSignIcon, onClick: () => setCapturing(true) }}
      before={
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label={counsellor ? "My calls" : "To call"} value={summary?.to_call} sub={summary && (summary.overdue ? <span className="font-semibold text-error">{summary.overdue} overdue</span> : "None overdue")} />
            <Kpi label="Hot leads" value={summary?.hot} sub="150 points or more" />
            <Kpi label="Unassigned" value={summary?.unassigned} sub={summary?.no_campus ? `${summary.no_campus} with no campus chosen` : "No counsellor yet"} />
            <Kpi label="Leads" value={summary?.total} sub={summary && `${summary.today} today, ${of(summary.started, summary.total)} applied`} />
          </div>
          <Drawer open={capturing} onClose={() => setCapturing(false)}>
            {capturing && <LeadForm onDone={(id) => { setCapturing(false); if (id) router.push(familyHref(id, campus)); }} />}
          </Drawer>
          <Drawer open={!!addFor} onClose={() => setAddFor(null)}>
            {addFor && <ChildForm familyId={addFor.id} parent={addFor.name} campusId={addFor.campus} onDone={(id) => { setAddFor(null); if (id) router.push(familyHref(addFor.id, campus)); }} />}
          </Drawer>
          <LeadDrawer ask={ask} onClose={() => setAsk(null)} />
        </>
      }
      toolbar={
        <>
          <ToggleGroup size="sm" spacing={0} value={[view]} onValueChange={(v) => v[0] && setView(v[0])} aria-label="Which leads" className="rounded-pill bg-secondary p-0.5">
            {views.map(([v, l]) => <ToggleGroupItem key={v} value={v} className="px-3 aria-pressed:bg-foreground aria-pressed:text-background">{l}</ToggleGroupItem>)}
          </ToggleGroup>
          <Filter label="Status" all="Every status" value={status} onChange={setStatus} items={options?.statuses ?? []} />
          <Filter label="Potential" all="Hot to cool" value={heat} onChange={setHeat} items={HEATS.map(([value, label]) => ({ value, label }))} />
          <Filter label="Source" all="Every source" value={source} onChange={setSource} items={options?.sources ?? []} />
          {!counsellor && view !== "free" && (
            <Filter label="Counsellor" all="Every counsellor" value={who} onChange={setWho}
              items={(options?.counsellors ?? []).filter((c) => !campus || String(c.campus) === campus).map((c) => ({ value: String(c.id), label: c.name }))} />
          )}
        </>
      }
      queryKey={admissionKeys.leads}
      filters={{ campus, status: picked(status), heat: picked(heat), source: picked(source), counsellor: counsellor ? "" : picked(who), ...views.find(([v]) => v === view)?.[2] }}
      fetchPage={pageFamilies}
      rowKey={(f) => String(f.id)}
      onOpen={(f) => router.push(familyHref(f.id, campus))}
      actions={[
        { label: () => "Log a call", icon: Call02Icon, onClick: (f) => (f.lead.status === "dropped" ? notify("This lead was dropped. Reopen it first.") : work(f, () => setAsk({ kind: "call", lead: f }))) },
        { label: () => "Add a child", icon: UserAdd01Icon, onClick: (f) => work(f, () => setAddFor(f)) },
        ...(counsellor ? [] : [{ label: (f: LeadRow) => (f.lead.counsellor ? "Reassign" : "Assign"), icon: UserSwitchIcon, onClick: (f: LeadRow) => setAsk({ kind: "assign", leads: [f] }) }]),
        { label: () => "Interested later", icon: Calendar03Icon, onClick: (f) => (f.lead.status === "dropped" ? notify("This lead was dropped. Reopen it first.") : work(f, () => setAsk({ kind: "later", lead: f }))) },
        { label: (f) => (f.lead.status === "dropped" ? "Reopen the lead" : "Drop the lead"), icon: Cancel01Icon, onClick: (f) => work(f, () => (f.lead.status === "dropped" ? void reopen(f) : setAsk({ kind: "drop", lead: f, applying: f.lead.status === "applying", source: f.lead.source }))) },
      ]}
      bulk={counsellor ? undefined : { label: "Assign", icon: UserSwitchIcon, onClick: (rows) => setAsk({ kind: "assign", leads: rows }) }}
      onDeleteRows={async (rows) => {
        await remove.mutateAsync(rows.map((f) => f.id));
        notify(`Removed ${rows.length} ${rows.length === 1 ? "family" : "families"}`);
      }}
      noun={["lead", "leads"]}
      search="Search parent, phone or email"
      empty={view === "calls"
        ? { icon: Call02Icon, title: "No calls to make", body: "New leads and follow-ups due today show here." }
        : { icon: UserMultipleIcon, title: "No leads yet", body: "Leads come in from the family portal, or capture a walk-in or a call here." }}
      columns={[
        { key: "family", label: "Family", cell: (f) => <Who name={f.name || f.email} sub={[f.phone, f.email].filter(Boolean).join(" · ")} /> },
        { key: "points", label: "Points", cell: (f) => <HeatPill lead={f.lead} /> },
        {
          key: "status", label: "Status", cell: (f) => (
            <span className="flex flex-col items-start gap-1">
              <LeadStatusChip lead={f.lead} />
              {(f.lead.drop_reason || f.children[0]?.step) && <span className="text-caption text-muted-foreground">{f.lead.drop_reason || f.children[0].step}</span>}
            </span>
          ),
        },
        { key: "counsellor", label: "Counsellor", hideBelow: "md", cell: (f) => f.lead.counsellor_name || <Chip tone="warn">Unassigned</Chip> },
        { key: "next", label: "Next call", hideBelow: "sm", cell: (f) => <NextCall lead={f.lead} /> },
        { key: "source", label: "Source", hideBelow: "lg", cell: (f) => <Two top={options?.sources.find((s) => s.value === f.lead.source)?.label ?? channelLabel(f.channel)} sub={`${f.campus_name || "No campus"} · ${ago(f.created_at)}`} /> },
      ]}
    />
  );
}

type LeadValues = { name: string; email: string; phone: string; campus: string; channel: string; note: string };
const LEAD_FIELDS: Record<string, keyof LeadValues> = { name: "name", email: "email", phone: "phone", campus: "campus", channel: "channel" };

/** Capture a lead (a walk-in, a call), or edit one: the same drawer */
export function LeadForm({ lead, onDone }: { lead?: LeadInput & { id: number }; onDone: (id?: number) => void }) {
  const campuses = useCampusNames();
  const create = useCreateLead();
  const update = useUpdateLead();
  const notify = useSetup((s) => s.notify);
  const { register, handleSubmit, setError, formState: { errors, isDirty } } = useForm<LeadValues>({
    defaultValues: {
      name: lead?.name ?? "", email: lead?.email ?? "", phone: lead?.phone ?? "", campus: lead?.campus ? String(lead.campus) : "",
      channel: lead?.channel ?? "walk_in", note: "",
    },
  });
  const saving = create.isPending || update.isPending;
  const serverError = (create.error ?? update.error) as ApiError | null;
  const star = <span className="text-error"> *</span>;

  const onSubmit = handleSubmit(async (v) => {
    const body = { name: v.name.trim(), email: v.email.trim(), phone: v.phone.replace(/[\s-]/g, ""), campus: v.campus ? Number(v.campus) : null, grade: null, channel: v.channel };
    try {
      if (lead) {
        await update.mutateAsync({ id: lead.id, body });
        notify(`Saved ${body.name}`);
        onDone(lead.id);
      } else {
        const { id } = await create.mutateAsync({ ...body, note: v.note.trim() });
        notify(`Captured ${body.name}`);
        onDone(id);
      }
    } catch (e) {
      Object.entries((e as ApiError).fields ?? {}).forEach(([k, message]) => LEAD_FIELDS[k] && setError(LEAD_FIELDS[k], { message }));
    }
  });

  return (
    <SheetForm title={lead ? "Edit the family" : "Capture a lead"} description={lead ? lead.name : "A walk-in, a call or a message. You can add their child next."}
      submitLabel={lead ? "Save changes" : "Capture the lead"} onSubmit={() => void onSubmit()} saving={saving} error={serverError?.message}
      canSave={!lead || isDirty} why="Change something to save">
      <Group title="Parent">
        <Labelled id="l-name" label={<>Name{star}</>} error={errors.name?.message}>
          <input id="l-name" autoFocus autoComplete="off" aria-invalid={!!errors.name} className={control} {...register("name", { validate: (v) => !!v.trim() || "Enter the parent's name" })} />
        </Labelled>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="l-phone" label="Mobile number" error={errors.phone?.message}>
            <input id="l-phone" type="tel" inputMode="numeric" placeholder="98765 43210" aria-invalid={!!errors.phone} className={control}
              {...register("phone", { validate: (v) => !v.trim() || zodRule(staffSchema.mobile)(v) })} />
          </Labelled>
          <Labelled id="l-email" label={<>Email{star}</>} error={errors.email?.message}>
            <input id="l-email" type="email" inputMode="email" placeholder="name@example.com" aria-invalid={!!errors.email} className={control} {...register("email", { validate: zodRule(staffSchema.email) })} />
          </Labelled>
        </div>
      </Group>
      <Group title="Interest">
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="l-campus" label="Campus" error={errors.campus?.message}>
            {campuses.isPending ? <Skeleton className="h-9 rounded-3xl" /> : (
              <Select id="l-campus" {...register("campus")}>
                <option value="">Not chosen yet</option>
                {campuses.data?.map((c) => <option key={c.id} value={c.id}>{c.name || "Unnamed campus"}</option>)}
              </Select>
            )}
          </Labelled>
          <Labelled id="l-channel" label="How they reached us" error={errors.channel?.message}>
            <Select id="l-channel" {...register("channel")}>{CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          </Labelled>
        </div>
        {!lead && (
          <Labelled id="l-note" label="Note">
            <textarea id="l-note" rows={3} placeholder="What they asked about, when to call back" className={cn(control, "h-auto resize-y py-2")} {...register("note")} />
          </Labelled>
        )}
      </Group>
    </SheetForm>
  );
}

type ChildValues = { child_name: string; campus: string; academic_year: string; grade: string };
const CHILD_FIELDS: Record<string, keyof ChildValues> = { child_name: "child_name", campus: "campus", academic_year: "academic_year", grade: "grade" };

/** Add a child to a family: their application starts on the published journey */
export function ChildForm({ familyId, parent, campusId, onDone }: { familyId: number; parent: string; campusId: number | null; onDone: (applicationId?: number) => void }) {
  const campuses = useCampusNames();
  const options = useYearsAndGrades();
  const add = useAddChild();
  const notify = useSetup((s) => s.notify);
  const { register, handleSubmit, setError, setValue, control: form, formState: { errors } } = useForm<ChildValues>({
    defaultValues: { child_name: "", campus: campusId ? String(campusId) : "", academic_year: "", grade: "" },
  });
  const campus = useWatch({ control: form, name: "campus" });
  const years = options.data?.years.filter((y) => y.campusId === campus && y.year.active) ?? [];
  const grades = options.data?.grades.filter((g) => g.campusId === campus && g.grade.active) ?? [];
  const star = <span className="text-error"> *</span>;

  const onSubmit = handleSubmit(async (v) => {
    try {
      const { id } = await add.mutateAsync({
        familyId, body: { child_name: v.child_name.trim(), campus: Number(v.campus), academic_year: v.academic_year ? Number(v.academic_year) : null, grade: v.grade ? Number(v.grade) : null },
      });
      notify(`Added ${v.child_name.trim()}. Their application is open.`);
      onDone(id);
    } catch (e) {
      Object.entries((e as ApiError).fields ?? {}).forEach(([k, message]) => CHILD_FIELDS[k] && setError(CHILD_FIELDS[k], { message }));
    }
  });

  return (
    <SheetForm title="Add a child" description={`To ${parent || "this family"}. Their application starts at the first step of your journey.`}
      submitLabel="Add the child" onSubmit={() => void onSubmit()} saving={add.isPending} error={(add.error as ApiError | null)?.message}>
      <Group title="Child">
        <Labelled id="c-name" label={<>Child&apos;s name{star}</>} error={errors.child_name?.message}>
          <input id="c-name" autoFocus autoComplete="off" aria-invalid={!!errors.child_name} className={control} {...register("child_name", { validate: (v) => !!v.trim() || "Enter the child's name" })} />
        </Labelled>
        <Labelled id="c-campus" label={<>Campus{star}</>} error={errors.campus?.message}>
          {campuses.isPending ? <Skeleton className="h-9 rounded-3xl" /> : (
            <Select id="c-campus" aria-invalid={!!errors.campus}
              {...register("campus", { required: "Choose the campus they're applying to", onChange: () => { setValue("academic_year", ""); setValue("grade", ""); } })}>
              <option value="" disabled>Choose a campus</option>
              {campuses.data?.map((c) => <option key={c.id} value={c.id}>{c.name || "Unnamed campus"}</option>)}
            </Select>
          )}
        </Labelled>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="c-year" label="Academic year" error={errors.academic_year?.message}>
            {options.isPending ? <Skeleton className="h-9 rounded-3xl" /> : (
              <Select id="c-year" disabled={!campus} {...register("academic_year")}>
                <option value="">{campus ? (years.length ? "Choose later" : "No open year at this campus") : "Choose the campus first"}</option>
                {years.map((y) => <option key={y.year.id} value={y.year.id}>{y.year.name}</option>)}
              </Select>
            )}
          </Labelled>
          <Labelled id="c-grade" label="Applying for" error={errors.grade?.message}>
            {options.isPending ? <Skeleton className="h-9 rounded-3xl" /> : (
              <Select id="c-grade" disabled={!campus} {...register("grade")}>
                <option value="">{campus ? (grades.length ? "Choose later" : "No grades at this campus") : "Choose the campus first"}</option>
                {grades.map((g) => <option key={g.grade.id} value={g.grade.id}>{g.grade.name}</option>)}
              </Select>
            )}
          </Labelled>
        </div>
      </Group>
    </SheetForm>
  );
}

/** Remove a family (two taps): it and its applications leave every list */
export function RemoveFamily({ onRemove, busy }: { onRemove: () => void; busy?: boolean }) {
  const [sure, setSure] = useState(false);
  return sure
    ? <Button variant="destructive" disabled={busy} onClick={onRemove}><HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" /> Remove for good</Button>
    : <Button variant="ghost" className="text-destructive" onClick={() => setSure(true)}><HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" /> Remove family</Button>;
}
