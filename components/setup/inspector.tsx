"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown02Icon, ArrowRight01Icon, ArrowUp02Icon, Cancel01Icon, Copy01Icon, Delete02Icon, DragDropVerticalIcon, InformationCircleIcon, LinkSquare02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { deleteField, duplicateField, Labelled, linkedReason, Select } from "@/components/setup/canvas";
import { dragSource, useDropList } from "@/components/setup/dnd";
import { defaultOptions, FIELD_TYPES, OWNERS, PICKABLE } from "@/components/setup/field-types";
import { BrandPanel, EmailPanel } from "@/components/setup/emails";
import { GradePanel } from "@/components/setup/grades";
import { CampusBrandPanel } from "@/components/setup/branding";
import { FeePlanPanel } from "@/components/setup/fees";
import { SlotPanel } from "@/components/setup/visit-slots";
import { emailsOf } from "@/lib/email";
import { PaymentPanel } from "@/components/setup/payments";
import { useDraft, useSaving } from "@/hooks/use-draft";
import { SheetForm } from "@/components/setup/sheet-form";
import { Button } from "@/components/ui/button";
import { createGate, deleteCampus, deleteGate, renameGate, updateCampus, type CampusFields } from "@/api/campus.api";
import { uploadFile } from "@/services/upload.service";
import { DropLine } from "@/components/setup/rail";
import { btn, btnDanger, btnGhost, control, ImagePick, iconBtn, MAX_IMAGE_MB, Segmented, SwitchRow } from "@/components/setup/ui";
import { cn } from "@/lib/utils";
import {
  allFields,
  campusGaps,
  cloneSection,
  findField,
  findSection,
  FULL,
  LINKS,
  linkedIn,
  list,
  move,
  ordered,
  relocate,
  setStepOn,
  slug,
  uid,
  uniqueKey,
  useSetup,
  type Campus,
  type Gate,
  type Field,
  type Section,
  type Selection,
  type Step,
  type When,
} from "@/store/setup.store";

/** A titled group of fields in a drawer, like the section headings in Keyed's family drawer */
export function Group({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 pt-6">
      {title && <h3 className="text-caption font-semibold tracking-wider text-muted-foreground uppercase">{title}</h3>}
      {children}
    </section>
  );
}

export const Hint = ({ children }: { children: React.ReactNode }) => <p className="-mt-2 text-caption text-fg-muted">{children}</p>;

export function MoveButtons({ onMove, what }: { onMove: (dir: -1 | 1) => void; what: string }) {
  return (
    <div className="flex gap-2">
      <button type="button" onClick={() => onMove(-1)} aria-label={`Move ${what} up`} className={cn(btn, "flex-1")}>
        <HugeiconsIcon icon={ArrowUp02Icon} className="size-4" aria-hidden /> Up
      </button>
      <button type="button" onClick={() => onMove(1)} aria-label={`Move ${what} down`} className={cn(btn, "flex-1")}>
        <HugeiconsIcon icon={ArrowDown02Icon} className="size-4" aria-hidden /> Down
      </button>
    </div>
  );
}

/** Sticky top: where you are, and what is selected */
export function Head({ crumbs, title, icon }: { crumbs: { label: string; to?: Selection }[]; title: string; icon?: React.ReactNode }) {
  const select = useSetup((s) => s.select);
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-canvas/90 py-3 pr-14 pl-4 backdrop-blur-md">
      <nav aria-label="Selection" className="-ml-2 flex flex-wrap items-center text-caption text-fg-muted">
        {crumbs.map((c, i) => (
          <span key={i} className="flex min-w-0 items-center">
            {i > 0 && <HugeiconsIcon icon={ArrowRight01Icon} className="size-3 shrink-0" aria-hidden />}
            {c.to ? (
              <button type="button" onClick={() => select(c.to!)}
                className="inline-flex h-8 max-w-40 items-center truncate rounded-pill px-2 transition-colors duration-150 hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus">
                {c.label || "Untitled"}
              </button>
            ) : (
              <span aria-current="true" className="max-w-40 truncate px-2 text-fg">{c.label || "Untitled"}</span>
            )}
          </span>
        ))}
      </nav>
      <h2 className="mt-1 flex items-center gap-2 text-h3 font-semibold text-fg">{icon}{title}</h2>
    </header>
  );
}

/** One item per line, for the step's "how it works" and "what to have ready" */
function Lines({ id, label, hint, value, onChange }: { id: string; label: string; hint: string; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <Labelled id={id} label={label}>
      <textarea id={id} rows={4} value={value.join("\n")} onChange={(e) => onChange(e.target.value.split("\n"))}
        onBlur={(e) => onChange(e.target.value.split("\n").filter((x) => x.trim()))}
        className={cn(control, "h-auto resize-y py-2 leading-normal")} />
      <p className="mt-1 text-caption text-fg-muted">{hint}</p>
    </Labelled>
  );
}

/* ---------------- step ---------------- */

function StepPanel({ st }: { st: Step }) {
  const { edit, select, notify, team, campuses, stages, steps } = useSetup();
  const upd = (fn: (x: Step) => void, key?: string) => edit((d) => fn(d.steps.find((x) => x.id === st.id)!), key);
  const counsellors = team.filter((m) => m.role === "counsellor");
  const reason = st.lock ? "Every journey needs this step" : st.atlas ? "Works only for schools on Atlas, the school operating system" : undefined;

  const duplicate = () => {
    const c: Step = { ...structuredClone(st), id: uid(), title: `${st.title} (copy)`, lock: false, sections: st.sections.map(cloneSection) };
    edit((d) => { d.steps.splice(d.steps.findIndex((x) => x.id === st.id) + 1, 0, c); });
    select({ kind: "step", id: c.id });
    notify("Step duplicated");
  };
  const remove = () => {
    const all = ordered({ stages, steps });
    const i = all.findIndex((x) => x.id === st.id);
    const next = all[i + 1] ?? all[i - 1];
    edit((d) => {
      d.steps = d.steps.filter((x) => x.id !== st.id);
      d.steps.forEach((x) => { x.requires = x.requires.filter((n) => n !== st.id); });
    });
    if (next) select({ kind: "step", id: next.id });
    notify(`Deleted “${st.title}”`, true);
  };

  return (
    <>
      <Head crumbs={[{ label: st.title }]} title="Step settings" />
      <div className="px-4">
        <Group>
          <Labelled id="st-title" label="Step name">
            <input id="st-title" value={st.title} className={control} onChange={(e) => upd((x) => { x.title = e.target.value; }, `title-${st.id}`)} />
          </Labelled>
          <Labelled id="st-desc" label="Short description">
            <textarea id="st-desc" rows={2} value={st.desc} className={cn(control, "h-auto resize-y py-2")} onChange={(e) => upd((x) => { x.desc = e.target.value; }, `desc-${st.id}`)} />
          </Labelled>
          <Labelled id="st-stage" label="Stage">
            <Select id="st-stage" value={st.stage} onChange={(e) => upd((x) => { x.stage = e.target.value; })}>
              {stages.map((g) => <option key={g.id} value={g.id}>{g.label || "Untitled stage"}</option>)}
            </Select>
          </Labelled>
        </Group>

        <Group title="Who completes it">
          <Segmented label="Who completes it" value={st.owner} onChange={(v) => upd((x) => { x.owner = v; })}
            options={OWNERS.map((o) => ({ value: o.value, label: o.value === "admissions" ? "Admissions" : o.label }))} />
          <Hint>{OWNERS.find((o) => o.value === st.owner)!.hint}.</Hint>
        </Group>

        {st.owner !== "auto" && (
          <Group title="Handled by">
            {counsellors.length === 0 ? (
              <p className="text-small text-fg-muted">
                No counsellors yet.{" "}
                <button type="button" onClick={() => select({ kind: "people", role: "counsellor" })} className="font-semibold text-fg underline underline-offset-4 hover:text-accent focus-visible:outline-2 focus-visible:outline-focus">
                  Add a counsellor
                </button>
              </p>
            ) : (
              <fieldset>
                <legend className="mb-1 text-caption text-fg-muted">
                  {st.handledBy.length ? "Only these counsellors follow up on this step" : "Any counsellor at the family's campus follows up"}
                </legend>
                <ul>
                  {counsellors.map((m) => (
                    <li key={m.id}>
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-container px-2 transition-colors duration-150 hover:bg-hover">
                        <input type="checkbox" className="size-4 accent-accent" checked={st.handledBy.includes(m.id)}
                          onChange={(e) => upd((x) => { x.handledBy = e.target.checked ? [...x.handledBy, m.id] : x.handledBy.filter((i) => i !== m.id); })} />
                        <span className="text-small text-fg">{m.name}</span>
                        <span className="ml-auto truncate text-caption text-fg-muted">{campuses.find((c) => c.id === m.campusId)?.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
          </Group>
        )}

        <Group title="What families see">
          <Labelled id="st-action" label="Headline on the journey page">
            <input id="st-action" value={st.action} className={control} onChange={(e) => upd((x) => { x.action = e.target.value; }, `action-${st.id}`)} />
          </Labelled>
          <Labelled id="st-cta" label="Main button">
            <input id="st-cta" value={st.cta} className={control} onChange={(e) => upd((x) => { x.cta = e.target.value; }, `cta-${st.id}`)} />
          </Labelled>
          <Lines id="st-details" label="How this step works" hint="One point per line." value={st.details}
            onChange={(v) => upd((x) => { x.details = v; }, `details-${st.id}`)} />
          <Lines id="st-ready" label="What to have ready" hint="One item per line. Shown on the help page." value={st.ready}
            onChange={(v) => upd((x) => { x.ready = v; }, `ready-${st.id}`)} />
        </Group>

        <Group>
          <SwitchRow title="Show this step to families" sub={reason ?? "Turn off to keep it as a draft"} checked={st.enabled} disabled={!!reason}
            onChange={(on) => {
              let changed: string[] = [];
              edit((d) => { changed = setStepOn(d, st.id, on); });
              notify(`${st.title} is ${on ? "on" : "off"}${changed.length ? `, and so ${changed.length === 1 ? "is" : "are"} ${list(changed)}` : ""}`, true);
            }} />
          <SwitchRow title="Counsellor can skip it" sub="Like a test that isn't always needed" checked={st.skippable}
            onChange={(v) => upd((x) => { x.skippable = v; })} />
          {st.requires.length > 0 && (
            <Hint>Needs {list(st.requires.map((n) => steps.find((x) => x.id === n)?.title.toLowerCase() ?? ""))} to be on.</Hint>
          )}
        </Group>

        <Group title="Order">
          <MoveButtons what="step" onMove={(dir) => edit((d) => {
            const same = d.steps.filter((x) => x.stage === st.stage);
            const i = same.findIndex((x) => x.id === st.id), j = i + dir;
            if (j < 0 || j >= same.length) return;
            const a = d.steps.findIndex((x) => x.id === same[i]!.id), b = d.steps.findIndex((x) => x.id === same[j]!.id);
            [d.steps[a], d.steps[b]] = [d.steps[b]!, d.steps[a]!];
          })} />
        </Group>

        <div className="flex flex-wrap gap-2 py-4">
          <button type="button" onClick={duplicate} className={btn}><HugeiconsIcon icon={Copy01Icon} className="size-4" aria-hidden /> Duplicate step</button>
          <button type="button" onClick={remove} disabled={st.lock} title={st.lock ? "Every journey needs this step" : undefined}
            className={cn(btnDanger, "disabled:cursor-not-allowed disabled:opacity-60")}>
            <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden /> Delete step
          </button>
        </div>
        {st.lock && <p className="-mt-2 pb-4 text-caption text-fg-muted">This step can&apos;t be deleted. Every journey needs it.</p>}
      </div>
    </>
  );
}

/* ---------------- section ---------------- */

function SectionPanel({ st, sec }: { st: Step; sec: Section }) {
  const { edit, select, notify } = useSetup();
  const upd = (fn: (x: Section, all: Section[]) => void, key?: string) =>
    edit((d) => { const ss = d.steps.find((x) => x.id === st.id)!.sections; fn(ss.find((x) => x.id === sec.id)!, ss); }, key);
  const r = sec.repeat;
  const linked = linkedIn(sec);

  return (
    <>
      <Head crumbs={[{ label: st.title, to: { kind: "step", id: st.id } }, { label: sec.title }]} title="Section" />
      <div className="px-4">
        <Group>
          <Labelled id="sec-title-i" label="Section title">
            <input id="sec-title-i" value={sec.title} className={control} onChange={(e) => upd((x) => { x.title = e.target.value; }, `sec-${sec.id}`)} />
          </Labelled>
        </Group>
        <Group title="Repeating">
          <SwitchRow title="Families can add more than one" sub="For parents, guardians or contacts" checked={!!r} disabled={!!linked && !r}
            onChange={(v) => upd((x) => { x.repeat = v ? { one: "Entry", add: "Add another", min: 1 } : null; })} />
          {linked && !r && <Hint>{linked.label} is asked once, so this section can&apos;t repeat. Move it to another section first.</Hint>}
          {r && (
            <>
              <Labelled id="rep-one" label="Each one is called">
                <input id="rep-one" value={r.one} className={control} onChange={(e) => upd((x) => { x.repeat!.one = e.target.value; }, `rone-${sec.id}`)} />
              </Labelled>
              <Labelled id="rep-add" label="Add button label">
                <input id="rep-add" value={r.add} className={control} onChange={(e) => upd((x) => { x.repeat!.add = e.target.value; }, `radd-${sec.id}`)} />
              </Labelled>
              <Labelled id="rep-min" label="At least">
                <input id="rep-min" type="number" min={1} max={10} value={r.min} className={control}
                  onChange={(e) => upd((x) => { x.repeat!.min = Math.max(1, Math.min(10, Number(e.target.value) || 1)); }, `rmin-${sec.id}`)} />
              </Labelled>
            </>
          )}
        </Group>
        <Group title="Contents">
          <p className="text-small text-fg-muted">
            {sec.fields.length} {sec.fields.length === 1 ? "field" : "fields"}, {sec.fields.filter((f) => f.required).length} required
          </p>
        </Group>
        <Group title="Order">
          <MoveButtons what="section" onMove={(dir) => upd((x, all) => move(all, x, dir))} />
        </Group>
        <div className="flex flex-wrap gap-2 py-4">
          <button type="button" className={btn} onClick={() => {
            const c = cloneSection(sec);
            c.title = `${sec.title} (copy)`;
            edit((d) => {
              const s = d.steps.find((x) => x.id === st.id)!;
              c.fields.forEach((f) => { f.key = uniqueKey(s, f.key); });
              s.sections.splice(s.sections.findIndex((x) => x.id === sec.id) + 1, 0, c);
            });
            select({ kind: "section", stepId: st.id, id: c.id });
            if (linked) notify("Copied without its linked fields. Each of those is in the journey once.");
          }}>
            <HugeiconsIcon icon={Copy01Icon} className="size-4" aria-hidden /> Duplicate
          </button>
          <button type="button" className={cn(btnDanger, "disabled:cursor-not-allowed disabled:opacity-60")} disabled={!!linked} onClick={() => {
            upd((x, all) => all.splice(all.indexOf(x), 1));
            select({ kind: "step", id: st.id });
            notify(`Deleted “${sec.title}”${sec.fields.length ? ` and its ${sec.fields.length} ${sec.fields.length === 1 ? "field" : "fields"}` : ""}`, true);
          }}>
            <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden /> Delete section
          </button>
          {linked && <p className="w-full text-caption text-fg-muted">It holds {linked.label}, which is linked to Your school. Move that field to another section to delete this one.</p>}
        </div>
      </div>
    </>
  );
}

/* ---------------- field ---------------- */

function Options({ st, f }: { st: Step; f: Field }) {
  const edit = useSetup((s) => s.edit);
  const upd = (fn: (x: Field) => void, key?: string) => edit((d) => fn(findField(d, st.id, f.id)!.field), key);
  const drop = useDropList(["option"], (d, at) => {
    if (d.kind !== "option") return;
    upd((x) => relocate(x.options, x.options, x.options[d.index]!, at));
  });
  const noun = f.type === "slot" ? "time" : f.type === "payment" ? "line" : "choice";
  return (
    <Group title={f.type === "slot" ? "Visit times" : f.type === "payment" ? "Fee lines" : "Choices"}>
      {f.type === "payment" && <p className="-mt-1 text-caption text-fg-muted">Write each line as: what it covers | amount</p>}
      <ul {...drop.zone(f.options.length)} className="flex flex-col gap-1">
        {f.options.map((o, i) => (
          <li key={i} {...drop.item(i)} className="relative flex items-center gap-1">
            {drop.at === i && <DropLine className="-top-0.5 left-0" />}
            <span {...dragSource({ kind: "option", index: i })} title="Drag to reorder"
              className="grid h-11 w-6 shrink-0 cursor-grab place-items-center text-fg-muted hover:text-fg">
              <HugeiconsIcon icon={DragDropVerticalIcon} className="size-4" aria-hidden />
            </span>
            <label htmlFor={`opt-${i}`} className="sr-only">{`${noun} ${i + 1}`}</label>
            <input id={`opt-${i}`} value={o} className={control} onChange={(e) => upd((x) => { x.options[i] = e.target.value; }, `opt-${f.id}-${i}`)} />
            <button type="button" aria-label={`Remove ${o || `${noun} ${i + 1}`}`} onClick={() => upd((x) => { x.options.splice(i, 1); })} className={iconBtn}>
              <HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden />
            </button>
          </li>
        ))}
        {drop.at === f.options.length && <li className="relative h-1"><DropLine className="left-0" /></li>}
      </ul>
      <button type="button" className={cn(btnGhost, "self-start")} onClick={() => {
        upd((x) => { x.options.push(f.type === "payment" ? "New line | 0" : f.type === "slot" ? "16:00" : `Option ${x.options.length + 1}`); });
        requestAnimationFrame(() => (document.getElementById(`opt-${f.options.length}`) as HTMLInputElement | null)?.select());
      }}>
        <HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden /> Add a {noun}
      </button>
    </Group>
  );
}

function Condition({ st, f }: { st: Step; f: Field }) {
  const edit = useSetup((s) => s.edit);
  const setWhen = (w: When | null) => edit((d) => { findField(d, st.id, f.id)!.field.when = w; });
  const cands = allFields(st).filter((x) => x.id !== f.id && ["toggle", "select", "seg", "chips"].includes(x.type));
  const ctrl = f.when && cands.find((x) => x.key === f.when!.field);
  const ops: [When["op"], string][] = !ctrl ? [] : ctrl.type === "toggle" ? [["on", "is on"], ["off", "is off"]] : ctrl.type === "chips" ? [["has", "includes"]] : [["is", "is"], ["not", "is not"]];

  return (
    <Group title="Show this field">
      <Segmented label="Show this field" value={f.when ? "cond" : "always"}
        onChange={(v) => setWhen(v === "always" ? null : { field: "", op: "on", value: "" })}
        options={[
          { value: "always", label: "Always" },
          { value: "cond", label: "Only when…", disabled: cands.length ? undefined : "Add a yes or no, dropdown or choice field first" },
        ]} />
      {!cands.length && <Hint>Add a yes or no, dropdown or choice field to this step first.</Hint>}
      {f.when && (
        <div className="flex flex-col gap-2 rounded-container border border-line bg-sunken p-3">
          <label htmlFor="when-field" className="sr-only">Depends on</label>
          <Select id="when-field" value={f.when.field} onChange={(e) => {
            const c = cands.find((x) => x.key === e.target.value);
            setWhen({ field: e.target.value, op: c?.type === "toggle" ? "on" : c?.type === "chips" ? "has" : "is", value: "" });
          }}>
            <option value="">Choose a field</option>
            {cands.map((c) => <option key={c.id} value={c.key}>{c.label}</option>)}
          </Select>
          {ctrl ? (
            <div className="grid grid-cols-2 gap-2">
              <label htmlFor="when-op" className="sr-only">Condition</label>
              <Select id="when-op" value={f.when.op} onChange={(e) => setWhen({ ...f.when!, op: e.target.value as When["op"] })}>
                {ops.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
              {ctrl.type !== "toggle" && (
                <>
                  <label htmlFor="when-value" className="sr-only">Value</label>
                  <Select id="when-value" value={f.when.value} onChange={(e) => setWhen({ ...f.when!, value: e.target.value })}>
                    <option value="">Choose</option>
                    {ctrl.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </Select>
                </>
              )}
            </div>
          ) : (
            <p className="text-caption text-warn">Pick the field this one depends on.</p>
          )}
        </div>
      )}
    </Group>
  );
}

function FieldPanel({ st, sec, f }: { st: Step; sec: Section; f: Field }) {
  const { edit, select } = useSetup();
  const upd = (fn: (x: Field, all: Field[], s: Step) => void, key?: string) =>
    edit((d) => { const r = findField(d, st.id, f.id)!; fn(r.field, r.section.fields, r.step); }, key);
  const T = FIELD_TYPES[f.type];
  const link = f.source && LINKS[f.source];

  return (
    <>
      <Head
        crumbs={[{ label: st.title, to: { kind: "step", id: st.id } }, { label: sec.title, to: { kind: "section", stepId: st.id, id: sec.id } }, { label: f.label }]}
        title={T.name} icon={<HugeiconsIcon icon={T.icon} className="size-5 text-fg-muted" aria-hidden />} />
      <div className="px-4">
        <Group>
          <Labelled id="f-label" label="Question">
            <textarea id="f-label" rows={2} value={f.label} className={cn(control, "h-auto resize-y py-2")}
              onChange={(e) => upd((x, _, s) => {
                x.label = e.target.value;
                if (!x.keyLocked) x.key = uniqueKey(s, e.target.value, x);
              }, `label-${f.id}`)} />
          </Labelled>
          {T.stat ? (
            <Labelled id="f-help" label="Message">
              <textarea id="f-help" rows={3} value={f.help} className={cn(control, "h-auto resize-y py-2")} onChange={(e) => upd((x) => { x.help = e.target.value; }, `help-${f.id}`)} />
            </Labelled>
          ) : (
            <>
              <Labelled id="f-key" label="Answer key">
                <input id="f-key" value={f.key} spellCheck={false} readOnly={!!link} className={cn(control, "font-mono read-only:text-fg-muted")}
                  onChange={(e) => upd((x) => { x.key = e.target.value.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase(); x.keyLocked = true; }, `key-${f.id}`)}
                  onBlur={(e) => !e.target.value && upd((x, _, s) => { x.key = uniqueKey(s, slug(x.label), x); x.keyLocked = false; })} />
                <p className="mt-1 text-caption text-fg-muted">
                  {link ? "Admissions reads this answer by its key, so a linked field's key can't change." : "Used in exports and integrations. Follows the question until you edit it."}
                </p>
              </Labelled>
              <Labelled id="f-help" label="Help text">
                <input id="f-help" value={f.help} placeholder="Shown under the field" className={control} onChange={(e) => upd((x) => { x.help = e.target.value; }, `help-${f.id}`)} />
              </Labelled>
              {["text", "textarea", "email", "tel", "number", "select"].includes(f.type) && (
                <Labelled id="f-ph" label="Placeholder">
                  <input id="f-ph" value={f.placeholder} className={control} onChange={(e) => upd((x) => { x.placeholder = e.target.value; }, `ph-${f.id}`)} />
                </Labelled>
              )}
            </>
          )}
        </Group>

        <Group title="Rules">
          {!T.stat && <SwitchRow title="Required" sub={link ? "Always required: admissions needs this answer" : "Families can't submit without it"} checked={f.required}
            disabled={!!link} onChange={(v) => upd((x) => { x.required = v; })} />}
          <div>
            <p className="mb-1 text-small text-fg">Width</p>
            <Segmented label="Width" value={f.width} onChange={(v) => upd((x) => { x.width = v; })}
              options={[{ value: "half", label: "Half" }, { value: "full", label: "Full" }]} />
          </div>
          {f.type === "number" && (
            <div className="grid grid-cols-2 gap-2">
              <Labelled id="f-min" label="Lowest">
                <input id="f-min" type="number" value={f.min} className={control} onChange={(e) => upd((x) => { x.min = e.target.value; }, `min-${f.id}`)} />
              </Labelled>
              <Labelled id="f-max" label="Highest">
                <input id="f-max" type="number" value={f.max} className={control} onChange={(e) => upd((x) => { x.max = e.target.value; }, `max-${f.id}`)} />
              </Labelled>
            </div>
          )}
          {f.type === "file" && (
            <div className="grid grid-cols-2 gap-2">
              <Labelled id="f-accept" label="Accepted files">
                <input id="f-accept" value={f.accept} className={control} onChange={(e) => upd((x) => { x.accept = e.target.value; }, `acc-${f.id}`)} />
              </Labelled>
              <Labelled id="f-mb" label="Max size, MB">
                <input id="f-mb" type="number" min={1} value={f.maxMb} className={control} onChange={(e) => upd((x) => { x.maxMb = Math.max(1, Number(e.target.value) || 1); }, `mb-${f.id}`)} />
              </Labelled>
            </div>
          )}
        </Group>

        {link ? (
          <Group title="Choices">
            <p className="text-small text-fg">Come from {link.from} in Your school, so families only see what you&apos;ve set up there.</p>
            <button type="button" className={btn} onClick={() => select(link.to)}>Open {link.from}</button>
          </Group>
        ) : (
          <>
            {T.opts && <Options st={st} f={f} />}
            <Condition st={st} f={f} />
          </>
        )}

        {!link && <Group title="Field type">
          <div role="radiogroup" aria-label="Field type" className="grid grid-cols-3 gap-1">
            {PICKABLE.map((k) => {
              const X = FIELD_TYPES[k];
              return (
                <button key={k} type="button" role="radio" aria-checked={k === f.type}
                  onClick={() => upd((x) => {
                    if (FULL.includes(k) && !FULL.includes(x.type)) x.width = "full";
                    x.type = k;
                    if (X.opts && !x.options.length) x.options = defaultOptions(k);
                  })}
                  className={cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 rounded-container border px-1 text-center text-caption transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-focus",
                    k === f.type ? "border-accent bg-accent-soft text-fg" : "border-transparent text-fg-muted hover:bg-hover hover:text-fg",
                  )}>
                  <HugeiconsIcon icon={X.icon} className="size-4" aria-hidden />
                  {X.name}
                </button>
              );
            })}
          </div>
        </Group>}

        <Group title="Order">
          <MoveButtons what="field" onMove={(dir) => upd((x, all) => move(all, x, dir))} />
        </Group>

        <div className="flex flex-wrap gap-2 py-4">
          <button type="button" className={btn} disabled={!!link} onClick={() => duplicateField(st.id, f.id)}><HugeiconsIcon icon={Copy01Icon} className="size-4" aria-hidden /> Duplicate</button>
          <button type="button" className={cn(btnDanger, "disabled:cursor-not-allowed disabled:opacity-60")} disabled={!!link} onClick={() => deleteField(st.id, f.id)}>
            <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden /> Delete field
          </button>
          {link && <p className="w-full text-caption text-fg-muted">{linkedReason(f)}</p>}
        </div>
      </div>
    </>
  );
}

/* ---------------- campus ---------------- */

const coord = (v: string | undefined, max: number) => {
  if (!v?.trim()) return true;
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= max;
};
const vrValid = (vr?: string) => !vr?.trim() || /^https:\/\/\S+\.\S+/.test(vr.trim());

/** One gate: renamed in place, saved a moment after typing stops */
function CampusPanel({ c: saved }: { c: Campus }) {
  const { sync, select, notify, campuses, team } = useSetup();
  // Typing changes this copy, gates included; Save sends it
  const { draft: c, edit: upd, dirty } = useDraft(saved);
  const { saving, error, run } = useSaving();
  const people = team.filter((m) => m.campusId === c.id).length;
  const pinOk = coord(c.lat, 90) && coord(c.lng, 180) && !!c.lat?.trim() === !!c.lng?.trim();
  const ready = !!c.name.trim() && pinOk && vrValid(c.vr) && c.gates.every((g) => g.name.trim());
  const close = () => select({ kind: "campuses" });

  const save = () => run(async () => {
    const fields: CampusFields = { name: c.name, address: c.address, lat: c.lat, lng: c.lng, logoKey: c.logoKey, vr: c.vr };
    await updateCampus(c.id, fields);
    // Gates: the ones taken out go first (the server moves their guards and slots to another gate), then renames and new ones
    const gone = saved.gates.filter((g) => !c.gates.some((x) => x.id === g.id));
    for (const g of gone) await deleteGate(g.id);
    const gates: Gate[] = [];
    for (const g of c.gates) {
      if (g.id.startsWith("new-")) gates.push(await createGate(c.id, g.name.trim()));
      else {
        if (saved.gates.find((x) => x.id === g.id)?.name !== g.name) await renameGate(g.id, g.name.trim());
        gates.push(g);
      }
    }
    sync((d) => {
      d.campuses = d.campuses.map((x) => (x.id === c.id ? { ...c, gates } : x));
      const moved = new Set(gone.map((g) => g.id));
      d.team.forEach((m) => { if (m.gateId && moved.has(m.gateId)) m.gateId = gates[0]?.id; });
      d.campuses.find((x) => x.id === c.id)!.slots?.forEach((sl) => { if (moved.has(sl.gateId)) sl.gateId = gates[0]!.id; });
    });
    notify(`Saved ${c.name}`);
    close();
  });
  const removeCampus = () => run(async () => {
    await deleteCampus(c.id);
    sync((d) => { d.campuses = d.campuses.filter((x) => x.id !== c.id); });
    notify(`${saved.name || "Campus"} removed`);
    close();
  });

  return (
    <SheetForm title={saved.name || "Campus"} description="Campus" onSubmit={() => void save()} saving={saving} error={error}
      canSave={dirty && ready} why={dirty ? "Fix the highlighted fields" : "Change something to save"}
      danger={campuses.length > 1 && (
        <Button type="button" variant="destructive" size="lg" className="h-11" disabled={saving} title={people ? `${people} ${people === 1 ? "person works" : "people work"} here and will need a new campus` : undefined}
          onClick={() => void removeCampus()}>
          <HugeiconsIcon icon={Delete02Icon} /> Remove
        </Button>
      )}>
      <Group>
        <Labelled id="c-name" label="Name" error={!c.name.trim() ? "Enter a name for this campus" : undefined}>
          <input id="c-name" value={c.name} aria-invalid={!c.name.trim()} className={control} onChange={(e) => upd((x) => { x.name = e.target.value; })} />
        </Labelled>
      </Group>
      <CampusDetails c={c} upd={upd} />
      <Group title="Gates">
        <ul className="flex flex-col gap-2">
          {c.gates.map((g, i) => (
            <li key={g.id} className="flex items-center gap-2">
              <label htmlFor={`g-${g.id}`} className="sr-only">Gate {i + 1} name</label>
              <input id={`g-${g.id}`} value={g.name} aria-invalid={!g.name.trim() || undefined} className={control}
                onChange={(e) => upd((x) => { x.gates[i]!.name = e.target.value; })} />
              {c.gates.length > 1 && (
                <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label={`Remove ${g.name}`}
                  onClick={() => upd((x) => { x.gates = x.gates.filter((k) => k.id !== g.id); })}>
                  <HugeiconsIcon icon={Cancel01Icon} />
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" size="lg" className="h-11 self-start" onClick={() => upd((x) => { x.gates.push({ id: `new-${uid()}`, name: `Gate ${x.gates.length + 1}` }); })}>
          <HugeiconsIcon icon={PlusSignIcon} /> Add a gate
        </Button>
        <Hint>A gate taken out passes its guards and visit slots to another gate of the campus when you save.</Hint>
      </Group>
    </SheetForm>
  );
}

/** The campus as families see it: on the visit pass, the journey and the map pin on the visit message */
function CampusDetails({ c, upd }: { c: Campus; upd: (fn: (x: Campus) => void) => void }) {
  const latOk = coord(c.lat, 90);
  const lngOk = coord(c.lng, 180);
  const oneOnly = !!c.lat?.trim() !== !!c.lng?.trim();
  const pinned = latOk && lngOk && !oneOnly && !!c.lat?.trim();
  const vrOk = vrValid(c.vr);
  const gaps = campusGaps(c);
  return (
    <Group title="Details for families">
      <div className="flex gap-2 rounded-container bg-accent-soft px-3 py-3 text-small text-fg">
        <HugeiconsIcon icon={InformationCircleIcon} className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
        <p>
          Parents and guardians see these on their visit pass and in the admissions app. The address and map pin get them to the right gate on visit
          day, and the logo, photo and virtual tour help them picture the campus before they arrive.
          {gaps.length > 0 && <span className="mt-1 block text-fg-muted">Still to add: {gaps.join(", ")}.</span>}
        </p>
      </div>
      <Labelled id="c-address" label="Address">
        <textarea id="c-address" rows={3} value={c.address} placeholder="Street, area, city and PIN code"
          className={cn(control, "h-auto resize-y py-2")} onChange={(e) => upd((x) => { x.address = e.target.value; })} />
      </Labelled>
      <div className="flex flex-col">
        <p className="mb-1 text-small text-fg">Map pin at the main gate</p>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="c-lat" className="mb-1 block text-caption text-fg-muted">Latitude</label>
            <input id="c-lat" inputMode="decimal" value={c.lat ?? ""} placeholder="28.5355" aria-invalid={!latOk || (oneOnly && !c.lat?.trim()) || undefined}
              className={control} onChange={(e) => upd((x) => { x.lat = e.target.value.trim(); })} />
          </div>
          <div>
            <label htmlFor="c-lng" className="mb-1 block text-caption text-fg-muted">Longitude</label>
            <input id="c-lng" inputMode="decimal" value={c.lng ?? ""} placeholder="77.3910" aria-invalid={!lngOk || (oneOnly && !c.lng?.trim()) || undefined}
              className={control} onChange={(e) => upd((x) => { x.lng = e.target.value.trim(); })} />
          </div>
        </div>
        {!latOk || !lngOk ? (
          <p role="alert" className="mt-1 text-caption text-error">
            {!latOk ? "Latitude must be a number from -90 to 90." : "Longitude must be a number from -180 to 180."}
          </p>
        ) : oneOnly ? (
          <p role="alert" className="mt-1 text-caption text-error">Add both latitude and longitude, or clear both.</p>
        ) : pinned ? (
          <a href={`https://www.google.com/maps?q=${c.lat},${c.lng}`} target="_blank" rel="noreferrer" className={cn(btnGhost, "self-start text-accent")}>
            Check the pin on Google Maps <HugeiconsIcon icon={LinkSquare02Icon} className="size-4" aria-hidden />
          </a>
        ) : (
          <p className="mt-1 text-caption text-fg-muted">In Google Maps, right-click the gate and copy the two numbers shown.</p>
        )}
      </div>
      <ImagePick id="c-logo" label="Campus logo" hint="Square works best. PNG, JPG, SVG or WEBP, up to 2 MB." value={c.logo}
        upload={(file, onProgress) => uploadFile("campus_logo", file, onProgress)}
        onChange={(url, key = "") => upd((x) => { x.logo = url || undefined; x.logoKey = key; })} />
      <ImagePick id="c-image" label="Campus photo" wide hint={`Shown on the visit pass. A wide photo of the building, up to ${MAX_IMAGE_MB} MB.`} value={c.image}
        onChange={(v) => upd((x) => { x.image = v; })} />
      <Labelled id="c-vr" label="Virtual tour link" error={vrOk ? undefined : "Enter a full link that starts with https://"}>
        <input id="c-vr" type="url" inputMode="url" value={c.vr ?? ""} placeholder="https://" aria-invalid={!vrOk || undefined}
          className={control} onChange={(e) => upd((x) => { x.vr = e.target.value; })} />
      </Labelled>
      {vrOk && !c.vr?.trim() && <Hint>Families open it from &ldquo;Explore in 3D&rdquo; before their visit.</Hint>}
    </Group>
  );
}

export function Inspector() {
  const s = useSetup();
  const { sel, steps, campuses } = s;

  if (sel.kind === "step") {
    const st = steps.find((x) => x.id === sel.id);
    if (st) return <StepPanel st={st} />;
  }
  if (sel.kind === "section") {
    const r = findSection(s, sel.stepId, sel.id);
    if (r) return <SectionPanel st={r.step} sec={r.section} />;
  }
  if (sel.kind === "field") {
    const r = findField(s, sel.stepId, sel.id);
    if (r) return <FieldPanel st={r.step} sec={r.section} f={r.field} />;
  }
  if (sel.kind === "campus") {
    const c = campuses.find((x) => x.id === sel.id);
    if (c) return <CampusPanel key={c.id} c={c} />;
  }
  if (sel.kind === "payment") {
    const c = campuses.find((x) => x.id === sel.id);
    // Keyed by campus: the panel holds typed-but-unsaved values (secret key, re-entered account number)
    if (c) return <PaymentPanel key={c.id} c={c} />;
  }
  if (sel.kind === "grade") {
    const c = campuses.find((x) => x.id === sel.campusId);
    const g = c?.grades?.find((x) => x.id === sel.id);
    if (c && g) return <GradePanel key={g.id} c={c} g={g} />;
  }
  if (sel.kind === "email") {
    const st = s.steps.find((x) => x.id === sel.stepId);
    const t = st && emailsOf(st).find((x) => x.id === sel.id);
    if (st && t) return <EmailPanel key={t.id} step={st} t={t} />;
  }
  if (sel.kind === "brand") return <BrandPanel />;
  if (sel.kind === "slot") {
    const c = campuses.find((x) => x.id === sel.campusId);
    const slot = c?.slots?.find((x) => x.id === sel.id);
    if (c && slot) return <SlotPanel key={slot.id} c={c} slot={slot} />;
  }
  if (sel.kind === "feePlan") return <FeePlanPanel key={sel.id} id={sel.id} />;
  if (sel.kind === "campusBrand") return <CampusBrandPanel key={sel.id} campusId={sel.id} />;
  return (
    <div className="px-6 py-16 text-center">
      <p className="text-small text-fg-muted">
        {sel.kind === "campuses" ? "Select a campus to change its name, gates or the details families see."
          : sel.kind === "people" ? "Select a person to change their details."
          : sel.kind === "payments" ? "Select a campus to set how its families pay."
          : sel.kind === "years" ? "Select an academic year to change its dates or status."
          : sel.kind === "grades" ? "Select a grade to rename it, reorder it or turn it off."
          : sel.kind === "slots" ? "Select a slot to change its time, gate, places or hosts."
          : sel.kind === "branding" ? "Select a campus to give it its own look."
          : sel.kind === "fees" ? "Select a fee plan to change it, or Add fee plan."
          : sel.kind === "emails" ? "Select an email to change when it goes and what it says, or Branding to change how every email looks."
          : "Select a step, section or field to change it."}
      </p>
    </div>
  );
}
