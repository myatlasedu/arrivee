"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, MortarboardIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { Button } from "@/components/ui/button";
import { useDraft, useSaving } from "@/hooks/use-draft";
import { Chip, DataTable, Two, Who } from "@/components/setup/data-table";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group, Hint, MoveButtons } from "@/components/setup/inspector";
import { btn, control, SwitchRow } from "@/components/setup/ui";
import { cn } from "@/lib/utils";
import { createGrade, deleteGrade, pageGrades, reorderGrades, updateGrade } from "@/services/grade.service";
import { DEFAULT_GRADES, gradeErrors, move, STAGES, useSetup, type Campus, type CambridgeStage, type Grade } from "@/store/setup.store";

// The grades each campus admits, after keyed-backend schools.Grade (name, order, is_active)
// and admission CAMPUS_GRADES / GRADE_LABEL / GRADE_STAGE.

const star = <span className="text-error"> *</span>;
/** The standard stage for a known grade name */
const stageOf = (name: string) => DEFAULT_GRADES.find((g) => g.name.toLowerCase() === name.trim().toLowerCase())?.stage;

function AddGrade({ onDone }: { onDone: () => void }) {
  const { campuses, sync, notify } = useSetup();
  const [campusId, setCampusId] = useState(campuses[0]?.id ?? "");
  const [v, setV] = useState({ name: "", label: "", stage: "Primary" as CambridgeStage, active: true });
  const [tried, setTried] = useState(false);
  const { saving, error, run } = useSaving();
  const campus = campuses.find((c) => c.id === campusId);
  const errors = gradeErrors(campus, v);
  const show = (k: keyof typeof errors) => (tried ? errors[k] : undefined);

  const submit = () => {
    setTried(true);
    if (Object.keys(errors).length) return;
    void run(async () => {
      const grade = await createGrade(campusId, v);
      sync((d) => { const c = d.campuses.find((x) => x.id === campusId)!; c.grades = [...(c.grades ?? []), grade]; });
      notify(`Added ${grade.name} to ${campus!.name || "the campus"}`);
      onDone();
    });
  };

  return (
    <SheetForm title="Add a grade" description="New grades go at the end of the campus's list." onSubmit={submit} submitLabel="Add grade" saving={saving} error={error}>
      <Group title="Grade">
        <Labelled id="g-campus" label={<>Campus{star}</>} error={show("campus")}>
          <Select id="g-campus" value={campusId} onChange={(e) => setCampusId(e.target.value)} aria-invalid={!!show("campus")}>
            {campuses.map((c) => <option key={c.id} value={c.id}>{c.name || "Unnamed campus"}</option>)}
          </Select>
        </Labelled>
        <Labelled id="g-name" label={<>Grade{star}</>} error={show("name")}>
          <input id="g-name" value={v.name} placeholder="Year 3" autoComplete="off" aria-invalid={!!show("name")} className={control}
            onChange={(e) => setV({ ...v, name: e.target.value, stage: stageOf(e.target.value) ?? v.stage })} />
        </Labelled>
        <Labelled id="g-label" label="Shown to families as">
          <input id="g-label" value={v.label} placeholder={v.name.trim() || "e.g. NIDO (12 to 18 months)"} autoComplete="off" className={control}
            onChange={(e) => setV({ ...v, label: e.target.value })} />
        </Labelled>
        <Labelled id="g-stage" label={<>Cambridge stage{star}</>}>
          <Select id="g-stage" value={v.stage} onChange={(e) => setV({ ...v, stage: e.target.value as CambridgeStage })}>
            {STAGES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Labelled>
        <SwitchRow title="Active" sub="Families can choose this grade when they apply" checked={v.active} onChange={(active) => setV({ ...v, active })} />
      </Group>
    </SheetForm>
  );
}

export function Grades() {
  const { campuses, sel, select, sync, notify } = useSetup();
  const [adding, setAdding] = useState(false);
  const [addingTo, setAddingTo] = useState<string>();
  const addStandard = async (c: Campus) => {
    setAddingTo(c.id);
    try {
      // One at a time, so they keep their order
      for (const standard of DEFAULT_GRADES) {
        const grade = await createGrade(c.id, { ...standard, active: true });
        sync((d) => { const x = d.campuses.find((k) => k.id === c.id)!; x.grades = [...(x.grades ?? []), grade]; });
      }
      notify(`Added ${DEFAULT_GRADES.length} standard grades to ${c.name || "the campus"}. Turn off the ones it doesn't admit`);
    } catch (error) {
      notify(`Stopped adding grades: ${(error as Error).message}`);
    } finally {
      setAddingTo(undefined);
    }
  };
  const bare = campuses.filter((c) => c.grades && !c.grades.length);
  const campusOf = (id: string) => campuses.find((c) => c.id === id);
  // Its place in its campus's list, which is the order families see
  const position = (r: Row) => (campusOf(r.campusId)?.grades?.findIndex((g) => g.id === r.grade.id) ?? -1) + 1;
  type Row = { campusId: string; grade: Grade };

  return (
    <DataTable<Row>
      title="Grades"
      sub="Set the grades each campus admits. Families see only the active grades of the campus they pick, in this order."
      add={{ label: "Add a grade", icon: PlusSignIcon, onClick: () => setAdding(true), disabled: campuses.length ? undefined : "Add a campus first, under Campuses and gates." }}
      before={
        <>
          {bare.map((c) => (
            <div key={c.id} role="status" className="flex flex-wrap items-center gap-3 rounded-container bg-warn-soft px-4 py-3">
              <p className="min-w-0 flex-1 text-small text-warn">{c.name || "This campus"} has no grades yet, so families can&apos;t choose what they&apos;re applying for.</p>
              <button type="button" disabled={!!addingTo} className={cn(btn, "disabled:cursor-wait")} onClick={() => void addStandard(c)}>
                <HugeiconsIcon icon={MortarboardIcon} className="size-4" aria-hidden /> {addingTo === c.id ? "Adding grades…" : "Add the standard grades"}
              </button>
            </div>
          ))}
          <Drawer open={adding} onClose={() => setAdding(false)}>{adding && <AddGrade onDone={() => setAdding(false)} />}</Drawer>
        </>
      }
      queryKey={["grades"]}
      version={JSON.stringify(campuses.map((c) => c.grades))}
      fetchPage={pageGrades}
      rowKey={(r) => r.grade.id}
      onOpen={(r) => select({ kind: "grade", campusId: r.campusId, id: r.grade.id })}
      isOpen={(r) => sel.kind === "grade" && sel.id === r.grade.id}
      onDeleteRows={async (rows) => {
        // One at a time: the first the server refuses stops it and says why
        for (const r of rows) {
          await deleteGrade(r.grade.id);
          sync((d) => { const c = d.campuses.find((x) => x.id === r.campusId); if (c) c.grades = c.grades?.filter((x) => x.id !== r.grade.id); });
        }
        notify(`Deleted ${rows.length} ${rows.length === 1 ? "grade" : "grades"}`);
      }}
      noun={["grade", "grades"]}
      search="Search by grade, label or campus"
      empty={{ icon: MortarboardIcon, title: "No grades yet", body: "Add the grades each campus admits, or start from the standard list." }}
      columns={[
        { key: "grade", label: "Grade", cell: (r) => <Who icon={MortarboardIcon} name={r.grade.name} sub={r.grade.label && r.grade.label !== r.grade.name ? r.grade.label : undefined} /> },
        { key: "campus", label: "Campus", hideBelow: "sm", cell: (r) => <Two top={campusOf(r.campusId)?.name || "Unnamed campus"} sub={position(r) ? `Shown ${ordinal(position(r))}` : undefined} /> },
        { key: "stage", label: "Stage", hideBelow: "md", cell: (r) => <Chip tone="accent">{r.grade.stage}</Chip> },
        { key: "on", label: "Status", cell: (r) => <Chip tone={r.grade.active ? "success" : "neutral"}>{r.grade.active ? "Admitting" : "Off"}</Chip> },
      ]}
    />
  );
}

const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

/** Settings for one grade */
export function GradePanel({ c, g: saved }: { c: Campus; g: Grade }) {
  const { sync, select, notify } = useSetup();
  const { draft: g, patch, dirty } = useDraft(saved);
  const { saving, error, run } = useSaving();
  const errors = gradeErrors(c, g, g.id);
  const close = () => select({ kind: "grades" });

  const save = () => run(async () => {
    await updateGrade(g.id, c.id, g);
    sync((d) => { Object.assign(d.campuses.find((x) => x.id === c.id)!.grades!.find((x) => x.id === g.id)!, g); });
    notify(`Saved ${g.name}`);
    close();
  });
  // The order is its own action: it moves the grade straight away
  const moveGrade = async (dir: -1 | 1) => {
    const reordered = [...(c.grades ?? [])];
    move(reordered, reordered.find((x) => x.id === g.id)!, dir);
    try {
      await reorderGrades(c.id, reordered.map((x) => x.id));
      sync((d) => { d.campuses.find((x) => x.id === c.id)!.grades = reordered; });
    } catch (e) {
      notify(`Not moved: ${(e as Error).message}`);
    }
  };
  const remove = () => run(async () => {
    await deleteGrade(g.id);
    sync((d) => { const x = d.campuses.find((k) => k.id === c.id)!; x.grades = x.grades!.filter((k) => k.id !== g.id); });
    notify(`Deleted ${saved.name}`);
    close();
  });

  return (
    <SheetForm title={saved.name || "Grade"} description={c.name || "Campus"} onSubmit={() => void save()} saving={saving} error={error}
      canSave={dirty && !Object.keys(errors).length} why={dirty ? "Fix the highlighted fields" : "Change something to save"}
      danger={<Button type="button" variant="destructive" size="lg" className="h-11" disabled={saving} onClick={() => void remove()}><HugeiconsIcon icon={Delete02Icon} /> Delete</Button>}>
      <Group title="Grade">
        <Labelled id="ge-name" label={<>Grade{star}</>} error={errors.name}>
          <input id="ge-name" value={g.name} autoComplete="off" aria-invalid={!!errors.name} className={control} onChange={(e) => patch({ name: e.target.value })} />
        </Labelled>
        <Labelled id="ge-label" label="Shown to families as">
          <input id="ge-label" value={g.label} placeholder={g.name} autoComplete="off" className={control} onChange={(e) => patch({ label: e.target.value })} />
        </Labelled>
        <Hint>Add an age guide for early years, like NIDO (12 to 18 months). Leave blank to show the grade.</Hint>
        <Labelled id="ge-stage" label={<>Cambridge stage{star}</>}>
          <Select id="ge-stage" value={g.stage} onChange={(e) => patch({ stage: e.target.value as CambridgeStage })}>
            {STAGES.map((s) => <option key={s}>{s}</option>)}
          </Select>
        </Labelled>
        <Hint>Early Years grades skip the aptitude test.</Hint>
        <SwitchRow title="Active" sub="Families can choose this grade when they apply" checked={g.active} onChange={(active) => patch({ active })} />
      </Group>
      <Group title="Order">
        <p className="text-sm text-muted-foreground">Families see the grades in this order. Moving saves straight away.</p>
        <MoveButtons what={saved.name} onMove={(dir) => void moveGrade(dir)} />
      </Group>
    </SheetForm>
  );
}
