"use client";

import { useEffect, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Alert02Icon, Calendar03Icon, Edit02Icon, Notification03Icon, UserCheck01Icon } from "@hugeicons/core-free-icons";
import type { Visit } from "@/api/gate.api";
import { Pill } from "@/components/admissions/ui";
import { timeOf, whenOf } from "@/components/gate/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { control, ImagePick } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useEditVisit, useGateOptions } from "@/services/gate.service";
import { useAlertHost, useMarkMet, useOpenSlots, useReschedule } from "@/services/reception.service";
import { uploadFile, type UploadKind } from "@/services/upload.service";
import { useSetup } from "@/store/setup.store";

/*
 * Reception's shared pieces: how long someone has waited or stayed, the watch-list flag, a visitor photo or ID copy
 * upload, and the desk's own buttons on a visit (host came, alert the host, move the visit, edit it).
 */

// ponytail: one overstay limit for every visit; make it a campus setting if schools ask
export const OVERSTAY_MINUTES = 180;
/** Waiting longer than this for the host turns the chip into a warning */
export const LONG_WAIT_MINUTES = 15;

/** The time now, moving every `ms` (half a minute by default), so waits and overstays keep counting on screen */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

export const minutesSince = (iso: string | null) => (iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000)) : 0);
export const mins = (m: number) => (m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`);

/** On campus: waiting for the host (and how long), with the host, or staying too long */
export function TimeChip({ v }: { v: Visit }) {
  useNow(); // re-render as the minutes pass
  if (v.status !== "checked_in") return null;
  const stay = minutesSince(v.checked_in_at);
  if (stay >= OVERSTAY_MINUTES) return <Pill className="bg-error-soft text-error">On campus {mins(stay)}</Pill>;
  if (v.met_at) return <Pill className="bg-secondary text-foreground">With host</Pill>;
  const wait = stay;
  return <Pill className={wait >= LONG_WAIT_MINUTES ? "bg-warn-soft text-warn" : "bg-secondary text-muted-foreground"}>Waiting {mins(wait)}</Pill>;
}

/** The watch list says to check this person first */
export function WatchFlag({ v, full }: { v: Pick<Visit, "watch">; full?: boolean }) {
  if (!v.watch) return null;
  return full ? (
    <p role="alert" className="flex items-start gap-2 rounded-2xl bg-error-soft px-4 py-3 text-small text-error">
      <HugeiconsIcon icon={Alert02Icon} className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span><b className="font-semibold">On the watch list.</b> {v.watch}</span>
    </p>
  ) : <Pill className="bg-error-soft text-error"><HugeiconsIcon icon={Alert02Icon} className="size-3.5" aria-hidden /> Check first</Pill>;
}

/** A visitor photo or ID copy, signed by reception and kept as a storage key; preview shows while this page is open */
export function VisitorFile({ id, kind, label, value, preview = "", onChange }: {
  id: string; kind: Extract<UploadKind, "visitor_photo" | "visitor_id">; label: string; value: string; preview?: string; onChange: (key: string) => void;
}) {
  const [url, setUrl] = useState(preview);
  return (
    <ImagePick
      id={id}
      label={label}
      hint={kind === "visitor_id" ? "A photo of the ID. Only reception can see it." : "Taken at the desk, for the pass and the log."}
      value={value ? url || preview : ""}
      upload={(file, onProgress) => uploadFile(kind, file, onProgress, "/arrivee/reception/upload/")}
      onChange={(link, key) => { setUrl(link); onChange(key ?? ""); }}
    />
  );
}

/** Reception's buttons on one visit, beside the status actions */
export function ReceptionActions({ v, size = "default" }: { v: Visit; size?: "default" | "sm" }) {
  const met = useMarkMet();
  const alert = useAlertHost();
  const notify = useSetup((s) => s.notify);
  const [drawer, setDrawer] = useState<"" | "edit" | "move">("");
  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      notify(done);
    } catch (e) {
      notify(`Not done: ${(e as ApiError).message}`);
    }
  };
  const editable = ["pending", "expected", "checked_in"].includes(v.status);
  const movable = !!v.slot && ["pending", "expected"].includes(v.status);

  return (
    <span className="inline-flex flex-wrap gap-2">
      {v.status === "checked_in" && !v.met_at && (
        <Button size={size} variant="outline" disabled={met.isPending} onClick={() => void run(() => met.mutateAsync(v.id), `${v.name} is with ${v.host_name || "their host"}`)}>
          <HugeiconsIcon icon={UserCheck01Icon} data-icon="inline-start" /> Host came
        </Button>
      )}
      {v.status === "checked_in" && !v.met_at && v.host && (
        <Button size={size} variant="outline" disabled={alert.isPending} onClick={() => void run(() => alert.mutateAsync(v.id), `${v.host_name} has been emailed`)}>
          <HugeiconsIcon icon={Notification03Icon} data-icon="inline-start" /> {v.host_alerted_at ? "Alert host again" : "Alert host"}
        </Button>
      )}
      {movable && size === "default" && (
        <Button size={size} variant="outline" onClick={() => setDrawer("move")}><HugeiconsIcon icon={Calendar03Icon} data-icon="inline-start" /> Move visit</Button>
      )}
      {editable && size === "default" && (
        <Button size={size} variant="ghost" onClick={() => setDrawer("edit")}><HugeiconsIcon icon={Edit02Icon} data-icon="inline-start" /> Edit</Button>
      )}
      <Drawer open={drawer === "edit"} onClose={() => setDrawer("")}>{drawer === "edit" && <EditVisit v={v} done={() => setDrawer("")} />}</Drawer>
      <Drawer open={drawer === "move"} onClose={() => setDrawer("")}>{drawer === "move" && <MoveVisit v={v} done={() => setDrawer("")} />}</Drawer>
    </span>
  );
}

/** Fix who they're meeting, how many, the badge, vehicle, notes, photo and ID copy */
function EditVisit({ v, done }: { v: Visit; done: () => void }) {
  const options = useGateOptions();
  const edit = useEditVisit();
  const notify = useSetup((s) => s.notify);
  const [f, setF] = useState({ host: v.host ? String(v.host) : "", party: v.party_size, badge: v.badge_number, vehicle: v.vehicle_number, notes: v.notes, photo: v.photo_key, idDoc: v.id_document_key });
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const hosts = options.data?.hosts.filter((h) => h.campus === v.campus) ?? [];
  const save = async () => {
    try {
      await edit.mutateAsync({ id: v.id, body: {
        host: f.host ? Number(f.host) : null, party_size: f.party, badge_number: f.badge.trim(), vehicle_number: f.vehicle.trim().toUpperCase(),
        notes: f.notes.trim(), photo_key: f.photo, id_document_key: f.idDoc,
      } });
      notify(`${v.name}'s visit saved`);
      done();
    } catch { /* shown in the footer */ }
  };
  return (
    <SheetForm title="Edit the visit" description={`${v.name} · pass ${v.pass_code}`} onSubmit={() => void save()} saving={edit.isPending} error={edit.error ? (edit.error as ApiError).message : undefined}>
      <Group title="The visit">
        <div className="grid gap-4">
          {options.isPending ? <Skeleton className="h-11 rounded-pill" /> : (
            <Labelled id="ev-host" label="Meeting with">
              <Select id="ev-host" value={f.host} onChange={(e) => set({ host: e.target.value })}>
                <option value="">No one in particular</option>
                {hosts.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </Select>
            </Labelled>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Labelled id="ev-party" label="People"><input id="ev-party" type="number" min={1} max={50} value={f.party} className={control} onChange={(e) => set({ party: Math.max(1, Number(e.target.value) || 1) })} /></Labelled>
            <Labelled id="ev-badge" label="Badge number"><input id="ev-badge" value={f.badge} className={control} onChange={(e) => set({ badge: e.target.value })} /></Labelled>
          </div>
          <Labelled id="ev-vehicle" label="Vehicle number"><input id="ev-vehicle" value={f.vehicle} className={control} onChange={(e) => set({ vehicle: e.target.value })} /></Labelled>
        </div>
      </Group>
      <Group title="Photo and ID">
        <div className="grid gap-4">
          <VisitorFile id="ev-photo" kind="visitor_photo" label="Visitor photo" value={f.photo} preview={v.photo} onChange={(photo) => set({ photo })} />
          <VisitorFile id="ev-id" kind="visitor_id" label="ID copy" value={f.idDoc} preview={v.id_document} onChange={(idDoc) => set({ idDoc })} />
        </div>
      </Group>
      <Group title="Notes"><Textarea id="ev-notes" rows={3} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Group>
    </SheetForm>
  );
}

/** Move a booked admission visit to another open slot at its campus */
function MoveVisit({ v, done }: { v: Visit; done: () => void }) {
  const slots = useOpenSlots(v.campus, true);
  const move = useReschedule();
  const notify = useSetup((s) => s.notify);
  const [slot, setSlot] = useState<number>();
  const save = async () => {
    if (!slot) return;
    try {
      const moved = await move.mutateAsync({ id: v.id, slot });
      notify(`${v.name}'s visit moved to ${whenOf(moved.expected_at)}`);
      done();
    } catch { /* shown in the footer */ }
  };
  const open = (slots.data ?? []).filter((s) => s.id !== v.slot);
  return (
    <SheetForm title="Move the visit" description={`Now ${whenOf(v.expected_at)}. Pick another time with a place left.`} submitLabel="Move the visit"
      onSubmit={() => void save()} saving={move.isPending} canSave={!!slot} why="Pick a time first" error={move.error ? (move.error as ApiError).message : undefined}>
      <div className="flex flex-col gap-2 pt-2">
        {slots.isPending ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-14 rounded-2xl" />)
          : slots.error ? <p role="alert" className="text-small text-destructive">The open times didn&apos;t load: {(slots.error as ApiError).message}</p>
            : !open.length ? <p className="py-6 text-center text-small text-muted-foreground">No other slot has a place left. Add visit slots under Your school, then try again.</p>
              : open.map((s) => (
                <button key={s.id} type="button" aria-pressed={slot === s.id} onClick={() => setSlot(s.id)}
                  className={cn("flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-focus",
                    slot === s.id ? "border-accent bg-accent-soft" : "hover:bg-muted")}>
                  <span>
                    <b className="block text-small font-semibold">{new Date(`${s.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}, {timeOf(`${s.date}T${s.start_time}`)}</b>
                    <span className="text-caption text-muted-foreground">{s.gate}</span>
                  </span>
                  <span className="text-caption font-semibold text-muted-foreground">{s.left} {s.left === 1 ? "place" : "places"} left</span>
                </button>
              ))}
      </div>
    </SheetForm>
  );
}
