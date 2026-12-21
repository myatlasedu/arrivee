"use client";

import { useState } from "react";
import { Alert02Icon, Delete02Icon, PackageIcon, PackageDeliveredIcon, ShieldUserIcon } from "@hugeicons/core-free-icons";
import { pageDeliveries, pageWatch, type Delivery, type Watch } from "@/api/reception.api";
import { dateTime } from "@/components/admissions/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Chip, DataTable, Two, Who } from "@/components/setup/data-table";
import { Group } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { control } from "@/components/setup/ui";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ApiError } from "@/lib/http";
import { useDesk, useGateOptions } from "@/services/gate.service";
import {
  receptionKeys, useCollectDelivery, useRemoveDelivery, useRemoveWatch, useSaveDelivery, useSaveWatch,
} from "@/services/reception.service";
import { useSetup } from "@/store/setup.store";

/*
 * Reception's two lists of its own, each a DataTable with one drawer for add and edit (like Your school):
 * the watch list (people to check before letting in) and parcels left at the desk.
 */

/* ---------------- watch list ---------------- */

export function WatchList() {
  const [open, setOpen] = useState<Watch | "new" | null>(null);
  const remove = useRemoveWatch();
  const notify = useSetup((s) => s.notify);
  return (
    <>
      <DataTable<Watch>
        title="Watch list"
        sub="People reception should stop and check before letting in. A visitor with a matching mobile number or name is flagged everywhere at the desk."
        add={{ label: "Add a person", icon: ShieldUserIcon, onClick: () => setOpen("new") }}
        queryKey={receptionKeys.watch}
        fetchPage={pageWatch}
        rowKey={(w) => String(w.id)}
        onOpen={(w) => setOpen(w)}
        isOpen={(w) => open !== "new" && open?.id === w.id}
        actions={[{ label: () => "Remove", icon: Delete02Icon, destructive: true, onClick: (w) => void remove.mutateAsync(w.id).then(() => notify(`${w.name} taken off the watch list`)) }]}
        noun={["person", "people"]}
        search="Search name, mobile or reason"
        empty={{ icon: Alert02Icon, title: "Nobody on the watch list", body: "Add someone the school has asked reception to check, with the reason." }}
        columns={[
          { key: "who", label: "Person", cell: (w) => <Who name={w.name} sub={w.phone || "No mobile number"} /> },
          { key: "why", label: "Reason", cell: (w) => <span className="line-clamp-2 text-small">{w.reason}</span> },
          { key: "by", label: "Added", hideBelow: "md", cell: (w) => <Two top={w.added_by_name} sub={dateTime(w.created_at)} /> },
        ]}
      />
      <Drawer open={!!open} onClose={() => setOpen(null)}>{open && <WatchForm row={open === "new" ? undefined : open} done={() => setOpen(null)} />}</Drawer>
    </>
  );
}

function WatchForm({ row, done }: { row?: Watch; done: () => void }) {
  const save = useSaveWatch();
  const notify = useSetup((s) => s.notify);
  const [f, setF] = useState({ name: row?.name ?? "", phone: row?.phone ?? "", reason: row?.reason ?? "" });
  const fields = ((save.error as ApiError | null)?.fields ?? {}) as Record<string, string>;
  const submit = async () => {
    try {
      await save.mutateAsync({ body: { name: f.name.trim(), phone: f.phone.trim(), reason: f.reason.trim() }, id: row?.id });
      notify(row ? `${f.name} saved` : `${f.name} added to the watch list`);
      done();
    } catch { /* shown on the fields */ }
  };
  return (
    <SheetForm title={row ? "Edit the entry" : "Add to the watch list"} description="Only the school's desk staff see this list." onSubmit={() => void submit()} saving={save.isPending}
      canSave={!!f.name.trim() && !!f.reason.trim()} why="Enter a name and the reason" error={save.error && !Object.keys(fields).length ? (save.error as ApiError).message : undefined}
      submitLabel={row ? "Save changes" : "Add to the list"}>
      <Group title="Who">
        <div className="grid gap-4">
          <Labelled id="w-name" label="Name" error={fields.name}><input id="w-name" autoFocus value={f.name} className={control} onChange={(e) => setF({ ...f, name: e.target.value })} /></Labelled>
          <Labelled id="w-phone" label="Mobile number" error={fields.phone}><input id="w-phone" type="tel" value={f.phone} placeholder="Matches on the last 10 digits" className={control} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Labelled>
        </div>
      </Group>
      <Group title="Why">
        <Labelled id="w-reason" label="What reception should do" error={fields.reason}>
          <Textarea id="w-reason" rows={4} value={f.reason} placeholder="For example: not allowed to collect the child; call the principal first" onChange={(e) => setF({ ...f, reason: e.target.value })} />
        </Labelled>
      </Group>
    </SheetForm>
  );
}

/* ---------------- deliveries ---------------- */

const SHOW = [["waiting", "Waiting"], ["collected", "Collected"], ["", "All"]] as const;

export function Deliveries() {
  const [open, setOpen] = useState<Delivery | "new" | null>(null);
  const [show, setShow] = useState("waiting");
  const collect = useCollectDelivery();
  const remove = useRemoveDelivery();
  const notify = useSetup((s) => s.notify);
  return (
    <>
      <DataTable<Delivery>
        title="Deliveries"
        sub="Parcels left at reception for staff, until they collect them."
        add={{ label: "Log a parcel", icon: PackageIcon, onClick: () => setOpen("new") }}
        toolbar={
          <ToggleGroup size="sm" spacing={0} value={[show]} onValueChange={(v) => setShow(v[0] ?? "")} aria-label="Show" className="rounded-pill bg-secondary p-0.5">
            {SHOW.map(([v, l]) => <ToggleGroupItem key={l} value={v} className="px-3 aria-pressed:bg-foreground aria-pressed:text-background">{l}</ToggleGroupItem>)}
          </ToggleGroup>
        }
        queryKey={receptionKeys.deliveries}
        filters={{ status: show }}
        fetchPage={pageDeliveries}
        rowKey={(d) => String(d.id)}
        onOpen={(d) => setOpen(d)}
        isOpen={(d) => open !== "new" && open?.id === d.id}
        actions={[
          { label: (d) => (d.collected_at ? "Already collected" : "Mark collected"), icon: PackageDeliveredIcon,
            onClick: (d) => { if (!d.collected_at) void collect.mutateAsync({ id: d.id, by: "" }).then(() => notify(`Parcel for ${d.recipient_label} collected`)).catch((e: ApiError) => notify(`Not done: ${e.message}`)); } },
          { label: () => "Remove", icon: Delete02Icon, destructive: true, onClick: (d) => void remove.mutateAsync(d.id).then(() => notify("Parcel removed")) },
        ]}
        noun={["parcel", "parcels"]}
        search="Search courier, tracking number or who it's for"
        empty={{ icon: PackageIcon, title: show === "waiting" ? "No parcels waiting" : "No parcels here", body: "Log a parcel when a courier leaves one at the desk." }}
        columns={[
          { key: "for", label: "For", cell: (d) => <Who name={d.recipient_label} sub={`${d.parcels} ${d.parcels === 1 ? "parcel" : "parcels"}`} /> },
          { key: "courier", label: "Courier", hideBelow: "md", cell: (d) => <Two top={d.courier} sub={d.tracking_number || undefined} /> },
          { key: "in", label: "Received", hideBelow: "sm", cell: (d) => <Two top={dateTime(d.created_at)} sub={d.received_by_name} /> },
          { key: "state", label: "Status", cell: (d) => (d.collected_at ? <Chip tone="success">Collected</Chip> : <Chip tone="warn">Waiting</Chip>) },
        ]}
      />
      <Drawer open={!!open} onClose={() => setOpen(null)}>{open && <DeliveryForm row={open === "new" ? undefined : open} done={() => setOpen(null)} />}</Drawer>
    </>
  );
}

function DeliveryForm({ row, done }: { row?: Delivery; done: () => void }) {
  const desk = useDesk();
  const options = useGateOptions();
  const save = useSaveDelivery();
  const collect = useCollectDelivery();
  const notify = useSetup((s) => s.notify);
  const campuses = desk.data?.campuses ?? [];
  const [f, setF] = useState({
    campus: String(row?.campus ?? ""), courier: row?.courier ?? "", tracking: row?.tracking_number ?? "", parcels: row?.parcels ?? 1,
    recipient: row?.recipient ? String(row.recipient) : "", recipientName: row?.recipient_name ?? "", notes: row?.notes ?? "", collectedBy: "",
  });
  const set = (patch: Partial<typeof f>) => setF({ ...f, ...patch });
  const campus = f.campus || String(campuses[0]?.id ?? "");
  const people = options.data?.hosts.filter((h) => String(h.campus) === campus) ?? [];
  const fields = ((save.error as ApiError | null)?.fields ?? {}) as Record<string, string>;
  const submit = async () => {
    try {
      await save.mutateAsync({ id: row?.id, body: {
        campus: Number(campus), courier: f.courier.trim(), tracking_number: f.tracking.trim(), parcels: f.parcels,
        recipient: f.recipient ? Number(f.recipient) : null, recipient_name: f.recipient ? "" : f.recipientName.trim(), notes: f.notes.trim(),
      } });
      if (row && !row.collected_at && f.collectedBy.trim()) await collect.mutateAsync({ id: row.id, by: f.collectedBy.trim() });
      notify(row ? "Parcel saved" : "Parcel logged");
      done();
    } catch { /* shown on the fields */ }
  };
  return (
    <SheetForm title={row ? "The parcel" : "Log a parcel"} description={row?.collected_at ? `Collected ${dateTime(row.collected_at)}${row.collected_by ? ` by ${row.collected_by}` : ""}` : "Who it's for, and who brought it."}
      onSubmit={() => void submit()} saving={save.isPending || collect.isPending} canSave={!!f.courier.trim() && (!!f.recipient || !!f.recipientName.trim())}
      why="Enter the courier and who it's for" error={save.error && !Object.keys(fields).length ? (save.error as ApiError).message : undefined}>
      <Group title="For">
        <div className="grid gap-4">
          {campuses.length > 1 && (
            <Labelled id="d-campus" label="Campus"><Select id="d-campus" value={campus} onChange={(e) => set({ campus: e.target.value, recipient: "" })}>{campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Labelled>
          )}
          {options.isPending ? <Skeleton className="h-11 rounded-pill" /> : (
            <Labelled id="d-recipient" label="Someone on the staff" error={fields.recipient}>
              <Select id="d-recipient" value={f.recipient} onChange={(e) => set({ recipient: e.target.value })}>
                <option value="">Not on the list (type a name)</option>
                {people.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </Select>
            </Labelled>
          )}
          {!f.recipient && <Labelled id="d-rname" label="Name on the parcel"><input id="d-rname" value={f.recipientName} className={control} onChange={(e) => set({ recipientName: e.target.value })} /></Labelled>}
        </div>
      </Group>
      <Group title="The parcel">
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="d-courier" label="Courier" error={fields.courier}><input id="d-courier" value={f.courier} placeholder="Blue Dart, Amazon, a vendor" className={control} onChange={(e) => set({ courier: e.target.value })} /></Labelled>
          <Labelled id="d-track" label="Tracking number"><input id="d-track" value={f.tracking} className={control} onChange={(e) => set({ tracking: e.target.value })} /></Labelled>
          <Labelled id="d-parcels" label="Parcels"><input id="d-parcels" type="number" min={1} max={99} value={f.parcels} className={control} onChange={(e) => set({ parcels: Math.max(1, Number(e.target.value) || 1) })} /></Labelled>
        </div>
      </Group>
      <Group title="Notes"><Textarea id="d-notes" rows={2} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></Group>
      {row && !row.collected_at && (
        <Group title="Handing it over">
          <Labelled id="d-by" label="Collected by (leave empty if still waiting)"><input id="d-by" value={f.collectedBy} className={control} onChange={(e) => set({ collectedBy: e.target.value })} /></Labelled>
        </Group>
      )}
    </SheetForm>
  );
}
