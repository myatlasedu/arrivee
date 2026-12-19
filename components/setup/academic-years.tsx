"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar01Icon, Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { pageYears, type YearRow } from "@/api/academic-year.api";
import { Labelled, Select } from "@/components/setup/canvas";
import { Chip, DataTable, Two, Who } from "@/components/setup/data-table";
import { Group, Hint } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { control, SwitchRow } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Select as Picker, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ApiError } from "@/lib/http";
import { useCampusNames } from "@/services/campus.service";
import { useCreateYear, useDeleteYears, useUpdateYear, yearKeys } from "@/services/academic-year.service";
import { useSetup, yearName } from "@/store/setup.store";

/*
 * Academic years per campus (keyed-backend arrivee_academic_year). The page asks for one page of years and the
 * campus names (for the campus filter, and the drawer's campus picker, from the same cache). Saving reloads the list.
 */

const STATUS = [["all", "All"], ["open", "Open for admission"], ["closed", "Admission closed"], ["inactive", "Inactive"]] as const;
const day = (d: string) => (d ? new Date(`${d}T00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

export function AcademicYearsPage() {
  // null: closed, "new": adding, a row: editing it
  const [open, setOpen] = useState<YearRow | "new" | null>(null);
  const [status, setStatus] = useState("all");
  const [campus, setCampus] = useState("all");
  const campuses = useCampusNames();
  const remove = useDeleteYears();
  const notify = useSetup((s) => s.notify);

  return (
    <DataTable<YearRow>
      title="Academic years"
      sub="Each campus runs its own academic years. Families choose a year that's active and open for admission when they apply."
      add={{ label: "Add academic year", icon: PlusSignIcon, onClick: () => setOpen("new") }}
      toolbar={
        <>
          {/* Keyed's segmented filter: a grey track, the chosen one filled */}
          <ToggleGroup size="sm" spacing={0} value={[status]} onValueChange={(v) => v[0] && setStatus(v[0])} aria-label="Status" className="rounded-pill bg-secondary p-0.5">
            {STATUS.map(([value, label]) => (
              <ToggleGroupItem key={value} value={value} className="px-3 aria-pressed:bg-foreground aria-pressed:text-background">{label}</ToggleGroupItem>
            ))}
          </ToggleGroup>
          {campuses.isPending ? <Skeleton className="h-8 w-40 rounded-3xl" /> : campuses.data && campuses.data.length > 1 && (
            <Picker value={campus} onValueChange={(v) => setCampus(v ?? "all")}>
              <SelectTrigger size="sm" aria-label="Campus" className="min-w-40">
                <SelectValue>{(v: string) => campuses.data.find((c) => c.id === v)?.name ?? "Every campus"}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="all">Every campus</SelectItem>
                  {campuses.data.map((c) => <SelectItem key={c.id} value={c.id}>{c.name || "Unnamed campus"}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Picker>
          )}
        </>
      }
      before={<Drawer open={open !== null} onClose={() => setOpen(null)}>{open !== null && <YearForm key={open === "new" ? "new" : open.id} year={open === "new" ? undefined : open} onDone={() => setOpen(null)} />}</Drawer>}
      queryKey={yearKeys.all}
      // "all" isn't a filter: it isn't sent
      filters={{ status: status === "all" ? "" : status, campus: campus === "all" ? "" : campus }}
      fetchPage={pageYears}
      rowKey={(y) => y.id}
      onOpen={setOpen}
      isOpen={(y) => open !== null && open !== "new" && open.id === y.id}
      onDeleteRows={async (rows) => {
        await remove.mutateAsync(rows.map((y) => y.id));
        notify(`Deleted ${rows.length} ${rows.length === 1 ? "year" : "years"}`);
      }}
      noun={["year", "years"]}
      search="Search year or campus"
      empty={{ icon: Calendar01Icon, title: "No academic years yet", body: "Add the year families are applying for, for each campus." }}
      columns={[
        { key: "year", label: "Academic year", cell: (y) => <Who icon={Calendar01Icon} name={y.name} sub={y.campusName} /> },
        { key: "dates", label: "Runs", hideBelow: "md", cell: (y) => <Two top={day(y.from)} sub={`to ${day(y.to)}`} /> },
        { key: "on", label: "Status", cell: (y) => <Chip tone={y.active ? "success" : "neutral"}>{y.active ? "Active" : "Inactive"}</Chip> },
        { key: "admission", label: "Admission", cell: (y) => <Chip tone={y.admissionClosed ? "warn" : "success"}>{y.admissionClosed ? "Closed" : "Open"}</Chip> },
        { key: "fee", label: "Application fee", hideBelow: "lg", cell: (y) => <span className="text-small text-muted-foreground">{y.feeAccepted ? "Accepted" : "Not accepted"}</span> },
      ]}
    />
  );
}

type YearInput = { campusId: string; name: string; from: string; to: string; active: boolean; admissionClosed: boolean; feeAccepted: boolean };

/** Server field names, for putting its 400 messages under the right input */
const FIELD_BY_SERVER: Record<string, keyof YearInput> = { campus: "campusId", name: "name", from_date: "from", to_date: "to" };

/** The add and edit drawer, for one year */
function YearForm({ year, onDone }: { year?: YearRow; onDone: () => void }) {
  const campuses = useCampusNames();
  const create = useCreateYear();
  const update = useUpdateYear();
  const remove = useDeleteYears();
  const notify = useSetup((s) => s.notify);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // The name follows the dates until it's typed in (a saved year keeps its own)
  const [named, setNamed] = useState(!!year);
  const { register, handleSubmit, setValue, setError, getValues, control: form, formState: { errors, isDirty } } = useForm<YearInput>({
    defaultValues: {
      campusId: year?.campusId ?? "", name: year?.name ?? "", from: year?.from ?? "", to: year?.to ?? "",
      active: year?.active ?? true, admissionClosed: year?.admissionClosed ?? false, feeAccepted: year?.feeAccepted ?? true,
    },
  });
  const [from, active, admissionClosed, feeAccepted] = useWatch({ control: form, name: ["from", "active", "admissionClosed", "feeAccepted"] });
  const saving = create.isPending || update.isPending || remove.isPending;
  const serverError = (create.error ?? update.error ?? remove.error) as ApiError | null;
  const star = <span className="text-error"> *</span>;
  const followDates = () => { if (!named) setValue("name", yearName(getValues("from"), getValues("to"))); };

  const onSubmit = handleSubmit(async ({ campusId, ...v }) => {
    const body = { ...v, name: v.name.trim() };
    try {
      if (year) await update.mutateAsync({ id: year.id, campusId, year: body });
      else await create.mutateAsync({ campusId, year: body });
      notify(year ? `Saved ${body.name}` : `Added ${body.name}`);
      onDone();
    } catch (e) {
      Object.entries((e as ApiError).fields ?? {}).forEach(([k, message]) => FIELD_BY_SERVER[k] && setError(FIELD_BY_SERVER[k], { message }));
    }
  });

  const removeNow = async () => {
    if (!year) return;
    await remove.mutateAsync([year.id]);
    notify(`Deleted ${year.name}`);
    onDone();
  };

  return (
    <SheetForm
      title={year ? year.name : "Add an academic year"} description={year ? year.campusName : "Fields marked * are needed."}
      submitLabel={year ? "Save changes" : "Add academic year"} onSubmit={() => void onSubmit()} saving={saving} error={serverError?.message}
      canSave={!year || isDirty} why="Change something to save"
      danger={year && (confirmRemove
        ? <Button type="button" variant="destructive" disabled={saving} onClick={() => void removeNow().catch(() => {})}><HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" /> Delete for good</Button>
        : <Button type="button" variant="ghost" className="text-destructive" disabled={saving} onClick={() => setConfirmRemove(true)}><HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" /> Delete</Button>)}>
      <Group title="Year">
        <Labelled id="y-campus" label={<>Campus{star}</>} error={errors.campusId?.message ?? (campuses.isError ? `Couldn't load your campuses: ${campuses.error.message}` : undefined)}>
          {campuses.isPending ? <Skeleton className="h-9 rounded-3xl" /> : (
            <Select id="y-campus" aria-invalid={!!errors.campusId} {...register("campusId", { required: "Choose the campus this year belongs to" })}>
              <option value="" disabled>Choose a campus</option>
              {campuses.data?.map((c) => <option key={c.id} value={c.id}>{c.name || "Unnamed campus"}</option>)}
            </Select>
          )}
        </Labelled>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="y-from" label={<>First day{star}</>} error={errors.from?.message}>
            <input id="y-from" type="date" aria-invalid={!!errors.from} className={control} {...register("from", { required: "Choose the first day", onChange: followDates })} />
          </Labelled>
          <Labelled id="y-to" label={<>Last day{star}</>} error={errors.to?.message}>
            <input id="y-to" type="date" min={from || undefined} aria-invalid={!!errors.to} className={control}
              {...register("to", { required: "Choose the last day", validate: (to) => !from || to > from || "The last day must be after the first day", onChange: followDates })} />
          </Labelled>
        </div>
        <Labelled id="y-name" label={<>Academic year{star}</>} error={errors.name?.message}>
          <input id="y-name" placeholder="2026–27" autoComplete="off" aria-invalid={!!errors.name} className={control}
            {...register("name", { validate: (v) => !!v.trim() || "Enter a name, like 2026–27", onChange: (e) => setNamed(!!e.target.value) })} />
        </Labelled>
      </Group>

      <Group title="Status">
        <Controller control={form} name="active" render={({ field }) => (
          <SwitchRow title="Active" sub="Inactive years are kept for records but hidden from staff and families" checked={field.value} onChange={field.onChange} />
        )} />
        <Controller control={form} name="admissionClosed" render={({ field }) => (
          <SwitchRow title="Admission closed" sub="Families can no longer apply for this year" checked={field.value} onChange={field.onChange} />
        )} />
        <Controller control={form} name="feeAccepted" render={({ field }) => (
          <SwitchRow title="Accept application fees" sub="Families can pay the application fee for this year. The admission fee isn't affected" checked={field.value} onChange={field.onChange} />
        )} />
        {active && !admissionClosed && !feeAccepted && <Hint>Families can apply but can&apos;t pay the application fee yet, so their applications wait at that step.</Hint>}
      </Group>
    </SheetForm>
  );
}
