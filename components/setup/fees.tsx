"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, Invoice01Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Chip, DataTable, Who } from "@/components/setup/data-table";
import { SheetForm } from "@/components/setup/sheet-form";
import { Button } from "@/components/ui/button";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group, Hint } from "@/components/setup/inspector";
import { Bone, btn, control, iconBtn, Segmented } from "@/components/setup/ui";
import { cn } from "@/lib/utils";
import {
  deletePlan, feeOptions, listPlans, pagePlans, planTotal, rupees, savePlan, yearly,
  type FeeItem, type FeeOptions, type FeePlan, type PlanKind,
} from "@/services/fee.service";
import { useSetup } from "@/store/setup.store";

// Fee plans, as in Keyed's finance/admissions: what a family pays at the registration fee and at the
// admission fee, per campus, academic year and grades (arrivee_fee_plan + arrivee_fee_item).

const card = "rounded-container border border-line bg-surface";
const star = <span className="text-error"> *</span>;
const KIND_HINT: Record<PlanKind, string> = {
  registration: "Paid in full once the application is submitted.",
  admission: "Paid in full when the family accepts the offer.",
};

type Fees = { plans?: FeePlan[]; options?: FeeOptions; error?: string; loading?: boolean; load: () => Promise<void>; put: (p: FeePlan) => void; drop: (id: string) => void };

const useFees = create<Fees>((set, get) => ({
  load: async () => {
    if (get().loading) return;
    set({ error: undefined, loading: true });
    try {
      const [plans, options] = await Promise.all([listPlans(), feeOptions()]);
      set({ plans, options, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
    }
  },
  put: (p) => set((s) => ({ plans: s.plans?.some((x) => x.id === p.id) ? s.plans.map((x) => (x.id === p.id ? p : x)) : [...(s.plans ?? []), p] })),
  drop: (id) => set((s) => ({ plans: s.plans?.filter((x) => x.id !== id) })),
}));

/** The fee plans and form choices, loaded once for the whole builder */
export const useFeePlans = () => {
  const fees = useFees();
  // Once: not again while a load is running, after it failed (Try again does that) or once plans are in
  const needed = !fees.plans && !fees.error && !fees.loading;
  useEffect(() => { if (needed) void useFees.getState().load(); }, [needed]);
  return fees;
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Every fee plan as one searchable, paged list, filtered by fee and campus; a row opens the plan */
export function Fees() {
  const { campuses, sel, select, notify } = useSetup();
  // The settings panel edits plans from this store; the list re-asks the server whenever one is saved
  const { plans, options } = useFeePlans();
  const [kind, setKind] = useState("");
  const [campus, setCampus] = useState("");
  const filter = "h-11 rounded-pill border border-line bg-surface px-4 text-small text-fg outline-none transition-colors duration-150 hover:border-fg-muted focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent";

  return (
    <DataTable<FeePlan>
      title="Admission fees"
      sub="Registration and admission fee plans for each campus, academic year and set of grades."
      add={{ label: "Add fee plan", icon: PlusSignIcon, onClick: () => select({ kind: "feePlan", id: "new" }), disabled: campuses.length ? undefined : "Add a campus first, under Campuses and gates." }}
      toolbar={
        <>
          <select aria-label="Fee" value={kind} onChange={(e) => setKind(e.target.value)} className={filter}>
            <option value="">All fees</option>
            {options?.kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
          {campuses.length > 1 && (
            <select aria-label="Campus" value={campus} onChange={(e) => setCampus(e.target.value)} className={filter}>
              <option value="">All campuses</option>
              {campuses.map((c) => <option key={c.id} value={c.id}>{c.name || "Unnamed campus"}</option>)}
            </select>
          )}
        </>
      }
      queryKey={["fee-plans"]}
      version={JSON.stringify(plans)}
      filters={{ ...(kind && { kind }), ...(campus && { campus }) }}
      fetchPage={pagePlans}
      rowKey={(p) => p.id}
      onOpen={(p) => select({ kind: "feePlan", id: p.id })}
      isOpen={(p) => sel.kind === "feePlan" && sel.id === p.id}
      onDeleteRows={async (rows) => {
        // One at a time: the first the server refuses stops it and says why
        for (const p of rows) {
          await deletePlan(p.id);
          useFees.getState().drop(p.id);
        }
        notify(`Removed ${rows.length} fee ${rows.length === 1 ? "plan" : "plans"}`);
      }}
      noun={["plan", "plans"]}
      search="Search by campus, year or note"
      empty={{ icon: Invoice01Icon, title: "No fee plans yet", body: "Families have nothing to pay until a campus has a registration fee plan." }}
      columns={[
        { key: "plan", label: "Plan", cell: (p) => <Who icon={Invoice01Icon} name={p.campusName || "Unnamed campus"} sub={p.yearName || "No year"} /> },
        { key: "kind", label: "Fee", cell: (p) => <Chip tone={p.kind === "registration" ? "accent" : "success"}>{p.kind === "registration" ? "Registration" : "Admission"}</Chip> },
        { key: "grades", label: "Grades", hideBelow: "md", cell: (p) => <span className="line-clamp-2 text-fg">{p.gradeNames.length ? p.gradeNames.join(", ") : <span className="text-fg-muted">Every grade</span>}</span> },
        { key: "lines", label: "Lines", hideBelow: "lg", num: true, cell: (p) => <span className="text-fg-muted">{p.items.length}</span> },
        { key: "total", label: "Total", num: true, cell: (p) => <span className="font-semibold whitespace-nowrap text-fg">{rupees(planTotal(p))}</span> },
        { key: "updated", label: "Updated", hideBelow: "lg", cell: (p) => <span className="whitespace-nowrap text-fg-muted">{day(p.updatedAt)}</span> },
      ]}
    />
  );
}

/** The campus's grades as checkboxes; none ticked = every grade without a plan of its own */
function Grades({ grades, value, onChange }: { grades: { id: string; name: string }[]; value: string[]; onChange: (ids: string[]) => void }) {
  const all = grades.length > 0 && grades.every((g) => value.includes(g.id));
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-small text-fg">Grades</legend>
      {grades.length ? (
        <>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-container px-2 hover:bg-hover">
            <input type="checkbox" className="size-4 accent-accent" checked={all} onChange={() => onChange(all ? [] : grades.map((g) => g.id))} />
            <span className="text-small font-semibold text-fg">Select all</span>
          </label>
          {grades.map((g) => {
            const on = value.includes(g.id);
            return (
              <label key={g.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-container px-2 hover:bg-hover">
                <input type="checkbox" className="size-4 accent-accent" checked={on} onChange={() => onChange(on ? value.filter((id) => id !== g.id) : [...value, g.id])} />
                <span className="text-small text-fg">{g.name}</span>
              </label>
            );
          })}
        </>
      ) : <p className="text-small text-fg-muted">This campus has no grades yet. Add them under Grades.</p>}
      <p className="text-caption text-fg-muted">
        {value.length ? `${value.length} of ${grades.length} ${grades.length === 1 ? "grade" : "grades"} chosen.` : "None ticked: the plan covers every grade that has no plan of its own."}
      </p>
    </fieldset>
  );
}

const blankItem = (): FeeItem => ({ feeType: "", label: "", amount: "", frequency: "one_time", optional: false, refundable: false });

/** Add (id "new") or edit one plan: the fee, who it's for, its lines and notes */
export function FeePlanPanel({ id }: { id: string }) {
  const { plans } = useFeePlans();
  const plan = plans?.find((p) => p.id === id);
  if (id !== "new" && !plans) return <div className="flex flex-col gap-3 p-4" aria-busy="true"><Bone className="h-8" /><Bone className="h-40" /></div>;
  if (id !== "new" && !plan) return <p className="px-6 py-16 text-center text-small text-fg-muted">This fee plan no longer exists. Pick another from the list.</p>;
  return <PlanForm plan={plan} />;
}

function PlanForm({ plan }: { plan?: FeePlan }) {
  const { campuses, select, notify } = useSetup();
  const { options, put, drop } = useFees();
  const first = campuses[0];
  const [form, setForm] = useState(() => ({
    kind: plan?.kind ?? ("registration" as PlanKind), campusId: plan?.campusId ?? first?.id ?? "", yearId: plan?.yearId ?? first?.years?.[0]?.id ?? "",
    gradeIds: plan?.gradeIds ?? [], terms: plan?.terms ?? 3, notes: plan?.notes ?? "", items: plan?.items.length ? plan.items : [blankItem()],
  }));
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string>();

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const setItem = (index: number, patch: Partial<FeeItem>) => set({ items: form.items.map((it, i) => (i === index ? { ...it, ...patch } : it)) });
  const campus = campuses.find((c) => c.id === form.campusId);
  // A fee type that belongs to the other kind of plan can't be picked here
  const feeTypes = (options?.feeTypes ?? []).filter((t) => !t.onlyIn || t.onlyIn === form.kind);
  const missing = !form.campusId ? "Choose a campus" : !form.yearId ? "Choose an academic year"
    : form.items.some((i) => !i.feeType || !(Number(i.amount) > 0)) ? "Every line needs a fee type and an amount above 0" : undefined;

  const save = async () => {
    if (missing) return;
    setSaving(true);
    setError(undefined);
    try {
      const saved = await savePlan({ ...form, id: plan?.id });
      put(saved);
      notify(plan ? "Fee plan saved" : "Fee plan added");
      select({ kind: "fees" });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!plan) return;
    setRemoving(true);
    try {
      await deletePlan(plan.id);
      drop(plan.id);
      select({ kind: "fees" });
      notify("Fee plan removed");
    } catch (e) {
      setError((e as Error).message);
      setRemoving(false);
    }
  };

  return (
    <SheetForm title={plan ? `${plan.campusName}, ${plan.yearName}` : "Add a fee plan"} description={plan ? "Fee plan" : "What a family pays at one fee"}
      onSubmit={() => void save()} submitLabel={plan ? "Save changes" : "Add fee plan"} saving={saving} error={error} canSave={!missing} why={missing}
      danger={plan && (
        <Button type="button" variant="destructive" size="lg" className="h-11" disabled={removing} onClick={() => void remove()}>
          <HugeiconsIcon icon={Delete02Icon} /> {removing ? "Removing…" : "Remove"}
        </Button>
      )}>
        <Group title="Fee">
          <Segmented label="Fee" value={form.kind}
            // The lines' fee types depend on the kind, so it's fixed once the plan exists
            options={(options?.kinds ?? []).map((k) => ({ value: k.value as PlanKind, label: k.label, disabled: plan ? "The fee can't change once the plan is added" : undefined }))}
            onChange={(kind) => set({ kind, items: form.items.map((i) => ({ ...i, feeType: "" })) })} />
          <Hint>{KIND_HINT[form.kind]}</Hint>
        </Group>

        <Group title="Who it's for">
          <Labelled id="fp-campus" label={<>Campus{star}</>}>
            <Select id="fp-campus" value={form.campusId}
              onChange={(e) => { const c = campuses.find((x) => x.id === e.target.value); set({ campusId: e.target.value, yearId: c?.years?.[0]?.id ?? "", gradeIds: [] }); }}>
              {campuses.map((c) => <option key={c.id} value={c.id}>{c.name || "Unnamed campus"}</option>)}
            </Select>
          </Labelled>
          <Labelled id="fp-year" label={<>Academic year{star}</>} error={campus && !campus.years?.length ? "This campus has no academic years. Add one under Academic years." : undefined}>
            <Select id="fp-year" value={form.yearId} onChange={(e) => set({ yearId: e.target.value })}>
              {!form.yearId && <option value="">Choose a year</option>}
              {campus?.years?.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
            </Select>
          </Labelled>
          <Grades grades={campus?.grades ?? []} value={form.gradeIds} onChange={(gradeIds) => set({ gradeIds })} />
        </Group>

        <Group title="Fee lines">
          <ul className="flex flex-col gap-3">
            {form.items.map((item, i) => (
              <li key={i} className={cn(card, "flex flex-col gap-3 p-3")}>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Select aria-label={`Line ${i + 1} fee type`} value={item.feeType} onChange={(e) => setItem(i, { feeType: e.target.value })}>
                      <option value="">Fee type</option>
                      {feeTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </Select>
                  </div>
                  {form.items.length > 1 && (
                    <button type="button" className={iconBtn} aria-label={`Remove line ${i + 1}`} onClick={() => set({ items: form.items.filter((_, j) => j !== i) })}>
                      <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden />
                    </button>
                  )}
                </div>
                <input aria-label={`Line ${i + 1} name`} value={item.label} onChange={(e) => setItem(i, { label: e.target.value })}
                  placeholder="Name the family sees (optional)" className={control} />
                <div className="grid grid-cols-2 gap-2">
                  <input aria-label={`Line ${i + 1} amount`} type="number" min={0} step="0.01" inputMode="decimal" value={item.amount}
                    onChange={(e) => setItem(i, { amount: e.target.value })} placeholder="Amount" className={control} />
                  <Select aria-label={`Line ${i + 1} how often`} value={item.frequency} onChange={(e) => setItem(i, { frequency: e.target.value })}>
                    {options?.frequencies.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </Select>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 text-small text-fg">
                  <label className="flex min-h-11 cursor-pointer items-center gap-2">
                    <input type="checkbox" className="size-4 accent-accent" checked={item.optional} onChange={(e) => setItem(i, { optional: e.target.checked })} />Optional
                  </label>
                  <label className="flex min-h-11 cursor-pointer items-center gap-2">
                    <input type="checkbox" className="size-4 accent-accent" checked={item.refundable} onChange={(e) => setItem(i, { refundable: e.target.checked })} />Refundable
                  </label>
                  <span className="ml-auto text-fg-muted tabular-nums">{rupees(yearly(item, form.terms))} a year</span>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className={btn} onClick={() => set({ items: [...form.items, blankItem()] })}><HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden />Add line</button>
        </Group>

        <Group title="More">
          {form.items.some((i) => i.frequency === "term") && (
            <>
              <Labelled id="fp-terms" label="Terms a year">
                <input id="fp-terms" type="number" min={1} max={4} value={form.terms} className={control}
                  onChange={(e) => set({ terms: Math.min(4, Math.max(1, Number(e.target.value) || 3)) })} />
              </Labelled>
              <Hint>Per-term lines are multiplied by this to get the yearly amount.</Hint>
            </>
          )}
          <Labelled id="fp-notes" label="Notes">
            <textarea id="fp-notes" rows={3} value={form.notes} onChange={(e) => set({ notes: e.target.value })} className={cn(control, "h-auto py-2")} />
          </Labelled>
        </Group>

        <div className={cn(card, "my-4 flex items-center justify-between px-4 py-3")}>
          <span className="text-small text-fg-muted">The family pays</span>
          <span className="text-h3 font-semibold text-fg tabular-nums">{rupees(planTotal(form))}</span>
        </div>

    </SheetForm>
  );
}
