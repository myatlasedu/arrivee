"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Menu01Icon, MoreHorizontalIcon, Redo02Icon, Refresh01Icon, SentIcon, Undo02Icon } from "@hugeicons/core-free-icons";
import { Canvas, deleteField, duplicateField, OpenSettings } from "@/components/setup/canvas";
import { Inspector } from "@/components/setup/inspector";
import { Preview } from "@/components/setup/preview";
import { Rail } from "@/components/setup/rail";
import { Drawer } from "@/components/setup/sheet-form";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SheetTitle } from "@/components/ui/sheet";
import { LoadProblem } from "@/components/setup/shell";
import { Bone, btnSolid, iconBtn, inline, useMounted } from "@/components/setup/ui";
import type { ApiError } from "@/lib/http";
import { buildTemplate, TEMPLATES } from "@/lib/journey-templates";
import { cn } from "@/lib/utils";
import { useAutoSave } from "@/hooks/use-auto-save";
import { loadJourney, publishJourney, saveJourney, type JourneyState } from "@/services/journey.service";
import { useQueryClient } from "@tanstack/react-query";
import { loadSchool } from "@/services/school.service";
import { useSetup } from "@/store/setup.store";

function Loading() {
  return (
    <div aria-busy aria-label="Loading the builder" className="grid flex-1 gap-6 p-6 lg:grid-cols-4">
      <Bone className="h-96" />
      <Bone className="h-96 lg:col-span-2" />
      <Bone className="hidden h-96 lg:block" />
    </div>
  );
}

/** Build / Preview, with a pill that slides to the chosen one */
function ModeSwitch() {
  const { mode, setMode } = useSetup();
  return (
    <div role="radiogroup" aria-label="Mode" className="relative grid grid-cols-2 rounded-pill border border-line bg-surface p-1">
      <span aria-hidden className={cn("absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-pill bg-action transition-transform duration-300 ease-out", mode === "preview" && "translate-x-full")} />
      {(["build", "preview"] as const).map((m) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
          className={cn("relative h-9 rounded-pill px-4 text-small font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:px-6",
            mode === m ? "text-on-action" : "text-fg-muted hover:text-fg")}>
          {m === "build" ? "Build" : "Preview"}
        </button>
      ))}
    </div>
  );
}

/**
 * The builder's header, in three parts: the journey's name with where it stands for families, Build or Preview,
 * then Undo, Redo, a menu with the template and Reset, and Publish. It saves the journey a moment after each change.
 */
function JourneyBar({ initial, onRail, applyTemplate }: { initial: JourneyState; onRail?: () => void; applyTemplate: (id: string | undefined, reset?: boolean) => void }) {
  const { name, template, stages, steps, past, future, undo, redo, edit, notify } = useSetup();
  const [state, setState] = useState(initial);
  const [publishing, setPublishing] = useState(false);
  useAutoSave({ name, template, stages, steps }, async (j) => setState(await saveJourney(j)), true);
  const chosen = template ?? "standard";

  const publish = async () => {
    setPublishing(true);
    try {
      // Save what's on screen first, so families get exactly this
      await saveJourney({ name, template, stages, steps });
      const next = await publishJourney();
      setState(next);
      notify(`Published version ${next.published?.number}. Families who start now get this journey`);
    } catch (error) {
      notify(`Not published: ${(error as Error).message}`);
    } finally {
      setPublishing(false);
    }
  };

  const live = !!state.published && !state.unpublishedChanges;
  const status = !state.published ? "Not published yet" : state.unpublishedChanges ? `Changes since version ${state.published.number}` : `Version ${state.published.number} is live`;

  return (
    <>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {onRail && (
          <button type="button" onClick={onRail} aria-label="Show journey steps" className={cn(iconBtn, "md:hidden")}>
            <HugeiconsIcon icon={Menu01Icon} className="size-5" aria-hidden />
          </button>
        )}
        <div className="flex min-w-0 flex-col max-sm:hidden">
          <label htmlFor="journey-name" className="sr-only">Journey name</label>
          <input id="journey-name" value={name} onChange={(e) => edit((d) => { d.name = e.target.value; }, "journey-name")}
            className={cn(inline, "-ml-2 h-7 w-64 max-w-full min-w-0 px-2 text-small font-semibold text-fg")} />
          <span className="truncate text-caption text-fg-muted" aria-live="polite">{status}</span>
        </div>
      </div>

      <ModeSwitch />

      <div className="flex flex-1 items-center justify-end gap-1">
        <button type="button" onClick={undo} disabled={!past.length} aria-label="Undo" title="Undo (Ctrl+Z)" className={iconBtn}>
          <HugeiconsIcon icon={Undo02Icon} className="size-5" aria-hidden />
        </button>
        <button type="button" onClick={redo} disabled={!future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)" className={cn(iconBtn, "max-sm:hidden")}>
          <HugeiconsIcon icon={Redo02Icon} className="size-5" aria-hidden />
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger render={<button type="button" aria-label="Template and more" className={iconBtn} />}>
            <HugeiconsIcon icon={MoreHorizontalIcon} className="size-5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Template</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={chosen} onValueChange={(id) => id !== chosen && applyTemplate(id)}>
                {TEMPLATES.map((t) => <DropdownMenuRadioItem key={t.id} value={t.id}>{t.name}</DropdownMenuRadioItem>)}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" onClick={() => applyTemplate(template, true)}>
                <HugeiconsIcon icon={Refresh01Icon} /> Start the template again
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <button type="button" onClick={() => void publish()} disabled={publishing || live}
          title={live ? "Families already have this version" : "Families who start from now on get this journey"} className={cn(btnSolid, "ml-1")}>
          <HugeiconsIcon icon={SentIcon} className="size-4" aria-hidden /><span className="max-sm:hidden">{publishing ? "Publishing…" : "Publish"}</span>
        </button>
      </div>
    </>
  );
}

export function Builder() {
  const mounted = useMounted();
  const s = useSetup();
  const { school, mode, edit, notify, select } = s;
  const [drawer, setDrawer] = useState<"rail" | "insp" | null>(null);
  // The school, campuses and team come from the server each time the builder opens
  const [loadError, setLoadError] = useState<ApiError>();
  const [loaded, setLoaded] = useState(false);
  const [journey, setJourney] = useState<JourneyState>();
  const qc = useQueryClient();
  const load = () => loadSchool(qc).then(loadJourney).then((j) => { setJourney(j); setLoaded(true); }, (error: ApiError) => setLoadError(error));
  const retry = () => { setLoadError(undefined); void load(); };
  // Once, when the builder opens; a selection left from another set-up page gives way to the first step
  useEffect(() => {
    const st = useSetup.getState();
    if (!["step", "section", "field"].includes(st.sel.kind)) st.select({ kind: "step", id: "form" });
    void load();
  }, []);

  // On a phone the steps rail is a drawer: picking something closes it. Settings open only from the settings button.
  useEffect(
    () =>
      useSetup.subscribe((st, prev) => {
        if (st.sel !== prev.sel && window.matchMedia("(max-width: 47.99rem)").matches) setDrawer((d) => (d === "rail" ? null : d));
      }),
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = !!t.closest("input,textarea,select,[contenteditable]");
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      const st = useSetup.getState();
      if (mod && k === "z" && !typing) { e.preventDefault(); if (e.shiftKey) st.redo(); else st.undo(); return; }
      if (mod && k === "y" && !typing) { e.preventDefault(); st.redo(); return; }
      if (mod && k === "d" && st.sel.kind === "field" && st.mode === "build") { e.preventDefault(); duplicateField(st.sel.stepId, st.sel.id); return; }
      if (typing) return;
      if ((e.key === "Delete" || e.key === "Backspace") && st.sel.kind === "field" && st.mode === "build") { e.preventDefault(); deleteField(st.sel.stepId, st.sel.id); return; }
      if (e.key === "Escape") {
        setDrawer(null);
        if (st.sel.kind === "field" || st.sel.kind === "section") st.select({ kind: "step", id: st.sel.stepId });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /** Replaces the journey with a template's; Undo brings the old one back */
  const applyTemplate = (id: string | undefined, reset = false) => {
    let name = "";
    edit((d) => {
      const t = buildTemplate(id, d.school?.name ?? "the school", d.campuses.map((c) => c.name));
      name = t.template.name;
      d.template = t.template.id;
      d.stages = t.stages;
      d.steps = t.steps;
    });
    select({ kind: "step", id: "form" });
    notify(reset ? `Reset to ${name}` : `Switched to ${name}`, true);
  };

  const ready = mounted && loaded && !!school;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <header className="z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-canvas px-2 sm:gap-4 sm:px-4">
        {ready && journey && (
          <JourneyBar initial={journey} applyTemplate={applyTemplate}
            onRail={mode === "build" ? () => setDrawer(drawer === "rail" ? null : "rail") : undefined} />
        )}
      </header>

      {loadError ? (
        <LoadProblem status={loadError.status} message={loadError.message} retry={retry} />
      ) : !mounted || !loaded ? (
        <Loading />
      ) : !school ? (
        <div className="mx-auto flex max-w-100 flex-1 flex-col items-center justify-center px-4 py-12 text-center">
          <h1 className="text-h2 font-semibold tracking-tight">No school set up yet</h1>
          <p className="mt-2 mb-6 text-body text-fg-muted">The builder starts with your school and its campuses. It takes about a minute.</p>
          <Link href="/arrivee-setup" className={btnSolid}>Set up your school</Link>
        </div>
      ) : (
        <div className="relative flex min-h-0 flex-1">
          {mode === "build" && drawer === "rail" && (
            <button type="button" aria-label="Close panel" onClick={() => setDrawer(null)} className="fixed inset-0 z-30 bg-canvas/60 backdrop-blur-xs md:hidden" />
          )}

          {/* The steps rail is for building; Preview has the family's own step list */}
          {mode === "build" && <aside aria-label="Journey steps"
            className={cn("relative z-40 w-72 shrink-0 overflow-y-auto border-r border-line bg-canvas px-2 pt-4 pb-10 [scrollbar-width:thin]",
              "max-md:fixed max-md:top-0 max-md:bottom-0 max-md:left-0 max-md:w-[min(19rem,90vw)] max-md:shadow-float max-md:transition-[translate,visibility] max-md:duration-300",
              drawer === "rail" ? "max-md:translate-x-0" : "max-md:invisible max-md:-translate-x-full")}>
            <Rail />
          </aside>}

          {/* Each scrolling panel is `relative`, so visually hidden (sr-only, absolutely positioned) labels and file
              inputs stay inside it. Otherwise they stretch the page, and focusing one scrolls blank space into view. */}
          <main className="relative min-w-0 flex-1 overflow-y-auto bg-dots [scrollbar-width:thin]">
            <div className={cn("mx-auto px-4 py-6 sm:px-8", mode === "build" ? "max-w-4xl" : "max-w-6xl")}>
              {mode === "build" ? <OpenSettings value={() => setDrawer("insp")}><Canvas /></OpenSettings> : <Preview />}
            </div>
          </main>

          {/* Settings for what's selected: a drawer at every width, opened by a step, section or field's settings */}
          <Drawer open={mode === "build" && drawer === "insp"} onClose={() => setDrawer(null)}>
            <SheetTitle className="sr-only">Settings</SheetTitle>
            <div className="relative min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]">
              <Inspector />
            </div>
          </Drawer>
        </div>
      )}

    </div>
  );
}
