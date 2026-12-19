"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { dragSource, useDropList } from "@/components/setup/dnd";
import { ownerName } from "@/components/setup/field-types";
import { btnGhost, iconBtn, inline } from "@/components/setup/ui";
import { cn } from "@/lib/utils";
import { allFields, ordered, uid, useSetup, type Selection, type Stage, type Step } from "@/store/setup.store";

export const blankStep = (stage: string): Step => ({
  id: uid(), stage, title: "New step", desc: "Describe what happens here", action: "New step", cta: "Continue",
  owner: "family", details: [], ready: [], enabled: true, skippable: false, requires: [], handledBy: [],
  sections: [{ id: uid(), title: "Details", repeat: null, fields: [] }],
});

function StageBlock({ stage, numbers }: { stage: Stage; numbers: Map<string, number> }) {
  const { steps, stages, sel, select, edit, notify } = useSetup();
  const mine = steps.filter((s) => s.stage === stage.id);
  const stepOf = (s: Selection) => (s.kind === "step" ? s.id : s.kind === "field" || s.kind === "section" ? s.stepId : null);
  const current = stepOf(sel);

  const drop = useDropList(["step"], (d, index) => {
    if (d.kind !== "step") return;
    edit((x) => {
      const st = x.steps.find((s) => s.id === d.id)!;
      const others = x.steps.filter((s) => s.stage === stage.id && s.id !== st.id);
      const before = mine.filter((s, i) => i < index && s.id !== st.id).length;
      st.stage = stage.id;
      x.steps = x.steps.filter((s) => s.id !== st.id);
      const anchor = others[before];
      const at = anchor ? x.steps.indexOf(anchor) : x.steps.findLastIndex((s) => s.stage === stage.id) + 1 || x.steps.length;
      x.steps.splice(at, 0, st);
    });
  });

  const addStep = () => {
    const st = blankStep(stage.id);
    edit((d) => {
      const last = d.steps.findLastIndex((s) => s.stage === stage.id);
      d.steps.splice(last + 1, 0, st);
    });
    select({ kind: "step", id: st.id });
  };

  const removeStage = () => {
    if (mine.some((s) => s.lock)) {
      notify(`${stage.label} holds ${mine.find((s) => s.lock)!.title}, which every journey needs. Move it to another stage first.`);
      return;
    }
    edit((d) => {
      d.stages = d.stages.filter((g) => g.id !== stage.id);
      const gone = new Set(mine.map((s) => s.id));
      d.steps = d.steps.filter((s) => !gone.has(s.id));
      d.steps.forEach((s) => { s.requires = s.requires.filter((r) => !gone.has(r)); });
    });
    if (current && mine.some((s) => s.id === current)) select({ kind: "step", id: "form" });
    notify(`Removed ${stage.label || "the stage"}${mine.length ? ` and its ${mine.length} ${mine.length === 1 ? "step" : "steps"}` : ""}.`, true);
  };

  return (
    <section aria-label={stage.label} className="group/stage mb-4">
      <div className="flex items-center gap-1 pr-1 pb-1 pl-2">
        <label htmlFor={`stage-${stage.id}`} className="sr-only">Stage name</label>
        <input id={`stage-${stage.id}`} value={stage.label} placeholder="Stage name"
          onChange={(e) => edit((d) => { d.stages.find((g) => g.id === stage.id)!.label = e.target.value; }, `stage-${stage.id}`)}
          className={cn(inline, "h-9 min-w-0 flex-1 px-2 text-small font-semibold text-fg-muted focus-visible:text-fg")} />
        {stages.length > 1 && (
          <button type="button" onClick={removeStage} aria-label={`Remove stage ${stage.label}`} title="Remove stage"
            className={cn(iconBtn, "opacity-0 group-hover/stage:opacity-100 focus-visible:opacity-100")}>
            <HugeiconsIcon icon={Delete02Icon} className="size-4" aria-hidden />
          </button>
        )}
      </div>

      {/* The spine: one line through the step numbers, in the order families see them */}
      <ol {...drop.zone(mine.length)}
        className="relative min-h-4 before:absolute before:top-6 before:bottom-6 before:left-6 before:w-px before:bg-line">
        {mine.map((s, i) => {
          const active = current === s.id;
          const n = allFields(s).filter((f) => f.type !== "note").length;
          return (
            <li key={s.id} {...drop.item(i)} className="relative">
              {drop.at === i && <DropLine />}
              <button
                type="button"
                {...dragSource({ kind: "step", id: s.id })}
                onClick={() => select({ kind: "step", id: s.id })}
                aria-current={active ? "step" : undefined}
                className={cn(
                  "relative flex min-h-11 w-full cursor-grab items-start gap-3 rounded-container px-2 py-2 text-left transition-colors duration-150 select-none hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus active:cursor-grabbing",
                  active && "bg-hover",
                )}
              >
                <span className={cn(
                  "relative z-10 grid size-8 shrink-0 place-items-center rounded-pill border text-caption font-semibold tabular-nums transition-colors duration-200",
                  active ? "border-action bg-action text-on-action" : "border-line bg-canvas text-fg-muted",
                )}>
                  {numbers.get(s.id)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col pt-1">
                  <span className={cn("truncate text-small font-semibold", s.enabled ? "text-fg" : "text-fg-muted line-through")}>{s.title || "Untitled step"}</span>
                  <span className="truncate text-caption text-fg-muted">
                    {s.enabled ? `${ownerName(s.owner)}, ${n} ${n === 1 ? "field" : "fields"}` : "Off, families skip it"}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
        {drop.at === mine.length && <li className="relative h-2"><DropLine /></li>}
      </ol>
      <button type="button" onClick={addStep} className={cn(btnGhost, "ml-2")}>
        <HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden />
        Add step
      </button>
    </section>
  );
}

/** Where a dragged item will land */
export function DropLine({ className }: { className?: string }) {
  return <span aria-hidden className={cn("pointer-events-none absolute -top-px right-2 left-2 z-20 h-0.5 rounded-pill bg-accent", className)} />;
}

export function Rail() {
  const { steps, stages, edit } = useSetup();
  const numbers = new Map(ordered({ stages, steps }).map((s, i) => [s.id, i + 1]));
  const live = steps.filter((s) => s.enabled).length;

  return (
    <nav aria-label="Journey" className="flex flex-col gap-6">
      <div>
        <div className="mb-2 flex items-baseline justify-between px-2">
          <h2 className="text-body font-semibold text-fg">Journey</h2>
          <span className="text-caption text-fg-muted">{live} of {steps.length} steps on</span>
        </div>
        {stages.map((g) => <StageBlock key={g.id} stage={g} numbers={numbers} />)}
        <button type="button" onClick={() => edit((d) => { d.stages.push({ id: uid(), label: "New stage" }); })} className={cn(btnGhost, "ml-2")}>
          <HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden />
          Add stage
        </button>
      </div>

    </nav>
  );
}
