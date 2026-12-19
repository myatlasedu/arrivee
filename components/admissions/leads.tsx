"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, PlusSignIcon, UserAdd01Icon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { pageFamilies, type LeadInput, type LeadRow } from "@/api/admissions.api";
import { ago, dateOnly, Kpi, of } from "@/components/admissions/ui";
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
import { admissionKeys, campusHref, useAddChild, useCampus, useCreateLead, useDeleteFamilies, useLeadSummary, useUpdateLead, useYearsAndGrades } from "@/services/admissions.service";
import { useCampusNames } from "@/services/campus.service";
import { useSetup } from "@/store/setup.store";

/*
 * Leads, after Keyed's Admissions v2 Leads: every family that has asked about admission. A lead becomes an application
 * when a child is added. Two calls: the numbers (once per campus) and the paged list (per search, filter and page).
 */

export const CHANNELS = [["walk_in", "Walk-in"], ["phone", "Phone call"], ["website", "Website"], ["portal", "Family portal"], ["referral", "Referral"], ["event", "Event"], ["social", "Social media"], ["other", "Other"]] as const;
export const channelLabel = (v: string) => CHANNELS.find(([k]) => k === v)?.[1] ?? v.replace(/_/g, " ");
const PROGRESS = [["all", "All"], ["none", "Not started"], ["app", "Applying"]] as const;
export const familyHref = (id: number, campus: string) => campusHref(`/admission/families/${id}`, campus);

export function LeadsPage() {
  const router = useRouter();
  const campus = useCampus();
  const summary = useLeadSummary().data;
  const remove = useDeleteFamilies();
  const notify = useSetup((s) => s.notify);
  const [progress, setProgress] = useState("all");
  const [channel, setChannel] = useState("all");
  const [capturing, setCapturing] = useState(false);
  const [addFor, setAddFor] = useState<LeadRow | null>(null);

  return (
    <DataTable<LeadRow>
      title="Leads"
      sub="Every family that has asked about admission. A lead becomes an application when a child is added."
      add={{ label: "Capture a lead", icon: PlusSignIcon, onClick: () => setCapturing(true) }}
      before={
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Leads" value={summary?.total} sub={summary && `${summary.today} today`} />
            <Kpi label="Application started" value={summary?.started} sub={summary && `${of(summary.started, summary.total)} of leads`} />
            <Kpi label="Not started" value={summary?.not_started} sub="No child added yet" />
            <Kpi label="Campus not chosen" value={summary?.no_campus} sub="Counted under all campuses only" />
          </div>
          <Drawer open={capturing} onClose={() => setCapturing(false)}>
            {capturing && <LeadForm onDone={(id) => { setCapturing(false); if (id) router.push(familyHref(id, campus)); }} />}
          </Drawer>
          <Drawer open={!!addFor} onClose={() => setAddFor(null)}>
            {addFor && <ChildForm familyId={addFor.id} parent={addFor.name} campusId={addFor.campus} onDone={(id) => { setAddFor(null); if (id) router.push(familyHref(addFor.id, campus)); }} />}
          </Drawer>
        </>
      }
      toolbar={
        <>
          <ToggleGroup size="sm" spacing={0} value={[progress]} onValueChange={(v) => v[0] && setProgress(v[0])} aria-label="Progress" className="rounded-pill bg-secondary p-0.5">
            {PROGRESS.map(([v, l]) => <ToggleGroupItem key={v} value={v} className="px-3 aria-pressed:bg-foreground aria-pressed:text-background">{l}</ToggleGroupItem>)}
          </ToggleGroup>
          {summary && summary.channels.length > 1 && (
            <Picker value={channel} onValueChange={(v) => setChannel(v ?? "all")}>
              <SelectTrigger size="sm" aria-label="Channel" className="min-w-36"><SelectValue>{(v: string) => (v === "all" ? "Every channel" : channelLabel(v))}</SelectValue></SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Every channel</SelectItem>
                  {summary.channels.map((c) => <SelectItem key={c} value={c}>{channelLabel(c)}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Picker>
          )}
        </>
      }
      queryKey={admissionKeys.leads}
      filters={{ campus, progress: progress === "all" ? "" : progress, channel: channel === "all" ? "" : channel }}
      fetchPage={pageFamilies}
      rowKey={(f) => String(f.id)}
      onOpen={(f) => router.push(familyHref(f.id, campus))}
      actions={[{ label: () => "Add a child", icon: UserAdd01Icon, onClick: setAddFor }]}
      onDeleteRows={async (rows) => {
        await remove.mutateAsync(rows.map((f) => f.id));
        notify(`Removed ${rows.length} ${rows.length === 1 ? "family" : "families"}`);
      }}
      noun={["lead", "leads"]}
      search="Search parent, phone or email"
      empty={{ icon: UserMultipleIcon, title: "No leads yet", body: "Leads come in from the family portal, or capture a walk-in or a call here." }}
      columns={[
        { key: "family", label: "Family", cell: (f) => <Who name={f.name || f.email} sub={[f.phone, f.email].filter(Boolean).join(" · ")} /> },
        { key: "campus", label: "Campus", hideBelow: "md", cell: (f) => f.campus_name || <span className="text-muted-foreground">Not chosen</span> },
        { key: "channel", label: "Channel", hideBelow: "lg", cell: (f) => <Chip tone="accent">{channelLabel(f.channel)}</Chip> },
        {
          key: "progress", label: "Progress", cell: (f) => f.children.length
            ? <Two top={f.children[0].step || f.children[0].status_label} sub={`${f.children.length} ${f.children.length === 1 ? "child" : "children"}`} />
            : <Chip tone="warn">Not started</Chip>,
        },
        { key: "date", label: "Lead date", hideBelow: "sm", cell: (f) => <Two top={dateOnly(f.created_at)} sub={ago(f.created_at)} /> },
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
