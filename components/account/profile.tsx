"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft02Icon, FloppyDiskIcon, InformationCircleIcon, Refresh01Icon, Undo02Icon } from "@hugeicons/core-free-icons";
import { AccountPage, Face, PageTitle, panel } from "@/components/account/ui";
import { Bone, btn, btnGhost, btnSolid, control } from "@/components/setup/ui";
import type { ApiError } from "@/lib/http";
import { accountPaths } from "@/lib/setup-sections";
import { cn } from "@/lib/utils";
import { meQuery } from "@/services/auth.service";
import { getProfile, PROFILE_KEY, updateProfile, type Profile, type Values } from "@/services/account.service";

type Field = { key: string; label: string; kind?: "select" | "date" | "tel" | "textarea"; hint?: string; wide?: boolean };

// keyed-backend staff.serializer PERSONAL and CONTACT: what a person can change about themselves
const PERSONAL: Field[] = [
  { key: "salutation", label: "Salutation", kind: "select", hint: "Shown before your name." },
  { key: "gender", label: "Gender", kind: "select" },
  { key: "date_of_birth", label: "Date of birth", kind: "date" },
  { key: "blood_group", label: "Blood group", kind: "select" },
  { key: "marital_status", label: "Marital status", kind: "select" },
  { key: "nationality", label: "Nationality" },
];
const CONTACT: Field[] = [
  { key: "mobile_no", label: "Mobile", kind: "tel" },
  { key: "phone_no", label: "Other phone", kind: "tel" },
  { key: "address", label: "Address", kind: "textarea", wide: true },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "country", label: "Country" },
];

const longDate = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : null);

/** Your profile, the same for every role: personal and contact details you can change, and the work record your school keeps */
export function ProfileScreen() {
  const pathname = usePathname();
  const q = useQuery({ queryKey: PROFILE_KEY, queryFn: getProfile, staleTime: 5 * 60_000 });

  return (
    <AccountPage>
      <Link href={accountPaths(pathname).settings} className="-mb-4 inline-flex min-h-11 w-fit items-center gap-2 rounded-pill text-small font-semibold text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:outline-focus">
        <HugeiconsIcon icon={ArrowLeft02Icon} className="size-4" aria-hidden /> Settings
      </Link>
      <PageTitle title="Personal details" sub="Update your personal and contact details." />
      {q.error ? (
        <div role="alert" className={cn(panel, "flex flex-wrap items-center gap-3 border-error p-4")}>
          <p className="flex-1 text-small text-error">Your profile didn&apos;t load: {q.error.message}</p>
          <button type="button" className={btn} onClick={() => void q.refetch()}><HugeiconsIcon icon={Refresh01Icon} className="size-4" aria-hidden /> Try again</button>
        </div>
      ) : !q.data ? (
        <div className="grid gap-6 lg:grid-cols-3" aria-busy aria-label="Loading your profile">
          <Bone className="h-96 lg:col-span-2" />
          <Bone className="h-64" />
        </div>
      ) : (
        // key: a saved profile starts the form again from what the server kept
        <ProfileForm key={JSON.stringify([q.data.personal, q.data.contact])} data={q.data} />
      )}
    </AccountPage>
  );
}

function ProfileForm({ data }: { data: Profile }) {
  const qc = useQueryClient();
  const initial: Values = { ...data.personal, ...data.contact };
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [saved, setSaved] = useState(false);
  const changed = Object.keys(values).filter((k) => (values[k] ?? "") !== (initial[k] ?? ""));
  const name = data.name || data.email;

  const set = (k: string, v: string) => {
    setValues((p) => ({ ...p, [k]: v }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([key]) => key !== k)));
    setSaved(false);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setProblem(undefined);
    try {
      const next = await updateProfile(Object.fromEntries(changed.map((k) => [k, values[k] ?? ""])));
      qc.setQueryData(PROFILE_KEY, next);
      void qc.invalidateQueries({ queryKey: meQuery.queryKey });
      setSaved(true);
    } catch (error) {
      const e = error as ApiError;
      setErrors(e.fields ?? {});
      setProblem(Object.keys(e.fields ?? {}).length ? "Check the highlighted fields." : e.message);
    } finally {
      setSaving(false);
    }
  };

  const work: [string, string | null][] = [
    ["Employee ID", data.work.employee_id],
    ["Designation", data.work.designation],
    ["Department", data.work.department],
    ["Joined", longDate(data.work.joining_date)],
    ["Reports to", data.work.reporting_authority],
  ];

  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <div className={cn(panel, "overflow-hidden lg:col-span-2")}>
        <header className="flex items-center gap-5 border-b border-line px-6 py-5">
          <Face name={name} src={data.photo_url} />
          <div className="min-w-0">
            <h2 className="truncate text-h2 font-bold tracking-tight text-fg">{values.salutation ? `${values.salutation} ` : ""}{name}</h2>
            <p className="truncate text-small text-fg-muted">{[data.work.designation || data.role, data.campus?.trim()].filter(Boolean).join(", ")}</p>
            {data.name && <p className="truncate text-small text-fg-muted">{data.email}</p>}
          </div>
        </header>

        {!data.editable && (
          <p role="status" className="flex items-start gap-3 border-b border-line bg-accent-soft px-6 py-4 text-small text-fg">
            <HugeiconsIcon icon={InformationCircleIcon} className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            Your account is the school&apos;s admin login, which has no staff record to keep personal details on. Counsellors, finance and other staff can fill these in.
          </p>
        )}

        <form onSubmit={save} noValidate>
          <Group title="Personal details" fields={PERSONAL} data={data} values={values} errors={errors} onChange={set} />
          <Group title="Contact" fields={CONTACT} data={data} values={values} errors={errors} onChange={set} />
          {data.editable && (
            <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-surface/95 px-6 py-3 backdrop-blur">
              <span className={cn("mr-auto text-small", problem ? "text-error" : "text-fg-muted")} role={problem ? "alert" : undefined} aria-live="polite">
                {problem ?? (changed.length ? `${changed.length} unsaved ${changed.length === 1 ? "change" : "changes"}` : saved ? "Profile saved" : "All changes saved")}
              </span>
              {changed.length > 0 && (
                <button type="button" disabled={saving} className={btnGhost} onClick={() => { setValues(initial); setErrors({}); setProblem(undefined); }}>
                  <HugeiconsIcon icon={Undo02Icon} className="size-4" aria-hidden /> Discard
                </button>
              )}
              <button type="submit" disabled={!changed.length || saving} title={changed.length ? undefined : "Change a field first"} className={cn(btnSolid, "disabled:cursor-not-allowed")}>
                <HugeiconsIcon icon={FloppyDiskIcon} className="size-4" aria-hidden /> {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          )}
        </form>
      </div>

      <aside className="flex flex-col gap-6">
        <section className={cn(panel, "p-5")}>
          <h2 className="text-body font-semibold text-fg">Work</h2>
          <p className="mt-1 text-small text-fg-muted">Kept by your school office. Ask them to change it.</p>
          <dl className="mt-4 flex flex-col gap-3 text-small">
            {work.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-fg-muted">{label}</dt>
                <dd className={cn("text-right", value ? "font-semibold text-fg" : "text-fg-muted")}>{value ?? "Not set"}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className={cn(panel, "p-5")}>
          <h2 className="text-body font-semibold text-fg">Sign-in</h2>
          <dl className="mt-4 flex flex-col gap-3 text-small">
            {([["Email", data.email], ["Role", data.role], ["School", data.school], ["Campus", data.campus]] as const).map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-fg-muted">{label}</dt>
                <dd className={cn("min-w-0 truncate text-right", value ? "font-semibold text-fg" : "text-fg-muted")}>{value || "Not set"}</dd>
              </div>
            ))}
          </dl>
        </section>
      </aside>
    </div>
  );
}

function Group({ title, fields, data, values, errors, onChange }: {
  title: string; fields: Field[]; data: Profile; values: Values; errors: Record<string, string>; onChange: (k: string, v: string) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const choices = data.choices as Record<string, string[]>;
  return (
    <fieldset disabled={!data.editable} className="border-b border-line px-6 py-5 last-of-type:border-b-0">
      <legend className="sr-only">{title}</legend>
      <h3 aria-hidden className="mb-4 text-body font-semibold text-fg">{title}</h3>
      <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
        {fields.map((f) => {
          const id = `pf-${f.key}`;
          const err = errors[f.key];
          const value = values[f.key] ?? "";
          const common = {
            id, value, "aria-invalid": !!err,
            "aria-describedby": [err && `${id}-err`, f.hint && `${id}-hint`].filter(Boolean).join(" ") || undefined,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(f.key, e.target.value),
          };
          const box = cn(control, "bg-surface disabled:cursor-not-allowed disabled:opacity-60");
          return (
            <div key={f.key} className={cn("flex flex-col gap-1.5", f.wide && "sm:col-span-2")}>
              <label htmlFor={id} className="text-small font-semibold text-fg-muted">{f.label}</label>
              {f.kind === "select" ? (
                <select {...common} className={box}>
                  <option value="">Not set</option>
                  {/* An older value the list no longer offers stays as it is */}
                  {value && !(choices[f.key] ?? []).includes(value) && <option value={value}>{value}</option>}
                  {(choices[f.key] ?? []).map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              ) : f.kind === "textarea" ? (
                <textarea {...common} rows={2} className={cn(box, "h-auto py-2 leading-relaxed")} />
              ) : (
                <input {...common} type={f.kind === "date" ? "date" : f.kind === "tel" ? "tel" : "text"} max={f.kind === "date" ? today : undefined}
                  autoComplete={f.kind === "tel" ? "tel" : undefined} className={box} />
              )}
              {f.hint && <p id={`${id}-hint`} className="text-caption text-fg-muted">{f.hint}</p>}
              {err && <p id={`${id}-err`} className="text-caption text-error">{err}</p>}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
