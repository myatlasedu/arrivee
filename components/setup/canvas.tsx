"use client";

import { createContext, useContext, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon, ArrowDown01Icon, Building03Icon, Copy01Icon, Delete02Icon, DragDropVerticalIcon, GitBranchIcon, Link01Icon, PlusSignIcon, RepeatIcon, Settings02Icon } from "@hugeicons/core-free-icons";
import { dragSource, useDropList, type Drag } from "@/components/setup/dnd";
import { Emails } from "@/components/setup/emails";
import { Grades } from "@/components/setup/grades";
import { Branding } from "@/components/setup/branding";
import { Fees, useFeePlans } from "@/components/setup/fees";
import { VisitSlots } from "@/components/setup/visit-slots";
import { Payments } from "@/components/setup/payments";
import { createCampus, pageCampuses } from "@/api/campus.api";
import { Chip, DataTable, Who } from "@/components/setup/data-table";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { Group } from "@/components/setup/inspector";
import { useSaving } from "@/hooks/use-draft";
import { feeLine, FIELD_TYPES, inr, newField, ownerName, PICKABLE, whenText } from "@/components/setup/field-types";
import { DropLine } from "@/components/setup/rail";
import { btn, control, iconBtn, inline, Tag } from "@/components/setup/ui";
import { Field as FormField, FieldError, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import {
  campusGaps,
  findField,
  LINKS,
  linkedField,
  linkedIn,
  linkGaps,
  openSlots,
  ordered,
  relocate,
  uid,
  uniqueKey,
  useSetup,
  type Campus,
  type Field,
  type FieldType,
  type Section,
  type Step,
} from "@/store/setup.store";

const card = "rounded-container border border-line bg-surface";

/** Opens the settings drawer, for the step, section and field settings buttons. The journey builder provides it. */
export const OpenSettings = createContext<() => void>(() => {});

/* ---------- field actions shared with the settings panel and keyboard ---------- */

export function addField(stepId: string, sectionId: string | undefined, type: FieldType, at?: number) {
  const { edit, select, steps } = useSetup.getState();
  const st = steps.find((s) => s.id === stepId);
  if (!st) return;
  const f = newField(type, st);
  let target = sectionId;
  edit((d) => {
    const s = d.steps.find((x) => x.id === stepId)!;
    let section = s.sections.find((x) => x.id === sectionId) ?? s.sections.at(-1);
    if (!section) {
      section = { id: uid(), title: "New section", repeat: null, fields: [] };
      s.sections.push(section);
    }
    target = section.id;
    section.fields.splice(at ?? section.fields.length, 0, f);
  });
  if (target) select({ kind: "field", stepId, id: f.id });
}

/** Why a linked field can't be deleted or copied; undefined for any other field */
export const linkedReason = (f: Field) =>
  f.source && `${f.label || LINKS[f.source].label} is linked to ${LINKS[f.source].from} in Your school, so it stays in the journey once.`;

export function duplicateField(stepId: string, id: string) {
  const { edit, select, notify } = useSetup.getState();
  const linked = findField(useSetup.getState(), stepId, id)?.field;
  if (linked?.source) return notify(linkedReason(linked)!);
  const copy = uid();
  edit((d) => {
    const r = findField(d, stepId, id);
    if (!r) return;
    const c: Field = { ...structuredClone(r.field), id: copy, label: `${r.field.label} (copy)` };
    c.key = uniqueKey(r.step, `${r.field.key}_copy`);
    r.section.fields.splice(r.section.fields.indexOf(r.field) + 1, 0, c);
  });
  select({ kind: "field", stepId, id: copy });
}

export function deleteField(stepId: string, id: string) {
  const { edit, select, notify } = useSetup.getState();
  const r = findField(useSetup.getState(), stepId, id);
  if (!r) return;
  if (r.field.source) return notify(linkedReason(r.field)!);
  edit((d) => {
    const x = findField(d, stepId, id)!;
    x.section.fields.splice(x.section.fields.indexOf(x.field), 1);
  });
  select({ kind: "section", stepId, id: r.section.id });
  notify(`Deleted “${r.field.label}”`, true);
}

/* ---------- a quiet picture of the control a family will see ---------- */

function Mock({ f }: { f: Field }) {
  const box = "flex h-9 items-center justify-between gap-2 overflow-hidden rounded-thumb border border-line bg-sunken px-3 text-caption whitespace-nowrap text-fg-muted";
  const chip = (x: string, i: number, filled = false) => (
    <span key={i} className={cn("inline-flex h-6 items-center rounded-pill border px-2 text-caption whitespace-nowrap",
      filled ? "border-fg bg-fg text-canvas" : "border-line text-fg-muted")}>{x}</span>
  );
  const o = f.options;
  const Icon = FIELD_TYPES[f.type].icon;
  if (f.source) return <LinkedMock f={f} box={box} />;
  switch (f.type) {
    case "textarea":
      return <div className={cn(box, "h-14 items-start pt-2")}>{f.placeholder || "Long answer"}</div>;
    case "select":
      return <div className={box}><span className="truncate">{f.placeholder || "Choose…"}</span><HugeiconsIcon icon={Icon} className="size-4" aria-hidden /></div>;
    case "seg":
      return (
        <div className="inline-flex max-w-full overflow-hidden rounded-thumb border border-line">
          {o.slice(0, 4).map((x, i) => (
            <span key={i} className={cn("border-r border-line px-3 py-1 text-caption whitespace-nowrap last:border-r-0", i === 0 ? "bg-hover text-fg" : "text-fg-muted")}>{x}</span>
          ))}
        </div>
      );
    case "chips":
      return <div className="flex flex-wrap gap-1">{o.slice(0, 6).map((x, i) => chip(x, i, i === 0))}{o.length > 6 && chip(`+${o.length - 6}`, 99)}</div>;
    case "tags":
      return <div className="flex flex-wrap gap-1">{chip("English", 0, true)}{chip("Type and press Enter", 1)}</div>;
    case "toggle":
      return (
        <div className="flex items-center gap-2 text-caption text-fg-muted">
          <span className="relative h-4 w-7 shrink-0 rounded-pill bg-line"><span className="absolute top-0.5 left-0.5 size-3 rounded-pill bg-fg" /></span>
          <span className="truncate">{f.help || "Switch on or off"}</span>
        </div>
      );
    case "file":
      return <div className={box}><span className="truncate">{f.accept}, up to {f.maxMb} MB</span><span>Upload</span></div>;
    case "note":
      return <p className="border-l-2 border-accent pl-3 text-caption text-fg-muted">{f.help}</p>;
    case "slot":
      return <div className="flex flex-wrap gap-1">{o.map((x, i) => chip(x, i))}</div>;
    case "payment": {
      const total = o.reduce((t, l) => t + feeLine(l)[1], 0);
      return <div className={box}><span className="truncate">{o.length} {o.length === 1 ? "line" : "lines"}, UPI or bank transfer</span><span className="font-semibold text-fg">{inr(total)}</span></div>;
    }
    case "date":
      return <div className={box}><span>dd/mm/yyyy</span><HugeiconsIcon icon={Icon} className="size-4" aria-hidden /></div>;
    default:
      return <div className={box}>{f.placeholder}</div>;
  }
}

/** What a linked field offers right now, from Your school */
function LinkedMock({ f, box }: { f: Field; box: string }) {
  const { campuses } = useSetup();
  const { plans } = useFeePlans();
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const text = f.source === "campus" ? n(campuses.length, "campus", "campuses")
    : f.source === "academic_year" ? "Years of the chosen campus"
    : f.source === "grade" ? "Grades of the chosen campus"
    : f.source === "visit_slot" ? n(campuses.reduce((t, c) => t + openSlots(c).length, 0), "upcoming slot", "upcoming slots")
    : n((plans ?? []).filter((p) => p.kind === (f.source === "registration_fee" ? "registration" : "admission")).length, "fee plan", "fee plans");
  return <div className={box}><span className="truncate">{text}</span><span>From {LINKS[f.source!].from}</span></div>;
}

function FieldCard({ f, step, index, drop }: { f: Field; step: Step; index: number; drop: ReturnType<typeof useDropList> }) {
  const { sel, select } = useSetup();
  const openSettings = useContext(OpenSettings);
  const T = FIELD_TYPES[f.type];
  const on = sel.kind === "field" && sel.id === f.id;
  const full = f.width === "full";
  return (
    <li {...drop.item(index, full ? "y" : "x")} {...dragSource({ kind: "field", id: f.id })}
      className={cn("group/f relative min-w-0 animate-arrive cursor-grab active:cursor-grabbing", full && "sm:col-span-2")}>
      {drop.at === index && <DropLine className={full ? "" : "top-0 bottom-0 -left-1 h-auto w-0.5 right-auto"} />}
      <button type="button" onClick={() => { select({ kind: "field", stepId: step.id, id: f.id }); openSettings(); }} aria-pressed={on}
        aria-label={`${f.label}, ${T.name}${f.required ? ", required" : ""}`}
        className={cn(
          "flex w-full flex-col gap-2 rounded-container border p-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-focus",
          on ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-fg-muted",
        )}>
        <span className="flex min-w-0 items-center gap-2 pr-20">
          <HugeiconsIcon icon={T.icon} className="size-4 shrink-0 text-fg-muted" aria-hidden />
          <span className="truncate text-small font-semibold text-fg">{f.label || "Untitled field"}</span>
          {f.required && <span className="text-small text-error" aria-hidden>*</span>}
        </span>
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-caption text-fg-muted">{T.stat ? T.name : f.key}</span>
          {f.when && <Tag tone="accent"><HugeiconsIcon icon={GitBranchIcon} className="size-3" aria-hidden />{whenText(f, step)}</Tag>}
          {f.source && <Tag><HugeiconsIcon icon={Link01Icon} className="size-3" aria-hidden />Linked</Tag>}
        </span>
        <Mock f={f} />
      </button>
      {!f.source && <span className={cn("absolute top-0 right-0 flex opacity-0 transition-opacity duration-150 group-hover/f:opacity-100 focus-within:opacity-100", on && "opacity-100")}>
        <button type="button" onClick={() => duplicateField(step.id, f.id)} aria-label={`Duplicate ${f.label}`} title="Duplicate (Ctrl+D)" className={iconBtn}>
          <HugeiconsIcon icon={Copy01Icon} className="size-4" aria-hidden />
        </button>
        <button type="button" onClick={() => deleteField(step.id, f.id)} aria-label={`Delete ${f.label}`} title="Delete (Delete key)" className={iconBtn}>
          <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden />
        </button>
      </span>}
    </li>
  );
}

function SectionCard({ s, step, index, drop: secDrop }: { s: Section; step: Step; index: number; drop: ReturnType<typeof useDropList> }) {
  const { sel, select, edit, notify } = useSetup();
  const openSettings = useContext(OpenSettings);
  const active = sel.kind === "section" && sel.id === s.id;

  const drop = useDropList(["field", "palette"], (d: Drag, at) => {
    if (d.kind === "palette") return addField(step.id, s.id, d.type, at);
    if (d.kind !== "field") return;
    const moving = findField(useSetup.getState(), step.id, d.id)?.field;
    if (moving?.source && s.repeat) return notify(`${moving.label} is asked once, so it can't go in a section families repeat.`);
    edit((x) => {
      const r = findField(x, step.id, d.id);
      const to = x.steps.find((t) => t.id === step.id)!.sections.find((t) => t.id === s.id)!;
      if (r) relocate(r.section.fields, to.fields, r.field, at);
    });
  });

  const remove = () => {
    const linked = linkedIn(s);
    if (linked) return notify(`${s.title} holds ${linked.label}, which is linked to Your school. Move it to another section first.`);
    edit((d) => {
      const ss = d.steps.find((x) => x.id === step.id)!;
      ss.sections = ss.sections.filter((x) => x.id !== s.id);
    });
    select({ kind: "step", id: step.id });
    notify(`Deleted “${s.title}”${s.fields.length ? ` and its ${s.fields.length} ${s.fields.length === 1 ? "field" : "fields"}` : ""}`, true);
  };

  return (
    <li {...secDrop.item(index)} className="relative animate-arrive">
      {secDrop.at === index && <DropLine className="-top-2" />}
      <section aria-label={s.title} className={cn(card, "transition-colors duration-150", active && "border-accent")}>
        <div className="flex items-center gap-1 border-b border-line py-1 pr-1 pl-1">
          <span {...dragSource({ kind: "section", id: s.id }, "li")} title="Drag to reorder sections"
            className="grid size-11 shrink-0 cursor-grab place-items-center rounded-pill text-fg-muted hover:bg-hover hover:text-fg active:cursor-grabbing">
            <HugeiconsIcon icon={DragDropVerticalIcon} className="size-4" aria-hidden />
          </span>
          <label htmlFor={`sec-${s.id}`} className="sr-only">Section title</label>
          <input id={`sec-${s.id}`} value={s.title} onFocus={() => select({ kind: "section", stepId: step.id, id: s.id })}
            onChange={(e) => edit((d) => { d.steps.find((x) => x.id === step.id)!.sections.find((x) => x.id === s.id)!.title = e.target.value; }, `sec-${s.id}`)}
            className={cn(inline, "h-9 min-w-0 flex-1 px-2 text-body font-semibold text-fg")} />
          {s.repeat && <Tag className="hidden sm:inline-flex"><HugeiconsIcon icon={RepeatIcon} className="size-3" aria-hidden />Repeats, at least {s.repeat.min}</Tag>}
          <button type="button" onClick={() => { select({ kind: "section", stepId: step.id, id: s.id }); openSettings(); }} aria-label={`${s.title} settings`} className={iconBtn}>
            <HugeiconsIcon icon={Settings02Icon} className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={remove} aria-label={`Delete ${s.title}`} className={iconBtn}>
            <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden />
          </button>
        </div>
        <ul {...drop.zone(s.fields.length)} className="grid min-h-20 gap-2 p-3 sm:grid-cols-2">
          {s.fields.map((f, i) => <FieldCard key={f.id} f={f} step={step} index={i} drop={drop} />)}
          {s.fields.length === 0 && (
            <li className={cn("col-span-full grid min-h-14 place-items-center rounded-container border border-dashed px-3 text-center text-caption text-fg-muted",
              drop.at !== null ? "border-accent bg-accent-soft" : "border-line")}>
              Drag a field here from the tray, or click one in the tray to add it
            </li>
          )}
          {s.fields.length > 0 && drop.at === s.fields.length && <li className="relative col-span-full h-1"><DropLine /></li>}
        </ul>
      </section>
    </li>
  );
}

/** What Your school still lacks for this step's linked fields, each with the way to fix it */
function LinkGaps({ step }: { step: Step }) {
  const { campuses, select, edit } = useSetup();
  const { plans } = useFeePlans();
  const gaps = linkGaps(step, campuses, plans);
  if (!gaps.length) return null;
  return (
    <section aria-label="Missing set-up" className="rounded-container border border-warn px-4 py-3">
      <p className="flex items-center gap-2 text-small font-semibold text-fg">
        <HugeiconsIcon icon={Alert02Icon} className="size-4 text-warn" aria-hidden />Families can get stuck on this step
      </p>
      <ul className="mt-1 flex flex-col">
        {gaps.map((g, i) => (
          <li key={i} className="flex flex-wrap items-center justify-between gap-x-3 text-small text-fg-muted">
            <span className="py-2">{g.text}</span>
            {g.restore ? (
              <button type="button" className={btn} onClick={() => edit((d) => {
                const st = d.steps.find((x) => x.id === step.id)!;
                const home = st.sections.find((x) => !x.repeat) ?? (st.sections.push({ id: uid(), title: "Details", repeat: null, fields: [] }), st.sections.at(-1)!);
                home.fields.unshift(linkedField(g.restore!));
              })}>Put it back</button>
            ) : g.to && <button type="button" className={btn} onClick={() => select(g.to!)}>Fix in Your school</button>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StepSheet({ step }: { step: Step }) {
  const { steps, stages, sel, select, edit } = useSetup();
  const openSettings = useContext(OpenSettings);
  const all = ordered({ stages, steps });
  const no = all.findIndex((s) => s.id === step.id) + 1;
  const stage = stages.find((g) => g.id === step.stage);
  const activeSectionId =
    sel.kind === "section" ? sel.id : sel.kind === "field" ? findField({ steps }, step.id, sel.id)?.section.id : undefined;
  const target = step.sections.find((s) => s.id === activeSectionId) ?? step.sections.at(-1);
  const at = sel.kind === "field" && target ? target.fields.findIndex((f) => f.id === sel.id) + 1 : undefined;
  const upd = (fn: (x: Step) => void, key: string) => edit((d) => fn(d.steps.find((x) => x.id === step.id)!), key);

  const secDrop = useDropList(["section"], (d, i) => {
    if (d.kind !== "section") return;
    edit((x) => {
      const ss = x.steps.find((t) => t.id === step.id)!.sections;
      const s = ss.find((t) => t.id === d.id);
      if (s) relocate(ss, ss, s, i);
    });
  });

  const addSection = () => {
    const id = uid();
    edit((d) => { d.steps.find((s) => s.id === step.id)!.sections.push({ id, title: "New section", repeat: null, fields: [] }); });
    select({ kind: "section", stepId: step.id, id });
    requestAnimationFrame(() => (document.getElementById(`sec-${id}`) as HTMLInputElement | null)?.select());
  };

  return (
    <div className="flex flex-col gap-4 pb-40">
      <header className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-2 text-small text-fg-muted">
            <span>Step {no} of {all.length}, {stage?.label}</span>
            <Tag>{ownerName(step.owner)}</Tag>
            {!step.enabled && <Tag tone="warn">Hidden from families</Tag>}
            {step.skippable && <Tag>Can be skipped</Tag>}
          </div>
          <label htmlFor="step-title" className="sr-only">Step title</label>
          <input id="step-title" value={step.title} onChange={(e) => upd((x) => { x.title = e.target.value; }, `title-${step.id}`)}
            className={cn(inline, "-ml-2 h-12 px-2 text-h1 font-semibold tracking-tight text-fg")} />
          <label htmlFor="step-desc" className="sr-only">Step description</label>
          <input id="step-desc" value={step.desc} placeholder="Describe this step for families" onChange={(e) => upd((x) => { x.desc = e.target.value; }, `desc-${step.id}`)}
            className={cn(inline, "-ml-2 h-9 px-2 text-body text-fg-muted placeholder:text-fg-muted")} />
        </div>
        <button type="button" onClick={() => { select({ kind: "step", id: step.id }); openSettings(); }} className={cn(btn, "self-start")}>
          <HugeiconsIcon icon={Settings02Icon} className="size-4" aria-hidden /> Step settings
        </button>
      </header>

      {step.owner !== "family" && (
        <p className="rounded-container border border-line bg-sunken px-4 py-3 text-small text-fg-muted">
          {step.owner === "admissions"
            ? "Families see this step as a status. The admissions team fills in the form below."
            : "Nothing is needed from anyone here. This step completes on its own."}
        </p>
      )}

      <LinkGaps step={step} />

      <ol {...secDrop.zone(step.sections.length)} className="flex flex-col gap-4">
        {step.sections.map((s, i) => <SectionCard key={s.id} s={s} step={step} index={i} drop={secDrop} />)}
        {secDrop.at === step.sections.length && <li className="relative h-1"><DropLine /></li>}
      </ol>

      <button type="button" onClick={addSection}
        className="flex h-12 items-center justify-center gap-2 rounded-container border border-dashed border-line text-small font-semibold text-fg-muted transition-colors duration-150 hover:border-fg-muted hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus active:bg-sunken">
        <HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden /> Add section
      </button>

      {/* The tray: floats at the bottom of the board */}
      <div className="sticky bottom-4 z-10 mx-auto w-full max-w-full rounded-container border border-line bg-surface/90 p-2 shadow-float backdrop-blur-md">
        <p className="px-2 pb-1 text-caption text-fg-muted">
          Fields: drag into a section, or click to add to <span className="text-fg">{target?.title ?? "a new section"}</span>
        </p>
        <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {PICKABLE.map((t) => {
            const T = FIELD_TYPES[t];
            return (
              <li key={t}>
                <button type="button" {...dragSource({ kind: "palette", type: t })} onClick={() => addField(step.id, target?.id, t, at || undefined)}
                  aria-label={`Add ${T.name}`}
                  className="flex min-h-16 w-20 cursor-grab flex-col items-center justify-center gap-1 rounded-container px-1 text-center text-caption text-fg-muted transition-colors duration-150 select-none hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus active:cursor-grabbing active:bg-sunken">
                  <HugeiconsIcon icon={T.icon} className="size-5" aria-hidden />
                  {T.name}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/* ---------- school: campuses, gates and people ---------- */

/** A new campus: its name and address; gates, the map pin and the rest are in its drawer afterwards */
function AddCampus({ onDone }: { onDone: () => void }) {
  const { sync, notify } = useSetup();
  const [v, setV] = useState({ name: "", address: "" });
  const [tried, setTried] = useState(false);
  const { saving, error, run } = useSaving();
  const nameError = tried && !v.name.trim() ? "Enter a name for the campus" : undefined;
  const submit = () => {
    setTried(true);
    if (!v.name.trim()) return;
    void run(async () => {
      const campus = await createCampus(v.name.trim(), v.address.trim());
      sync((d) => { d.campuses.push({ ...campus, years: [], grades: [] }); });
      notify(`Added ${campus.name}, with its first gate`);
      onDone();
    });
  };
  return (
    <SheetForm title="Add a campus" description="It starts with one gate. Add the map pin, logo and more from its drawer."
      onSubmit={submit} submitLabel="Add campus" saving={saving} error={error}>
      <Group>
        <Labelled id="nc-name" label={<>Name<span className="text-error"> *</span></>} error={nameError}>
          <input id="nc-name" autoFocus value={v.name} placeholder="e.g. Sector 21" aria-invalid={!!nameError || undefined} className={control} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </Labelled>
        <Labelled id="nc-address" label="Address">
          <textarea id="nc-address" rows={3} value={v.address} placeholder="Street, area, city and PIN code" className={cn(control, "h-auto resize-y py-2")}
            onChange={(e) => setV({ ...v, address: e.target.value })} />
        </Labelled>
      </Group>
    </SheetForm>
  );
}

function Campuses() {
  const { campuses, team, sel, select } = useSetup();
  const [adding, setAdding] = useState(false);
  const guardsAt = (gateId: string) => team.filter((m) => m.role === "guard" && m.gateId === gateId);

  return (
    <DataTable<Campus>
      title="Campuses and gates"
      sub="Counsellors, guards, visit slots and reception all belong to a campus. Select one to change its name, gates or the details families see."
      add={{ label: "Add a campus", icon: PlusSignIcon, onClick: () => setAdding(true) }}
      before={<Drawer open={adding} onClose={() => setAdding(false)}>{adding && <AddCampus onDone={() => setAdding(false)} />}</Drawer>}
      queryKey={["campuses"]}
      version={JSON.stringify([campuses.map((c) => [c.name, c.address, c.lat, c.lng, c.logo, c.gates]), team.length])}
      fetchPage={pageCampuses}
      rowKey={(c) => c.id}
      onOpen={(c) => select({ kind: "campus", id: c.id })}
      isOpen={(c) => sel.kind === "campus" && sel.id === c.id}
      noun={["campus", "campuses"]}
      search="Search by name or address"
      empty={{ icon: Building03Icon, title: "No campuses yet", body: "Add the campus families will visit and apply to." }}
      columns={[
        {
          key: "campus", label: "Campus", cell: (c) => (
            // The photo picked in the settings panel lives in this browser; the server's list has the logo
            <Who name={c.name || "Unnamed campus"} sub={c.address.trim() || "No address yet"} src={c.logo} icon={c.logo ? undefined : Building03Icon} />
          ),
        },
        {
          key: "gates", label: "Gates", hideBelow: "md", cell: (c) => (
            <span className="flex flex-wrap gap-1">
              {c.gates.slice(0, 3).map((g) => <Chip key={g.id}>{g.name}</Chip>)}
              {c.gates.length > 3 && <Chip>+{c.gates.length - 3}</Chip>}
            </span>
          ),
        },
        {
          key: "guards", label: "Guards", hideBelow: "lg", cell: (c) => {
            const unguarded = c.gates.filter((g) => !guardsAt(g.id).length).length;
            const guards = c.gates.reduce((n, g) => n + guardsAt(g.id).length, 0);
            return unguarded ? <Chip tone="warn">{unguarded === c.gates.length ? "No guard yet" : `${unguarded} gate${unguarded === 1 ? "" : "s"} unguarded`}</Chip>
              : <Chip tone="success">{guards} {guards === 1 ? "guard" : "guards"}</Chip>;
          },
        },
        {
          key: "families", label: "For families", cell: (c) => {
            const gaps = campusGaps({ ...c, image: campuses.find((x) => x.id === c.id)?.image });
            return gaps.length ? <Chip tone="warn">Missing {gaps.join(", ")}</Chip> : <Chip tone="success">Ready</Chip>;
          },
        },
      ]}
    />
  );
}

/** A native select in the shared control look; className sizes it (width), the rest of the look stays */
function Select({ id, children, className, ...props }: React.ComponentProps<"select">) {
  return (
    <div className={cn("relative", className)}>
      <select id={id} className={cn(control, "appearance-none pr-10")} {...props}>{children}</select>
      <HugeiconsIcon icon={ArrowDown01Icon} aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fg-muted" />
    </div>
  );
}

/** One labelled field (shadcn Field): the label, the control, and what to fix under it */
function Labelled({ id, label, error, children }: { id: string; label: React.ReactNode; error?: string; children: React.ReactNode }) {
  return (
    <FormField data-invalid={!!error || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {children}
      {error && <FieldError>{error}</FieldError>}
    </FormField>
  );
}

export function Canvas() {
  const { sel, steps } = useSetup();
  if (sel.kind === "campuses" || sel.kind === "campus") return <Campuses />;
  if (sel.kind === "payments" || sel.kind === "payment") return <Payments />;
  if (sel.kind === "grades" || sel.kind === "grade") return <Grades />;
  if (sel.kind === "slots" || sel.kind === "slot") return <VisitSlots />;
  if (sel.kind === "fees" || sel.kind === "feePlan") return <Fees />;
  if (sel.kind === "branding" || sel.kind === "campusBrand") return <Branding />;
  if (sel.kind === "emails" || sel.kind === "email" || sel.kind === "brand") return <Emails />;
  // People have their own pages (components/setup/staff.tsx)
  if (sel.kind === "people" || sel.kind === "years" || sel.kind === "year") return null;
  const step = steps.find((s) => s.id === (sel.kind === "step" ? sel.id : sel.stepId));
  if (!step) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-h2 font-semibold text-fg">No step selected</h1>
        <p className="mt-1 text-body text-fg-muted">Pick a step on the left, or add one to a stage.</p>
      </div>
    );
  }
  return <StepSheet step={step} />;
}

export { Select, Labelled };
