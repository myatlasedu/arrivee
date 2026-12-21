"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon, Building03Icon, School01Icon, Search01Icon, Tick02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { findFamilies, type FamilyMatch, type VisitInput } from "@/api/gate.api";
import { LoadError, PageTitle } from "@/components/admissions/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group } from "@/components/setup/inspector";
import { control, Segmented } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useCreateVisit, useDesk, useDeskArea, useDeskPath, useGateOptions } from "@/services/gate.service";
import { useSetup } from "@/store/setup.store";
import { VisitorFile } from "@/components/reception/ui";

/*
 * Add a visitor, after myaisee's gate app: choose Parent or General visitor. A parent is found by their mobile number
 * on the school's families, then the child they've come about. Anyone else fills in the visitor form. Both open the pass.
 */

const Back = ({ href, onClick }: { href?: string; onClick?: () => void }) =>
  href ? <Link href={href} className="inline-flex w-fit items-center gap-1 text-small text-muted-foreground hover:text-foreground"><HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden /> Back</Link>
    : <button type="button" onClick={onClick} className="inline-flex w-fit items-center gap-1 text-small text-muted-foreground hover:text-foreground"><HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden /> Back</button>;

export function ChooseVisitor() {
  const GATE_PATH = useDeskPath();
  const reception = useDeskArea() === "reception";
  const card = (href: string, icon: typeof UserGroupIcon, title: string, body: string) => (
    <Link href={href} className="group rounded-4xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      <Card className="h-full items-center gap-3 p-8 text-center transition-colors duration-150 group-hover:bg-muted/60">
        <span className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent transition-colors duration-150 group-hover:bg-accent group-hover:text-on-accent"><HugeiconsIcon icon={icon} className="size-8" aria-hidden /></span>
        <b className="text-h3 font-bold">{title}</b>
        <span className="max-w-60 text-small text-muted-foreground">{body}</span>
        <span className="mt-1 inline-flex items-center gap-1 text-caption font-semibold text-accent">
          Continue <HugeiconsIcon icon={ArrowRight01Icon} className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
        </span>
      </Card>
    </Link>
  );
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Back href={GATE_PATH} />
      <PageTitle title="Add a visitor" sub={reception ? "Who is at the desk? Choose one to carry on." : "Who is at the gate? Choose one to carry on."} />
      <div className={cn("grid gap-4", reception ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {card(`${GATE_PATH}/add/parent`, UserGroupIcon, "Parent", "A family the school knows. Find them by their mobile number.")}
        {card(`${GATE_PATH}/add/general`, Building03Icon, "General visitor", "A meeting, a delivery, a contractor or anyone else.")}
        {reception && card(`${GATE_PATH}/enquiry`, School01Icon, "Admission enquiry", "A family asking about admission. Hand them to the admissions team.")}
      </div>
    </div>
  );
}

/* ---------------- parent ---------------- */

export function ParentVisitor() {
  const router = useRouter();
  const GATE_PATH = useDeskPath();
  const area = useDeskArea();
  const [phone, setPhone] = useState("");
  const [looking, setLooking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [matches, setMatches] = useState<FamilyMatch[] | null>(null);
  const [familyId, setFamilyId] = useState<number | null>(null);
  const [childId, setChildId] = useState<number | null>(null);
  const family = matches?.find((f) => f.id === familyId);
  const child = family?.children.find((c) => c.id === childId);

  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem(undefined);
    setLooking(true);
    try {
      const found = await findFamilies(area, phone);
      if (!found.length) {
        // Nobody with this number: carry on as a general visitor, number filled in
        router.push(`${GATE_PATH}/add/general?phone=${encodeURIComponent(phone)}`);
        return;
      }
      setMatches(found);
      setFamilyId(found[0].id);
      setChildId(found[0].children[0]?.id ?? null);
    } catch (err) {
      setProblem((err as ApiError).fields?.phone ?? (err as Error).message);
    } finally {
      setLooking(false);
    }
  };

  if (family) return <ParentConfirm family={family} child={child} pick={setChildId} others={matches!.length > 1 ? () => setFamilyId(null) : undefined} back={() => setMatches(null)} />;

  if (matches) return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <Back onClick={() => setMatches(null)} />
      <PageTitle title="Which family?" sub={`${matches.length} families have this number.`} />
      <Card className="gap-0 p-2">
        {matches.map((f) => (
          <button key={f.id} type="button" onClick={() => { setFamilyId(f.id); setChildId(f.children[0]?.id ?? null); }}
            className="flex items-center justify-between gap-3 rounded-2xl px-3 py-3 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus">
            <span>
              <b className="block text-small font-semibold">{f.name || f.email}</b>
              <span className="text-caption text-muted-foreground">
                {[f.children.map((c) => c.name).join(", ") || "No child added yet", f.name && f.email && f.email].filter(Boolean).join(" · ")}
              </span>
            </span>
            <HugeiconsIcon icon={ArrowRight01Icon} className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        ))}
      </Card>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <Back href={`${GATE_PATH}/add`} />
      <PageTitle title="Parent" sub="Enter the mobile number the family gave the school." />
      <Card className="p-6">
        <form onSubmit={(e) => void find(e)} className="flex flex-col gap-4">
          <Labelled id="p-phone" label="Mobile number" error={problem}>
            <input id="p-phone" type="tel" inputMode="numeric" autoFocus value={phone} placeholder="98765 43210" aria-invalid={!!problem} className={control}
              onChange={(e) => { setPhone(e.target.value); setProblem(undefined); }} />
          </Labelled>
          <Button type="submit" size="lg" disabled={looking || phone.replace(/\D/g, "").length < 10}>
            <HugeiconsIcon icon={Search01Icon} data-icon="inline-start" /> {looking ? "Finding…" : "Find the family"}
          </Button>
          <p className="text-caption text-muted-foreground">No match? You carry on as a general visitor, with the number filled in.</p>
        </form>
      </Card>
    </div>
  );
}

function ParentConfirm({ family, child, pick, others, back }: { family: FamilyMatch; child?: FamilyMatch["children"][number]; pick: (id: number) => void; others?: () => void; back: () => void }) {
  const router = useRouter();
  const GATE_PATH = useDeskPath();
  const desk = useDesk().data;
  const create = useCreateVisit();
  const notify = useSetup((s) => s.notify);
  const [name, setName] = useState(family.name);
  const [party, setParty] = useState(1);
  const campus = child?.campus ?? desk?.campuses[0]?.id;
  const gate = desk?.gate ?? desk?.gates.find((g) => g.campus === campus)?.id ?? null;

  const save = async () => {
    if (!campus) return;
    try {
      const v = await create.mutateAsync({ campus, gate, purpose: "parent", name: name.trim(), phone_number: family.phone, email: family.email, party_size: party, application: child?.id });
      notify(`${v.name} added. Pass ${v.pass_code}`);
      router.push(`${GATE_PATH}/visitors/${v.id}`);
    } catch { /* shown below */ }
  };

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <Back onClick={others ?? back} />
      <PageTitle title={family.name || family.email} sub={[family.phone, family.email].filter(Boolean).join(" · ")} />
      <Card className="gap-4 p-6">
        <b className="text-small font-semibold">Here about</b>
        {family.children.length ? (
          <div className="flex flex-col gap-2">
            {family.children.map((c) => (
              <button key={c.id} type="button" aria-pressed={c.id === child?.id} onClick={() => pick(c.id)}
                className={cn("flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-focus",
                  c.id === child?.id ? "border-accent bg-accent-soft" : "hover:bg-muted")}>
                <span><b className="block text-small font-semibold">{c.name || "Child not named yet"}</b><span className="text-caption text-muted-foreground">{[c.grade, c.status].filter(Boolean).join(" · ")}</span></span>
                {c.id === child?.id && <HugeiconsIcon icon={Tick02Icon} className="size-4 shrink-0 text-accent" aria-hidden />}
              </button>
            ))}
          </div>
        ) : <p className="text-small text-muted-foreground">No child added yet: this visit is for the family.</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2"><Labelled id="pc-name" label="Visitor's name"><input id="pc-name" value={name} onChange={(e) => setName(e.target.value)} className={control} /></Labelled></div>
          <Labelled id="pc-party" label="People"><input id="pc-party" type="number" min={1} max={20} value={party} onChange={(e) => setParty(Math.max(1, Number(e.target.value) || 1))} className={control} /></Labelled>
        </div>
        {create.error && <p role="alert" className="text-small text-destructive">{(create.error as ApiError).message}</p>}
        <Button size="lg" disabled={!name.trim() || !campus || create.isPending} onClick={() => void save()}>{create.isPending ? "Adding…" : "Add and show the pass"}</Button>
      </Card>
    </div>
  );
}

/* ---------------- general visitor ---------------- */

const FIELDS: Record<string, string> = { name: "name", phone_number: "phone", email: "email", campus: "campus", gate: "gate", host: "host", purpose: "purpose", id_last4: "id_last4", expected_at: "expected_at" };

export function GeneralVisitor() {
  const router = useRouter();
  const GATE_PATH = useDeskPath();
  const reception = useDeskArea() === "reception";
  const params = useSearchParams();
  const desk = useDesk();
  const options = useGateOptions();
  const create = useCreateVisit();
  const notify = useSetup((s) => s.notify);
  const [v, setV] = useState({ badge: "", photo: "", idDoc: "", name: params.get("name") ?? "", phone: params.get("phone") ?? "", email: params.get("email") ?? "", company: params.get("company") ?? "", purpose: "meeting", host: "", party: 1, id_type: "", id_last4: "", vehicle: "", campus: "", gate: "", when: "now", at: "", notes: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<typeof v>) => { setV({ ...v, ...patch }); setErrors({}); };
  const d = desk.data;
  const campus = v.campus || String(d?.campuses[0]?.id ?? "");
  const gates = d?.gates.filter((g) => String(g.campus) === campus) ?? [];
  const gate = v.gate || String(d?.gate && gates.some((g) => g.id === d.gate) ? d.gate : gates[0]?.id ?? "");
  const hosts = options.data?.hosts.filter((h) => String(h.campus) === campus) ?? [];

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!v.name.trim()) local.name = "Enter the visitor's name";
    if (v.phone.replace(/\D/g, "").length < 10) local.phone = "Enter a 10-digit mobile number";
    if (v.when === "later" && !v.at) local.expected_at = "Choose when they're coming";
    if (Object.keys(local).length) return setErrors(local);
    const body: VisitInput = {
      campus: Number(campus), gate: gate ? Number(gate) : null, purpose: v.purpose, name: v.name.trim(), phone_number: v.phone, email: v.email.trim(),
      company: v.company.trim(), party_size: v.party, host: v.host ? Number(v.host) : null, id_type: v.id_type, id_last4: v.id_last4.trim(),
      vehicle_number: v.vehicle.trim().toUpperCase(), notes: v.notes.trim(), expected_at: v.when === "later" ? new Date(v.at).toISOString() : undefined,
      ...(reception ? { badge_number: v.badge.trim(), photo_key: v.photo, id_document_key: v.idDoc } : {}),
    };
    try {
      const visit = await create.mutateAsync(body);
      notify(`${visit.name} added. Pass ${visit.pass_code}`);
      router.push(`${GATE_PATH}/visitors/${visit.id}`);
    } catch (err) {
      setErrors(Object.fromEntries(Object.entries((err as ApiError).fields ?? {}).map(([k, m]) => [FIELDS[k] ?? k, m])));
    }
  };

  if (desk.isPending || options.isPending) return <div className="mx-auto flex w-full max-w-2xl flex-col gap-4"><Skeleton className="h-9 w-60" /><Skeleton className="h-96 rounded-4xl" /></div>;
  const failed = desk.error ?? options.error;
  if (failed) return <LoadError what="The visitor form" message={(failed as ApiError).message} retry={() => { void desk.refetch(); void options.refetch(); }} />;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <Back href={`${GATE_PATH}/add`} />
      <PageTitle title="General visitor" sub="A walk-in now, or an appointment for later. Reception approves visitors a guard adds." />
      <Card className="p-6">
        <form onSubmit={(e) => void save(e)} noValidate className="flex flex-col">
          <Group title="Who's visiting">
            <div className="grid gap-4 sm:grid-cols-2">
              <Labelled id="g-name" label={<>Name<span className="text-error"> *</span></>} error={errors.name}>
                <input id="g-name" autoFocus value={v.name} aria-invalid={!!errors.name} className={control} onChange={(e) => set({ name: e.target.value })} />
              </Labelled>
              <Labelled id="g-phone" label={<>Mobile number<span className="text-error"> *</span></>} error={errors.phone}>
                <input id="g-phone" type="tel" inputMode="numeric" value={v.phone} placeholder="98765 43210" aria-invalid={!!errors.phone} className={control} onChange={(e) => set({ phone: e.target.value })} />
              </Labelled>
              <Labelled id="g-email" label="Email" error={errors.email}><input id="g-email" type="email" value={v.email} className={control} onChange={(e) => set({ email: e.target.value })} /></Labelled>
              <Labelled id="g-company" label="Company or organisation"><input id="g-company" value={v.company} className={control} onChange={(e) => set({ company: e.target.value })} /></Labelled>
              <Labelled id="g-party" label="People"><input id="g-party" type="number" min={1} max={50} value={v.party} className={control} onChange={(e) => set({ party: Math.max(1, Number(e.target.value) || 1) })} /></Labelled>
            </div>
          </Group>

          <Group title="The visit">
            <div className="grid gap-4 sm:grid-cols-2">
              <Labelled id="g-purpose" label="Purpose" error={errors.purpose}>
                <Select id="g-purpose" value={v.purpose} onChange={(e) => set({ purpose: e.target.value })}>{options.data?.purposes.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>
              </Labelled>
              {hosts.length > 0 && (
                <Labelled id="g-host" label="Meeting with" error={errors.host}>
                  <Select id="g-host" value={v.host} onChange={(e) => set({ host: e.target.value })}>
                    <option value="">No one in particular</option>
                    {hosts.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                  </Select>
                </Labelled>
              )}
              {(d?.campuses.length ?? 0) > 1 && (
                <Labelled id="g-campus" label="Campus" error={errors.campus}>
                  <Select id="g-campus" value={campus} onChange={(e) => set({ campus: e.target.value, gate: "", host: "" })}>{d?.campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
                </Labelled>
              )}
              {gates.length > 1 && (
                <Labelled id="g-gate" label="Gate" error={errors.gate}>
                  <Select id="g-gate" value={gate} onChange={(e) => set({ gate: e.target.value })}>{gates.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Select>
                </Labelled>
              )}
            </div>
          </Group>

          <Group title="ID and vehicle">
            <div className="grid gap-4 sm:grid-cols-2">
              <Labelled id="g-idtype" label="ID seen">
                <Select id="g-idtype" value={v.id_type} onChange={(e) => set({ id_type: e.target.value, id_last4: "" })}>
                  <option value="">None</option>
                  {options.data?.id_types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </Labelled>
              <Labelled id="g-idlast" label="ID, last 4 characters" error={errors.id_last4}>
                <input id="g-idlast" maxLength={4} value={v.id_last4} placeholder={v.id_type ? "Last 4 only" : "Choose an ID first"} disabled={!v.id_type} className={control} onChange={(e) => set({ id_last4: e.target.value })} />
              </Labelled>
              <Labelled id="g-vehicle" label="Vehicle number"><input id="g-vehicle" value={v.vehicle} placeholder="DL 01 AB 1234" className={control} onChange={(e) => set({ vehicle: e.target.value })} /></Labelled>
              {reception && <Labelled id="g-badge" label="Badge number"><input id="g-badge" value={v.badge} placeholder="Badge handed out" className={control} onChange={(e) => set({ badge: e.target.value })} /></Labelled>}
            </div>
            {reception && (
              <div className="grid gap-4 pt-4 sm:grid-cols-2">
                <VisitorFile id="g-photo" kind="visitor_photo" label="Visitor photo" value={v.photo} onChange={(photo) => set({ photo })} />
                <VisitorFile id="g-iddoc" kind="visitor_id" label="ID copy" value={v.idDoc} onChange={(idDoc) => set({ idDoc })} />
              </div>
            )}
          </Group>

          <Group title="When">
            <Segmented
              label="When"
              value={v.when}
              onChange={(when) => set({ when })}
              options={[{ value: "now", label: "Here now" }, { value: "later", label: "Coming later" }]}
            />
            {v.when === "later" && (
              <Labelled id="g-at" label="Date and time" error={errors.expected_at}>
                <input id="g-at" type="datetime-local" value={v.at} aria-invalid={!!errors.expected_at} className={cn(control, "max-w-72")} onChange={(e) => set({ at: e.target.value })} />
              </Labelled>
            )}
          </Group>

          <Group title="Notes">
            <Textarea id="g-notes" rows={3} value={v.notes} placeholder="Anything the desk should know" onChange={(e) => set({ notes: e.target.value })} />
          </Group>

          <div className="flex flex-col gap-3 pt-6">
            {create.error && !Object.keys(errors).length && <p role="alert" className="text-small text-destructive">{(create.error as ApiError).message}</p>}
            <Button type="submit" size="lg" disabled={create.isPending}>{create.isPending ? "Adding…" : "Add and show the pass"}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
