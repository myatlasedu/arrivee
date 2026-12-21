"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Calendar03Icon, Cancel01Icon, Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { Button } from "@/components/ui/button";
import { useDraft, useSaving } from "@/hooks/use-draft";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group, Hint } from "@/components/setup/inspector";
import { Chip, DataTable, Two, Who } from "@/components/setup/data-table";
import { btn, control } from "@/components/setup/ui";
import { cn } from "@/lib/utils";
import { createSlots, deleteSlot, pageSlots, updateSlot, type SlotBatch } from "@/services/visit-slot.service";
import { fullName, nameParts, STAGES, useSetup, type Campus, type Member, type VisitSlot } from "@/store/setup.store";

// Visit slots per campus (arrivee_visit_slot). Families book them; each booking shows up for the campus's
// gate guards and reception on the day (arrivee_visit).

const star = <span className="text-error"> *</span>;
const today = () => new Date().toLocaleDateString("en-CA");
export const dayLabel = (date: string) => new Date(`${date}T00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
export const timeLabel = (time: string) => new Date(`2000-01-01T${time}`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const endOf = (slot: Pick<VisitSlot, "start" | "minutes">) => {
  const [h, m] = slot.start.split(":").map(Number);
  const end = h! * 60 + m! + slot.minutes;
  return `${String(Math.floor(end / 60) % 24).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
};
const counsellorsAt = (team: Member[], campusId: string) => team.filter((m) => m.role === "counsellor" && m.campusId === campusId);

/** Counsellors to host, as checkboxes; none ticked = any counsellor at the campus */
export function Hosts({ people, value, onChange }: { people: Member[]; value: string[]; onChange: (ids: string[]) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-small text-fg">Hosted by</legend>
      {people.length ? people.map((person) => {
        const on = value.includes(person.id);
        return (
          <label key={person.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-container px-2 hover:bg-hover">
            <input type="checkbox" checked={on} className="size-4 accent-accent" onChange={() => onChange(on ? value.filter((id) => id !== person.id) : [...value, person.id])} />
            <span className="text-small text-fg">{fullName(nameParts(person))}{person.staffType && <span className="text-fg-muted"> · {person.staffType}</span>}</span>
          </label>
        );
      }) : <p className="text-small text-fg-muted">No counsellors at this campus yet. Add them under Counsellors.</p>}
      <p className="text-caption text-fg-muted">Leave all unticked and any counsellor at the campus can meet the family.</p>
    </fieldset>
  );
}

/** Chosen dates or times as removable chips, with an input that adds one */
function Picks({ id, label, type, value, min, onChange, hint }: {
  id: string; label: string; type: "date" | "time"; value: string[]; min?: string; onChange: (v: string[]) => void; hint: string;
}) {
  const [draft, setDraft] = useState("");
  const add = (v: string) => { if (v && !value.includes(v)) onChange([...value, v].sort()); setDraft(""); };
  return (
    <div className="flex flex-col">
      <label htmlFor={id} className="mb-1 text-small text-fg">{label}{star}</label>
      <div className="flex gap-2">
        <input id={id} type={type} min={min} value={draft} className={control} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(draft); } }} />
        <button type="button" className={btn} disabled={!draft} onClick={() => add(draft)}><HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden />Add</button>
      </div>
      {value.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1" aria-label={`${label} chosen`}>
          {value.map((v) => (
            <li key={v}>
              <button type="button" aria-label={`Remove ${type === "date" ? dayLabel(v) : timeLabel(v)}`} onClick={() => onChange(value.filter((x) => x !== v))}
                className={cn(btn, "h-9 gap-1 px-3 font-normal")}>
                {type === "date" ? dayLabel(v) : timeLabel(v)}<HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-caption text-fg-muted">{hint}</p>
    </div>
  );
}

function AddSlots({ onDone }: { onDone: () => void }) {
  const { campuses, team, sync, notify } = useSetup();
  const first = campuses[0];
  const blank = (campus?: Campus): SlotBatch => ({
    campusId: campus?.id ?? "", gateId: campus?.gates[0]?.id ?? "", dates: [], times: [], minutes: 45, capacity: 4, stage: "", hostIds: [],
  });
  const [batch, setBatch] = useState<SlotBatch>(() => blank(first));
  const { saving, error, run } = useSaving();
  const campus = campuses.find((c) => c.id === batch.campusId);
  const set = (patch: Partial<SlotBatch>) => setBatch((b) => ({ ...b, ...patch }));
  const count = batch.dates.length * batch.times.length;
  const missing = !batch.dates.length ? "Add at least one date" : !batch.times.length ? "Add at least one time" : !batch.gateId ? "Choose a gate" : undefined;

  const submit = () => {
    if (missing) return;
    void run(async () => {
      const { created, skipped } = await createSlots(batch);
      sync((d) => {
        const c = d.campuses.find((x) => x.id === batch.campusId)!;
        c.slots = [...(c.slots ?? []), ...created].sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
      });
      notify(`Added ${created.length} ${created.length === 1 ? "slot" : "slots"}${skipped ? `. ${skipped} already existed at that gate, so ${skipped === 1 ? "it was" : "they were"} skipped` : ""}`);
      onDone();
    });
  };

  return (
    <SheetForm title="Add visit slots" description="Every date gets a slot at every time." onSubmit={submit} saving={saving} error={error}
      submitLabel={count ? `Add ${count} ${count === 1 ? "slot" : "slots"}` : "Add slots"} canSave={!missing} why={missing}>
      <Group>
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="vs-campus" label={<>Campus{star}</>}>
            <Select id="vs-campus" value={batch.campusId}
              onChange={(e) => { const c = campuses.find((x) => x.id === e.target.value); set({ campusId: e.target.value, gateId: c?.gates[0]?.id ?? "", hostIds: [] }); }}>
              {campuses.map((c) => <option key={c.id} value={c.id}>{c.name || "Unnamed campus"}</option>)}
            </Select>
          </Labelled>
          <Labelled id="vs-gate" label={<>Gate{star}</>}>
            <Select id="vs-gate" value={batch.gateId} onChange={(e) => set({ gateId: e.target.value })}>
              {campus?.gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </Select>
          </Labelled>
          <Picks id="vs-dates" label="Dates" type="date" min={today()} value={batch.dates} onChange={(dates) => set({ dates })} hint="Pick a date and press Add, as many as you like." />
          <Picks id="vs-times" label="Start times" type="time" value={batch.times} onChange={(times) => set({ times })} hint="The same times are used on every date." />
          <Labelled id="vs-minutes" label="Minutes per visit">
            <input id="vs-minutes" type="number" min={5} max={480} value={batch.minutes} className={control} onChange={(e) => set({ minutes: Math.max(5, Number(e.target.value) || 45) })} />
          </Labelled>
          <Labelled id="vs-capacity" label="Families per slot">
            <input id="vs-capacity" type="number" min={1} max={500} value={batch.capacity} className={control} onChange={(e) => set({ capacity: Math.max(1, Number(e.target.value) || 1) })} />
          </Labelled>
          <Labelled id="vs-stage" label="Open to">
            <Select id="vs-stage" value={batch.stage} onChange={(e) => set({ stage: e.target.value as SlotBatch["stage"] })}>
              <option value="">Every stage</option>
              {STAGES.map((s) => <option key={s} value={s}>{s} only</option>)}
            </Select>
          </Labelled>
        </div>
        <Hosts people={counsellorsAt(team, batch.campusId)} value={batch.hostIds} onChange={(hostIds) => set({ hostIds })} />
      </Group>
    </SheetForm>
  );
}

export function VisitSlots() {
  const { campuses, team, sel, select, sync, notify } = useSetup();
  const [adding, setAdding] = useState(false);
  const hostNames = (ids: string[]) => ids.map((id) => team.find((m) => m.id === id)).filter(Boolean).map((m) => nameParts(m!).first).join(", ");
  const none = campuses.length > 0 && campuses.every((c) => c.slots && !c.slots.length);
  type Row = { campusId: string; slot: VisitSlot };
  const campusOf = (id: string) => campuses.find((c) => c.id === id);

  return (
    <DataTable<Row>
      title="Visit slots"
      sub="Times families can book to visit a campus. Each booking appears for that campus's gate guards and reception on the day, with the family's pass code."
      add={{ label: "Add slots", icon: PlusSignIcon, onClick: () => setAdding(true), disabled: campuses.length ? undefined : "Add a campus first, under Campuses and gates." }}
      before={
        <>
          {none && <p role="status" className="rounded-container bg-warn-soft px-4 py-3 text-small text-warn">No upcoming slots, so families can&apos;t book a visit yet.</p>}
          <Drawer open={adding} onClose={() => setAdding(false)}>{adding && <AddSlots onDone={() => setAdding(false)} />}</Drawer>
        </>
      }
      queryKey={["visit-slots"]}
      version={JSON.stringify(campuses.map((c) => c.slots))}
      fetchPage={pageSlots}
      rowKey={(r) => r.slot.id}
      onOpen={(r) => select({ kind: "slot", campusId: r.campusId, id: r.slot.id })}
      isOpen={(r) => sel.kind === "slot" && sel.id === r.slot.id}
      onDeleteRows={async (rows) => {
        // One at a time: a slot families have booked stops it, and the server says why
        for (const r of rows) {
          await deleteSlot(r.slot.id);
          sync((d) => { const c = d.campuses.find((x) => x.id === r.campusId); if (c) c.slots = c.slots?.filter((x) => x.id !== r.slot.id); });
        }
        notify(`Removed ${rows.length} ${rows.length === 1 ? "slot" : "slots"}`);
      }}
      noun={["slot", "slots"]}
      search="Search by campus or gate"
      empty={{ icon: Calendar03Icon, title: "No upcoming slots", body: "Add the days and times families can come and see a campus." }}
      columns={[
        { key: "when", label: "When", cell: (r) => <Who icon={Calendar03Icon} name={dayLabel(r.slot.date)} sub={`${timeLabel(r.slot.start)} to ${timeLabel(endOf(r.slot))}`} /> },
        { key: "where", label: "Where", hideBelow: "sm", cell: (r) => <Two top={campusOf(r.campusId)?.name || "Unnamed campus"} sub={campusOf(r.campusId)?.gates.find((g) => g.id === r.slot.gateId)?.name} /> },
        { key: "hosts", label: "Hosted by", hideBelow: "lg", cell: (r) => <span className="text-fg">{r.slot.hostIds.length ? hostNames(r.slot.hostIds) : <span className="text-fg-muted">Any counsellor</span>}</span> },
        { key: "stage", label: "For", hideBelow: "md", cell: (r) => (r.slot.stage ? <Chip tone="accent">{r.slot.stage}</Chip> : <span className="text-fg-muted">Every stage</span>) },
        {
          key: "booked", label: "Places", cell: (r) => {
            const full = r.slot.booked >= r.slot.capacity;
            return <Chip tone={full ? "warn" : r.slot.booked ? "success" : "neutral"}>{full ? "Full" : `${r.slot.booked} of ${r.slot.capacity} booked`}</Chip>;
          },
        },
      ]}
    />
  );
}

/** One slot's settings; saved a moment after a change */
export function SlotPanel({ c, slot: saved }: { c: Campus; slot: VisitSlot }) {
  const { team, sync, select, notify } = useSetup();
  const { draft: slot, patch, dirty } = useDraft(saved);
  const { saving, error, run } = useSaving();
  const capacityError = slot.capacity < Math.max(1, slot.booked) ? `${slot.booked} ${slot.booked === 1 ? "family is" : "families are"} booked, so it can't be lower than that` : undefined;
  const close = () => select({ kind: "slots" });

  const save = () => run(async () => {
    await updateSlot(c.id, slot);
    sync((d) => { Object.assign(d.campuses.find((x) => x.id === c.id)!.slots!.find((x) => x.id === slot.id)!, slot); });
    notify("Slot saved");
    close();
  });
  const remove = () => run(async () => {
    await deleteSlot(slot.id);
    sync((d) => { const x = d.campuses.find((k) => k.id === c.id)!; x.slots = x.slots!.filter((k) => k.id !== slot.id); });
    notify("Slot removed");
    close();
  });

  return (
    <SheetForm title={`${dayLabel(saved.date)}, ${timeLabel(saved.start)}`} description={c.name || "Campus"} onSubmit={() => void save()} saving={saving} error={error}
      canSave={dirty && !capacityError && !!slot.date && !!slot.start} why={dirty ? "Fix the highlighted fields" : "Change something to save"}
      danger={
        <Button type="button" variant="destructive" size="lg" className="h-11" disabled={saving || !!saved.booked} title={saved.booked ? "Families are booked on this slot" : undefined} onClick={() => void remove()}>
          <HugeiconsIcon icon={Delete02Icon} /> Remove
        </Button>
      }>
      <Group title="When">
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="sl-date" label="Date">
            <input id="sl-date" type="date" value={slot.date} className={control} onChange={(e) => e.target.value && patch({ date: e.target.value })} />
          </Labelled>
          <Labelled id="sl-time" label="Start time">
            <input id="sl-time" type="time" value={slot.start} className={control} onChange={(e) => e.target.value && patch({ start: e.target.value })} />
          </Labelled>
        </div>
        <Labelled id="sl-minutes" label="Minutes per visit">
          <input id="sl-minutes" type="number" min={5} max={480} value={slot.minutes} className={control} onChange={(e) => patch({ minutes: Math.max(5, Number(e.target.value) || 45) })} />
        </Labelled>
        <Hint>Families already booked keep their place.</Hint>
      </Group>
      <Group title="Where and who">
        <Labelled id="sl-gate" label="Gate">
          <Select id="sl-gate" value={slot.gateId} onChange={(e) => patch({ gateId: e.target.value })}>
            {c.gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </Select>
        </Labelled>
        <Labelled id="sl-capacity" label="Families per slot" error={capacityError}>
          <input id="sl-capacity" type="number" min={Math.max(1, slot.booked)} value={slot.capacity} aria-invalid={!!capacityError || undefined} className={control}
            onChange={(e) => patch({ capacity: Number(e.target.value) || 0 })} />
        </Labelled>
        <Labelled id="sl-stage" label="Open to">
          <Select id="sl-stage" value={slot.stage} onChange={(e) => patch({ stage: e.target.value as VisitSlot["stage"] })}>
            <option value="">Every stage</option>
            {STAGES.map((s) => <option key={s} value={s}>{s} only</option>)}
          </Select>
        </Labelled>
        <Hosts people={counsellorsAt(team, c.id)} value={slot.hostIds} onChange={(hostIds) => patch({ hostIds })} />
        {saved.booked > 0 && <Hint>{saved.booked} {saved.booked === 1 ? "family is" : "families are"} booked on this slot, so it can&apos;t be removed.</Hint>}
      </Group>
    </SheetForm>
  );
}
