"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { ComputerIcon, Moon02Icon, Refresh01Icon, Route01Icon, Sun03Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { AccountPage, PageTitle, panel } from "@/components/account/ui";
import { Bone, btn, btnSolid } from "@/components/setup/ui";
import { ACCENTS, applyPrefs, DEFAULT_PREFS, DESK_ACCENT, prefersDark, rememberPrefs, THEMES, type Prefs } from "@/lib/preferences";
import { cn } from "@/lib/utils";
import * as N from "@/components/setup/nav-icons";
import { getPrefs, PREFS_QUERY_KEY, savePrefs } from "@/services/account.service";
import { useMe } from "@/services/auth.service";

const THEME_ICON = { light: Sun03Icon, dark: Moon02Icon, system: ComputerIcon };

const onMedia = (cb: () => void) => {
  const m = window.matchMedia("(prefers-color-scheme: dark)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};

/**
 * Preferences, the same for every role: light, dark or the device's, and an accent. A choice shows across the
 * page at once; leaving without saving puts the saved look back.
 */
export function PreferencesScreen() {
  const qc = useQueryClient();
  const { data: saved, error, refetch } = useQuery({ queryKey: PREFS_QUERY_KEY, queryFn: getPrefs, staleTime: 5 * 60_000 });
  const me = useMe().data?.user;
  const [draft, setDraft] = useState<Prefs>();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [justSaved, setJustSaved] = useState(false);
  const systemDark = useSyncExternalStore(onMedia, prefersDark, () => false);
  const current = draft ?? saved ?? DEFAULT_PREFS;
  const dirty = !!saved && (current.theme !== saved.theme || current.accent !== saved.accent);

  // Show the draft at once; on leaving, the saved look comes back
  useEffect(() => { if (draft) applyPrefs(draft); }, [draft, systemDark]);
  useEffect(() => () => {
    const kept = qc.getQueryData<Prefs>(PREFS_QUERY_KEY);
    if (kept) applyPrefs(kept);
  }, [qc]);

  const pick = (patch: Partial<Prefs>) => {
    setDraft({ ...current, ...patch });
    setJustSaved(false);
    setProblem(undefined);
  };

  const save = async () => {
    setSaving(true);
    setProblem(undefined);
    try {
      await savePrefs(current);
      qc.setQueryData(PREFS_QUERY_KEY, current);
      rememberPrefs(current);
      setJustSaved(true);
    } catch (error) {
      setProblem(`Not saved: ${(error as Error).message}`);
    } finally {
      setSaving(false);
    }
  };

  const name = me?.name || me?.email || "You";

  return (
    <AccountPage>
      <PageTitle title="Preferences" sub="Make Arrivee look the way you like. It follows you to any device you sign in on." />
      {error && !saved ? (
        <div role="alert" className={cn(panel, "flex flex-wrap items-center gap-3 p-4")}>
          <p className="flex-1 text-small text-error">Your preferences didn&apos;t load: {error.message}</p>
          <button type="button" className={btn} onClick={() => void refetch()}><HugeiconsIcon icon={Refresh01Icon} className="size-4" aria-hidden /> Try again</button>
        </div>
      ) : !saved ? (
        <div className="grid gap-6 lg:grid-cols-12" aria-busy aria-label="Loading your preferences">
          <Bone className="h-96 lg:col-span-5" />
          <Bone className="h-96 lg:col-span-7" />
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-12">
          <div className={cn(panel, "flex flex-col gap-8 p-6 lg:col-span-5")}>
            <fieldset>
              <legend className="text-body font-semibold text-fg">Appearance</legend>
              <p className="mt-1 text-small text-fg-muted">Light, dark, or whatever your device is set to.</p>
              <div role="radiogroup" aria-label="Appearance" className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {THEMES.map((t) => {
                  const on = current.theme === t.id;
                  const Icon = THEME_ICON[t.id];
                  return (
                    <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => pick({ theme: t.id })}
                      className={cn("flex min-h-11 flex-col items-start gap-2 rounded-container border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                        on ? "border-accent bg-accent-soft" : "border-line hover:bg-hover")}>
                      <span className="flex w-full items-center justify-between">
                        <HugeiconsIcon icon={Icon} className={cn("size-5", on ? "text-accent" : "text-fg-muted")} aria-hidden />
                        {on && <HugeiconsIcon icon={Tick02Icon} className="size-4 text-accent" aria-hidden />}
                      </span>
                      <span className="text-small font-semibold text-fg">{t.label}</span>
                      <span className="text-caption text-fg-muted">{t.hint}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-body font-semibold text-fg">Accent colour</legend>
              <p className="mt-1 text-small text-fg-muted">Colours the buttons and what&apos;s selected. Arrivee is your dashboard&apos;s own colour.</p>
              <div role="radiogroup" aria-label="Accent colour" className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-7 lg:grid-cols-4">
                {ACCENTS.map((a) => {
                  const on = current.accent === a.id;
                  return (
                    <button key={a.id || "default"} type="button" role="radio" aria-checked={on} onClick={() => pick({ accent: a.id })}
                      className="group flex min-h-11 flex-col items-center gap-2 rounded-container p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                      {/* data-accent: the swatch shows that accent's own colours from globals.css */}
                      <span data-accent={a.id || DESK_ACCENT[me?.desk ?? "admin"]}
                        className={cn("grid size-11 place-items-center rounded-pill bg-(--accent-strong) text-on-brand ring-offset-2 ring-offset-surface transition-shadow duration-150", on ? "ring-2 ring-accent" : "group-hover:ring-2 group-hover:ring-line")}>
                        {on && <HugeiconsIcon icon={Tick02Icon} className="size-5" aria-hidden />}
                      </span>
                      <span className={cn("text-caption", on ? "font-semibold text-fg" : "text-fg-muted")}>{a.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6">
              <button type="button" onClick={() => void save()} disabled={!dirty || saving} title={dirty ? undefined : "Pick a different look first"} className={cn(btnSolid, "disabled:cursor-not-allowed")}>
                {saving ? "Saving…" : "Save preferences"}
              </button>
              <span role={problem ? "alert" : "status"} className={cn("text-small", problem ? "text-error" : "text-fg-muted")}>
                {problem ?? (justSaved ? "Saved. It's on every device you sign in on." : dirty ? "Not saved yet: leaving puts the old look back." : "")}
              </span>
            </div>
          </div>

          <Preview name={name} role={me?.role || "School admin"} />
        </div>
      )}
    </AccountPage>
  );
}

/** A small Arrivee, in the chosen look: it reads the same tokens as the real pages */
function Preview({ name, role }: { name: string; role: string }) {
  return (
    <figure className={cn(panel, "overflow-hidden lg:col-span-7")} aria-label="Preview">
      <figcaption className="border-b border-line px-5 py-3 text-small font-semibold text-fg-muted">Preview</figcaption>
      <div className="flex min-h-96 bg-canvas" aria-hidden>
        <div className="bg-side-blend flex w-44 shrink-0 flex-col gap-1 p-3 text-side-fg max-sm:hidden">
          <span className="mb-2 flex items-center gap-2 rounded-pill bg-side-hover px-2 py-1.5">
            <span className="grid size-6 place-items-center rounded-pill bg-side-on text-caption font-bold text-side-on-fg">{name[0]?.toUpperCase()}</span>
            <span className="min-w-0 truncate text-caption font-semibold">{name}</span>
          </span>
          {[[N.RouteIcon, "Journey builder", true], [N.GaugeIcon, "Counsellors", false], [N.BellIcon, "Reception", false]].map(([Icon, label, on]) => {
            const I = Icon as typeof N.HomeIcon;
            return (
              <span key={label as string} className={cn("flex items-center gap-2 rounded-pill px-2 py-1.5 text-caption", on ? "bg-side-on font-semibold text-side-on-fg" : "text-side-fg")}>
                <HugeiconsIcon icon={I} strokeWidth={2} className="size-3.5" /> {label as string}
              </span>
            );
          })}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4 bg-sunken p-5">
          <span className="text-caption text-fg-muted">{role}</span>
          <span className="text-h3 font-bold tracking-tight text-fg">Good morning, {name.split(/[\s@]/)[0]}</span>
          <div className="flex flex-col gap-3 rounded-container border border-line bg-surface p-4">
            <span className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-pill bg-accent-soft text-accent"><HugeiconsIcon icon={Route01Icon} className="size-4" /></span>
              <span className="flex min-w-0 flex-col">
                <span className="text-small font-semibold text-fg">Admissions journey</span>
                <span className="text-caption text-fg-muted">11 steps, version 3 is live</span>
              </span>
            </span>
            <span className="flex flex-wrap gap-2">
              <span className="rounded-pill bg-accent-soft px-2.5 py-0.5 text-caption font-semibold text-accent">Selected</span>
              <span className="rounded-pill bg-success-soft px-2.5 py-0.5 text-caption font-semibold text-success">Ready</span>
              <span className="rounded-pill bg-warn-soft px-2.5 py-0.5 text-caption font-semibold text-warn">To do</span>
            </span>
          </div>
          <span className="flex gap-2">
            <span className="inline-flex h-9 items-center rounded-pill bg-action px-4 text-caption font-semibold text-on-action">Publish</span>
            <span className="inline-flex h-9 items-center rounded-pill border border-line bg-surface px-4 text-caption font-semibold text-fg">Preview</span>
          </span>
        </div>
      </div>
    </figure>
  );
}
