"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Kpi, LoadError, PageTitle, pct } from "@/components/admissions/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { control } from "@/components/setup/ui";
import { dayLabel, Hosts, timeLabel } from "@/components/setup/visit-slots";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useCampus, useLeadOptions } from "@/services/admissions.service";
import { useCampusNames, useCampusOptions } from "@/services/campus.service";
import { useRemoveSlot, useSaveSlot, useSlots } from "@/services/visit-slot.service";
import { STAGES, useSetup, type VisitSlot } from "@/store/setup.store";

/*
 * Calendar and slots, after Keyed's Admissions v2: the visit slots families can book and how full each one is, a column
 * a day. For counsellors, who keep their own campus's slots; the admin's list stays under Your school, Visit slots.
 * Gates and hosts load when the form opens.
 */

type Row = { campusId: string; slot: VisitSlot };
const today = () => new Date().toLocaleDateString("en-CA");
const RULES = [
  "Places is the number of families a slot can take. A family coming together takes one.",
  "A slot with families booked can't go below that number, or be removed.",
  "Families can book the slots open to their campus and stage.",
];

export function SlotsPage() {
  const campus = useCampus();
  const { data: campuses } = useCampusNames();
  const { data, error, refetch } = useSlots(campus);
  const [open, setOpen] = useState<Row | "new" | null>(null);
  if (error && !data) return <LoadError what="The slots" message={error.message} retry={() => void refetch()} />;

  const rows = [...(data ?? [])].sort((a, b) => `${a.slot.date}${a.slot.start}`.localeCompare(`${b.slot.date}${b.slot.start}`));
  const days = [...new Set(rows.map((r) => r.slot.date))];
  const places = rows.reduce((n, r) => n + r.slot.capacity, 0);
  const booked = rows.reduce((n, r) => n + r.slot.booked, 0);
  const campusName = (id: string) => campuses?.find((c) => c.id === id)?.name ?? "";
  const many = (campuses?.length ?? 0) > 1;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Calendar and slots" sub="The visit slots offered to families and how full each one is. The number of slots opened decides what families can book." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Slots open" value={data && rows.length} sub="From today" />
        <Kpi label="Places offered" value={data && places} sub="Across those slots" />
        <Kpi label="Places booked" value={data && booked} sub={`${pct(booked, places)} used`} />
        <Kpi label="Full slots" value={data && rows.filter((r) => r.slot.booked >= r.slot.capacity).length} sub="No place left" />
      </div>

      <Card className="gap-4 p-5">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-h3 font-semibold">Days with slots</h2>
            <p className="mt-1 text-small text-muted-foreground">Each box is one slot: its time and places booked. Select a slot to change or remove it.</p>
          </div>
          <Button onClick={() => setOpen("new")}><HugeiconsIcon icon={PlusSignIcon} data-icon="inline-start" /> Add a slot</Button>
        </div>
        {!data ? (
          <div role="status" aria-label="Loading slots" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>
        ) : !days.length ? (
          <Empty><EmptyHeader><EmptyTitle>No slot is open</EmptyTitle><EmptyDescription>Add a slot so families can book a campus visit.</EmptyDescription></EmptyHeader></Empty>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {days.map((d) => (
              <section key={d} aria-label={dayLabel(d)} className="flex min-w-0 flex-col gap-2 rounded-2xl bg-secondary p-3">
                <h3 className="text-small font-bold">{dayLabel(d)}</h3>
                {rows.filter((r) => r.slot.date === d).map((r) => {
                  const { slot } = r, full = slot.booked >= slot.capacity;
                  return (
                    <button key={slot.id} type="button" onClick={() => setOpen(r)} title={`${slot.minutes} minutes${slot.stage ? `, ${slot.stage} only` : ""}`}
                      className="flex w-full flex-col gap-1 rounded-container border border-border bg-card p-3 text-left text-caption text-muted-foreground transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                      <b className="text-small font-bold text-foreground">{timeLabel(slot.start)}{many && ` · ${campusName(r.campusId)}`}</b>
                      <span className={cn(full && "font-semibold text-warn")}>{full ? `Full, ${slot.booked} booked` : `${slot.booked} of ${slot.capacity} booked`}</span>
                      <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-pill bg-secondary"><i className="block h-full rounded-pill bg-accent" style={{ width: pct(slot.booked, slot.capacity) }} /></span>
                    </button>
                  );
                })}
              </section>
            ))}
          </div>
        )}
      </Card>

      <Drawer open={open !== null} onClose={() => setOpen(null)}>
        {open !== null && <SlotForm key={open === "new" ? "new" : open.slot.id} row={open === "new" ? undefined : open} campusId={campus} onDone={() => setOpen(null)} />}
      </Drawer>
    </div>
  );
}

/** Add a slot, or change one: the same drawer */
function SlotForm({ row, campusId, onDone }: { row?: Row; campusId: string; onDone: () => void }) {
  const campuses = useCampusOptions();
  const people = useLeadOptions().data?.counsellors;
  const save = useSaveSlot();
  const remove = useRemoveSlot();
  const notify = useSetup((s) => s.notify);
  const [at, setAt] = useState(row?.campusId ?? campusId);
  const [slot, setSlot] = useState<VisitSlot>(row?.slot ?? { id: "", gateId: "", date: "", start: "", minutes: 45, capacity: 4, stage: "", hostIds: [], booked: 0 });
  const [sure, setSure] = useState(false);
  const set = (patch: Partial<VisitSlot>) => setSlot((s) => ({ ...s, ...patch }));
  const campus = campuses.data?.find((c) => c.id === at) ?? (campuses.data?.length === 1 ? campuses.data[0] : undefined);
  const gateId = slot.gateId || campus?.gates[0]?.id || "";
  const least = Math.max(1, slot.booked);
  const why = !campus ? "Choose a campus" : !slot.date ? "Choose a date" : !slot.start ? "Choose a time" : !gateId ? "Choose a gate" : slot.capacity < least ? `At least ${least} ${least === 1 ? "place" : "places"}` : slot.minutes < 5 ? "At least 5 minutes" : undefined;
  const error = save.error ?? remove.error ?? campuses.error;

  const submit = () => save.mutate({ campusId: campus!.id, slot: { ...slot, gateId } }, { onSuccess: () => { notify(row ? "Slot saved" : "Slot added"); onDone(); } });
  const drop = () => remove.mutate(slot.id, { onSuccess: () => { notify("Slot removed"); onDone(); } });

  return (
    <SheetForm title={row ? "Edit the slot" : "Add a slot"}
      description={row ? `${dayLabel(row.slot.date)}, ${timeLabel(row.slot.start)} · ${row.slot.booked} of ${row.slot.capacity} booked` : "A time families can book for their campus visit."}
      submitLabel="Save the slot" onSubmit={submit} saving={save.isPending} canSave={!why} why={why} error={error?.message}
      danger={row && !row.slot.booked && (
        <Button type="button" variant={sure ? "destructive" : "ghost"} className={cn(!sure && "text-destructive")} disabled={remove.isPending} onClick={() => (sure ? drop() : setSure(true))}>
          <HugeiconsIcon icon={Delete02Icon} data-icon="inline-start" /> {sure ? "Yes, remove it" : "Remove"}
        </Button>
      )}>
      <Group title="When">
        <div className="grid grid-cols-2 gap-4">
          <Labelled id="slot-date" label="Date"><input id="slot-date" type="date" min={row ? undefined : today()} value={slot.date} onChange={(e) => set({ date: e.target.value })} className={control} /></Labelled>
          <Labelled id="slot-time" label="Time"><input id="slot-time" type="time" value={slot.start} onChange={(e) => set({ start: e.target.value })} className={control} /></Labelled>
          <Labelled id="slot-minutes" label="Minutes"><input id="slot-minutes" type="number" min={5} max={480} value={slot.minutes || ""} onChange={(e) => set({ minutes: Number(e.target.value) })} className={control} /></Labelled>
          <Labelled id="slot-places" label="Places"><input id="slot-places" type="number" min={least} max={500} value={slot.capacity || ""} onChange={(e) => set({ capacity: Number(e.target.value) })} className={control} /></Labelled>
        </div>
      </Group>
      <Group title="Where and who">
        {campuses.isPending ? <Skeleton className="h-24 rounded-2xl" /> : (
          <>
            {(campuses.data?.length ?? 0) > 1 && (
              <Labelled id="slot-campus" label="Campus">
                <Select id="slot-campus" value={campus?.id ?? ""} onChange={(e) => { setAt(e.target.value); set({ gateId: "", hostIds: [] }); }}>
                  <option value="" disabled>Choose a campus</option>
                  {campuses.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Labelled>
            )}
            <Labelled id="slot-gate" label="Gate">
              <Select id="slot-gate" value={gateId} disabled={!campus} onChange={(e) => set({ gateId: e.target.value })}>{campus?.gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>
            </Labelled>
            <Labelled id="slot-stage" label="Open to">
              <Select id="slot-stage" value={slot.stage} onChange={(e) => set({ stage: e.target.value as VisitSlot["stage"] })}>
                <option value="">Every stage</option>
                {STAGES.map((s) => <option key={s} value={s}>{s} only</option>)}
              </Select>
            </Labelled>
            {people ? (
              <Hosts value={slot.hostIds} onChange={(hostIds) => set({ hostIds })}
                people={people.filter((p) => String(p.campus) === campus?.id).map((p) => ({ id: String(p.id), name: p.name, mobile: "", role: "counsellor", campusId: String(p.campus), state: "Active" }))} />
            ) : <Skeleton className="h-20 rounded-2xl" />}
          </>
        )}
      </Group>
      <Group title="Rules"><ul className="flex list-disc flex-col gap-1 pl-5 text-small text-muted-foreground">{RULES.map((r) => <li key={r}>{r}</li>)}</ul></Group>
    </SheetForm>
  );
}
