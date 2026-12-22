"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm, useWatch, type Path } from "react-hook-form";
import { HugeiconsIcon } from "@hugeicons/react";
import { Building03Icon, Cancel01Icon, Delete02Icon, Mail01Icon, Refresh01Icon, UserAdd01Icon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { pageStaff, type Staff, type StaffBody } from "@/api/staff.api";
import { Labelled, Select } from "@/components/setup/canvas";
import { Chip, DataTable, Two, Who } from "@/components/setup/data-table";
import { ROLE_TEXT } from "@/components/setup/field-types";
import { Group } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { btn, control, ImagePick } from "@/components/setup/ui";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { zodRule } from "@/lib/form";
import type { ApiError } from "@/lib/http";
import { sectionPath } from "@/lib/setup-sections";
import { cn } from "@/lib/utils";
import { staffSchema, type StaffInput } from "@/schemas/school.schema";
import { useCampusOptions } from "@/services/campus.service";
import { staffKeys, useCreateStaff, useDeleteStaff, useUpdateStaff } from "@/services/staff.service";
import { uploadFile } from "@/services/upload.service";
import { COUNSELLOR_TYPES, type CounsellorType, type Role } from "@/store/setup.store";
import { useSetup } from "@/store/setup.store";

/*
 * Counsellors, gate guards and reception: one page per role (/admission/setup/<role page>).
 * The list is the only call when the page opens. Campuses and gates load when the add or edit drawer opens.
 */

const HONORIFICS = ["Mr", "Ms", "Mrs", "Dr"];
const GENDERS = ["Female", "Male", "Prefer not to say"];
const PHOTO_WHY: Record<Role, string> = {
  counsellor: "Families see it next to their name.",
  guard: "So visitors and staff can tell it's them at the gate.",
  reception: "So families and visitors know who to ask at the front desk.",
  finance: "So the team knows who checked a family's fee.",
};
const EMPTY: Record<Role, string> = {
  counsellor: "Add at least one, so every family that applies has someone to talk to.",
  guard: "Add a guard for each gate, so visitors can be checked in.",
  reception: "Add someone if your school has a front desk. You can skip this.",
  finance: "Add the people who check fee receipts. Until then, the admin does it.",
};

export function StaffPage({ role }: { role: Role }) {
  // null: closed, "new": adding, a row: editing it
  const [open, setOpen] = useState<Staff | "new" | null>(null);
  const remove = useDeleteStaff();
  const notify = useSetup((s) => s.notify);
  const T = ROLE_TEXT[role];
  const many = T.many.toLowerCase();

  return (
    <DataTable<Staff>
      title={T.many}
      sub={T.what}
      add={{ label: T.add, icon: UserAdd01Icon, onClick: () => setOpen("new") }}
      before={
        <Drawer open={open !== null} onClose={() => setOpen(null)}>
          {open !== null && <StaffForm key={open === "new" ? "new" : open.id} role={role} staff={open === "new" ? undefined : open} onDone={() => setOpen(null)} />}
        </Drawer>
      }
      queryKey={staffKeys.list(role)}
      filters={{ kind: role }}
      fetchPage={pageStaff}
      rowKey={(m) => m.id}
      onOpen={setOpen}
      isOpen={(m) => open !== null && open !== "new" && open.id === m.id}
      onDeleteRows={async (rows) => {
        await remove.mutateAsync(rows.map((m) => m.id));
        notify(`Removed ${rows.length} ${rows.length === 1 ? T.one.toLowerCase() : many}, with their sign-ins`);
      }}
      noun={[T.one.toLowerCase(), many]}
      search="Search by name, phone, email or employee ID"
      empty={{ icon: UserMultipleIcon, title: `No ${many} yet`, body: EMPTY[role] }}
      actions={[{ label: (m) => `Email ${m.name}`, icon: Mail01Icon, onClick: (m) => { window.location.href = `mailto:${m.email}`; } }]}
      columns={[
        { key: "who", label: T.one, cell: (m) => <Who name={[m.honorific, m.name].filter(Boolean).join(" ")} src={m.photo} sub={[m.staffType, m.employeeId].filter(Boolean).join(" · ") || undefined} /> },
        {
          key: "where", label: role === "guard" ? "Gate" : "Campus", hideBelow: "sm",
          cell: (m) => (role === "guard" ? <Two top={m.gateName || "No gate"} sub={m.campusName} /> : <Two top={m.campusName} />),
        },
        { key: "contact", label: "Contact", hideBelow: "md", cell: (m) => <Two top={m.email} sub={m.mobile || undefined} /> },
        { key: "state", label: "Status", cell: (m) => <Chip tone={m.state === "Active" ? "success" : "accent"}>{m.state}</Chip> },
      ]}
    />
  );
}

/** The add and edit drawer. It waits for the campus list (one call, cached), since every person belongs to a campus. */
function StaffForm({ role, staff, onDone }: { role: Role; staff?: Staff; onDone: () => void }) {
  const campuses = useCampusOptions();
  const T = ROLE_TEXT[role];

  if (campuses.isPending) return <FormSkeleton title={staff ? staff.name : T.add} />;

  if (campuses.isError)
    return (
      <Notice title={staff ? staff.name : T.add} body={`Couldn't load your campuses: ${campuses.error.message}`}>
        <Button type="button" variant="outline" size="lg" className="h-11" onClick={() => void campuses.refetch()}><HugeiconsIcon icon={Refresh01Icon} /> Try again</Button>
      </Notice>
    );

  if (!campuses.data.length)
    return (
      <Notice title={T.add} body={`Every ${T.one.toLowerCase()} works at a campus. Add your first campus, then come back here.`}>
        <Link href={sectionPath("campuses")} className={cn(buttonVariants({ size: "lg" }), "h-11")}><HugeiconsIcon icon={Building03Icon} /> Add a campus</Link>
      </Notice>
    );

  return <StaffFields role={role} staff={staff} campuses={campuses.data} onDone={onDone} />;
}

/** Server field names, for putting its 400 messages under the right input */
const FIELD_BY_SERVER: Record<string, Path<StaffInput>> = {
  first_name: "first", phone_number: "mobile", email: "email", campus: "campusId", gate: "gateId", staff_type: "staffType",
};

function StaffFields({ role, staff, campuses, onDone }: {
  role: Role; staff?: Staff; campuses: NonNullable<ReturnType<typeof useCampusOptions>["data"]>; onDone: () => void;
}) {
  const create = useCreateStaff();
  const update = useUpdateStaff();
  const remove = useDeleteStaff();
  const notify = useSetup((s) => s.notify);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const T = ROLE_TEXT[role];
  const guard = role === "guard";
  const counsellor = role === "counsellor";
  const firstCampus = campuses[0];

  const { register, handleSubmit, setValue, setError, control: form, formState: { errors, isDirty } } = useForm<StaffInput>({
    defaultValues: {
      honorific: staff?.honorific ?? "", first: staff?.first ?? "", middle: staff?.middle ?? "", last: staff?.last ?? "",
      gender: staff?.gender ?? "", mobile: staff?.mobile ?? "", email: staff?.email ?? "",
      campusId: staff?.campusId ?? firstCampus.id, gateId: staff?.gateId ?? firstCampus.gates[0]?.id ?? "",
      staffType: staff?.staffType ?? COUNSELLOR_TYPES[0], employeeId: staff?.employeeId ?? "", joined: staff?.joined ?? "",
      photo: staff?.photo ?? "", photoKey: staff?.photoKey ?? "", languages: staff?.languages ?? [],
    },
  });
  const [photo, campusId, languages] = useWatch({ control: form, name: ["photo", "campusId", "languages"] });
  const gates = campuses.find((c) => c.id === campusId)?.gates ?? [];
  const rule = (k: keyof typeof staffSchema) => ({ validate: zodRule(staffSchema[k]) });
  const star = <span className="text-error"> *</span>;
  const saving = create.isPending || update.isPending || remove.isPending;
  const serverError = (create.error ?? update.error ?? remove.error) as ApiError | null;

  const onSubmit = handleSubmit(async (v) => {
    const body: StaffBody = {
      role, honorific: v.honorific || undefined, first: v.first.trim(), middle: v.middle.trim(), last: v.last.trim(),
      gender: v.gender || undefined, mobile: v.mobile, email: v.email, campusId: v.campusId,
      gateId: guard ? v.gateId : undefined, staffType: counsellor ? (v.staffType as CounsellorType) : undefined,
      employeeId: v.employeeId.trim(), joined: v.joined || undefined, photo: v.photo || undefined, photoKey: v.photoKey, languages: v.languages,
    };
    try {
      if (staff) await update.mutateAsync({ id: staff.id, body });
      else await create.mutateAsync(body);
      notify(staff ? `Saved ${v.first}` : `Added ${v.first}. They can sign in now.`);
      onDone();
    } catch (e) {
      Object.entries((e as ApiError).fields ?? {}).forEach(([k, message]) => FIELD_BY_SERVER[k] && setError(FIELD_BY_SERVER[k], { message }));
    }
  });

  const removeNow = async () => {
    if (!staff) return;
    await remove.mutateAsync([staff.id]);
    notify(`Removed ${staff.name}, with their sign-in`);
    onDone();
  };

  return (
    <SheetForm
      title={staff ? staff.name : T.add} description={staff ? T.one : "They sign in with this email. Fields marked * are needed."} submitLabel={staff ? "Save changes" : T.add}
      onSubmit={() => void onSubmit()} saving={saving} error={serverError?.message}
      canSave={!staff || isDirty} why="Change something to save"
      danger={staff && (confirmRemove
        ? <Button type="button" variant="destructive" size="lg" className="h-11" disabled={saving} onClick={() => void removeNow().catch(() => {})}><HugeiconsIcon icon={Delete02Icon} /> Remove for good</Button>
        : <Button type="button" variant="ghost" size="lg" className="h-11 text-destructive" disabled={saving} onClick={() => setConfirmRemove(true)}><HugeiconsIcon icon={Delete02Icon} /> Remove</Button>)}>
      <Group title="Profile">
        <ImagePick id="s-photo" label="Profile photo" round value={photo}
          upload={(file, onProgress) => uploadFile("staff_photo", file, onProgress)}
          onChange={(url, key = "") => { setValue("photo", url, { shouldDirty: true }); setValue("photoKey", key, { shouldDirty: true }); }}
          hint={`A clear photo of their face. ${PHOTO_WHY[role]} Up to 5 MB.`} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="s-hon" label="Title">
            <Select id="s-hon" {...register("honorific")}>
              <option value="">None</option>
              {HONORIFICS.map((h) => <option key={h}>{h}</option>)}
            </Select>
          </Labelled>
          <Labelled id="s-first" label={<>First name{star}</>} error={errors.first?.message}>
            <input id="s-first" autoFocus autoComplete="off" aria-invalid={!!errors.first} className={control} {...register("first", rule("first"))} />
          </Labelled>
          <Labelled id="s-middle" label="Middle name">
            <input id="s-middle" autoComplete="off" className={control} {...register("middle")} />
          </Labelled>
          <Labelled id="s-last" label="Last name">
            <input id="s-last" autoComplete="off" className={control} {...register("last")} />
          </Labelled>
          <Labelled id="s-gender" label="Gender">
            <Select id="s-gender" {...register("gender")}>
              <option value="">Not given</option>
              {GENDERS.map((g) => <option key={g}>{g}</option>)}
            </Select>
          </Labelled>
        </div>
      </Group>

      <Group title="Contact">
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="s-mobile" label={<>Mobile number{star}</>} error={errors.mobile?.message}>
            <input id="s-mobile" type="tel" inputMode="numeric" autoComplete="off" placeholder="98765 43210" aria-invalid={!!errors.mobile} className={control} {...register("mobile", rule("mobile"))} />
          </Labelled>
          <Labelled id="s-email" label={<>Email{star}</>} error={errors.email?.message}>
            <input id="s-email" type="email" inputMode="email" autoComplete="off" placeholder="name@school.org" aria-invalid={!!errors.email} className={control} {...register("email", rule("email"))} />
          </Labelled>
        </div>
      </Group>

      <Group title="Work">
        <div className="grid gap-4 sm:grid-cols-2">
          <Labelled id="s-campus" label={<>Campus{star}</>} error={errors.campusId?.message}>
            <Select id="s-campus" aria-invalid={!!errors.campusId}
              {...register("campusId", { ...rule("campusId"), onChange: (e) => setValue("gateId", campuses.find((c) => c.id === e.target.value)?.gates[0]?.id ?? "") })}>
              {campuses.map((c) => <option key={c.id} value={c.id}>{c.name || "Unnamed campus"}</option>)}
            </Select>
          </Labelled>
          {guard && (
            <Labelled id="s-gate" label={<>Gate{star}</>} error={errors.gateId?.message}>
              <Select id="s-gate" aria-invalid={!!errors.gateId} {...register("gateId", rule("gateId"))}>
                {gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </Select>
            </Labelled>
          )}
          {counsellor && (
            <Labelled id="s-type" label={<>Counsellor type{star}</>} error={errors.staffType?.message}>
              <Select id="s-type" aria-invalid={!!errors.staffType} {...register("staffType", rule("staffType"))}>
                {COUNSELLOR_TYPES.map((t) => <option key={t}>{t}</option>)}
              </Select>
            </Labelled>
          )}
          <Labelled id="s-emp" label={guard ? "Employee or badge ID" : "Employee ID"}>
            <input id="s-emp" autoComplete="off" placeholder={guard ? "As on their ID card" : "As on the HR record"} className={control} {...register("employeeId")} />
          </Labelled>
          <Labelled id="s-joined" label="Joining date">
            <input id="s-joined" type="date" className={control} {...register("joined")} />
          </Labelled>
        </div>
      </Group>

      {!guard && (
        <Group title={counsellor ? "Shown to families" : "At the front desk"}>
          <Languages value={languages} onChange={(v) => setValue("languages", v, { shouldDirty: true })}
            hint={counsellor ? "Families can ask for a counsellor who speaks their language." : "Walk-in families are helped faster by someone who speaks their language."} />
        </Group>
      )}

      {!staff && (
        <p className="py-4 text-small text-fg-muted">They sign in with this email and the password 123456, which they should change at first sign-in.</p>
      )}
    </SheetForm>
  );
}

/** Languages someone speaks: type one, press Enter */
function Languages({ value, onChange, hint }: { value: string[]; onChange: (v: string[]) => void; hint: string }) {
  const add = (el: HTMLInputElement) => {
    const t = el.value.trim();
    el.value = "";
    if (t && !value.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...value, t]);
  };
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="s-lang" className="text-sm font-medium text-foreground">Languages they speak</label>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1">
          {value.map((l) => (
            <li key={l}>
              <button type="button" aria-label={`Remove ${l}`} onClick={() => onChange(value.filter((x) => x !== l))}
                className={cn(btn, "h-9 gap-1 px-3 font-normal")}>{l}<HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      <input id="s-lang" placeholder={value.length ? "Add another and press Enter" : "e.g. English, then press Enter"} maxLength={40} className={control}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(e.currentTarget); } }} onBlur={(e) => add(e.currentTarget)} />
      <p className="text-caption text-fg-muted">{hint}</p>
    </div>
  );
}

/** The drawer's shape while the campuses load: header, two groups of fields, footer */
function FormSkeleton({ title }: { title: string }) {
  return (
    <div aria-busy aria-label={`Loading ${title}`} className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-6 py-5">
        <Skeleton className="size-10 rounded-xl" />
        <div className="flex flex-col gap-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-56" /></div>
      </div>
      <div className="flex flex-1 flex-col gap-6 px-6 py-6">
        <Skeleton className="size-20 rounded-full" />
        {[0, 1].map((g) => (
          <div key={g} className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((i) => <div key={i} className="flex flex-col gap-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-11 rounded-lg" /></div>)}
          </div>
        ))}
      </div>
      <div className="flex justify-end gap-2 border-t border-border px-6 py-4"><Skeleton className="h-11 w-24 rounded-lg" /><Skeleton className="h-11 w-32 rounded-lg" /></div>
    </div>
  );
}

/** A drawer that can't show the form yet: why, and what to do */
function Notice({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border px-6 py-5 pr-14"><h2 className="text-h3 font-semibold text-foreground">{title}</h2></div>
      <div className="flex flex-1 flex-col items-start gap-4 px-6 py-8">
        <p className="max-w-prose text-body text-fg-muted">{body}</p>
        {children}
      </div>
    </div>
  );
}
