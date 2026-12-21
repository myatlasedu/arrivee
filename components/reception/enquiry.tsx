"use client";

import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { LoadError, PageTitle } from "@/components/admissions/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group } from "@/components/setup/inspector";
import { control } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { ApiError } from "@/lib/http";
import { RECEPTION_PATH } from "@/lib/setup-sections";
import { useDesk } from "@/services/gate.service";
import { useCreateEnquiry } from "@/services/reception.service";

/*
 * A walk-in admission enquiry: a family at the desk asking about admission, with no booking. Reception takes their
 * details; they land on the admissions team's Leads page as a walk-in, with the note, for a counsellor to follow up.
 */

const EMPTY = { name: "", phone: "", email: "", campus: "", note: "" };

export function WalkInEnquiry() {
  const desk = useDesk();
  const create = useCreateEnquiry();
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string>();
  const set = (patch: Partial<typeof EMPTY>) => { setF({ ...f, ...patch }); setErrors({}); };
  const campuses = desk.data?.campuses ?? [];
  const campus = f.campus || String(campuses[0]?.id ?? "");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!f.name.trim()) local.name = "Enter the parent's name";
    if (f.phone.replace(/\D/g, "").length < 10) local.phone = "Enter a 10-digit mobile number";
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) local.email = "Enter an email, so the family gets their portal link";
    if (Object.keys(local).length) return setErrors(local);
    try {
      const family = await create.mutateAsync({ name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), campus: campus ? Number(campus) : null, note: f.note.trim() });
      setSaved(family.name);
      setF(EMPTY);
    } catch (err) {
      setErrors((err as ApiError).fields ?? {});
    }
  };

  if (desk.isPending) return <div className="mx-auto flex w-full max-w-2xl flex-col gap-4"><Skeleton className="h-9 w-60" /><Skeleton className="h-96 rounded-4xl" /></div>;
  if (desk.error) return <LoadError what="The enquiry form" message={(desk.error as ApiError).message} retry={() => void desk.refetch()} />;

  if (saved) return (
    <Card className="mx-auto w-full max-w-xl items-center gap-3 p-8 text-center">
      <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-10 text-success" aria-hidden />
      <b className="text-h3 font-bold">{saved} is with the admissions team</b>
      <p className="text-small text-muted-foreground">They&apos;re on the Leads page as a walk-in. A counsellor will follow up; if one is free now, call them to the desk.</p>
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        <Button onClick={() => setSaved(undefined)}>Take another enquiry</Button>
        <Button variant="outline" render={<Link href={RECEPTION_PATH} />}>Back to today</Button>
      </div>
    </Card>
  );

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageTitle title="Admission enquiry" sub="A family asking about admission. Their details go to the admissions team as a walk-in lead." />
      <Card className="p-6">
        <form onSubmit={(e) => void save(e)} noValidate className="flex flex-col">
          <Group title="The family">
            <div className="grid gap-4 sm:grid-cols-2">
              <Labelled id="en-name" label={<>Parent&apos;s name<span className="text-error"> *</span></>} error={errors.name}>
                <input id="en-name" autoFocus value={f.name} aria-invalid={!!errors.name} className={control} onChange={(e) => set({ name: e.target.value })} />
              </Labelled>
              <Labelled id="en-phone" label={<>Mobile number<span className="text-error"> *</span></>} error={errors.phone}>
                <input id="en-phone" type="tel" inputMode="numeric" value={f.phone} aria-invalid={!!errors.phone} className={control} onChange={(e) => set({ phone: e.target.value })} />
              </Labelled>
              <Labelled id="en-email" label={<>Email<span className="text-error"> *</span></>} error={errors.email}>
                <input id="en-email" type="email" value={f.email} aria-invalid={!!errors.email} className={control} onChange={(e) => set({ email: e.target.value })} />
              </Labelled>
              {campuses.length > 1 && (
                <Labelled id="en-campus" label="Campus" error={errors.campus}>
                  <Select id="en-campus" value={campus} onChange={(e) => set({ campus: e.target.value })}>{campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
                </Labelled>
              )}
            </div>
          </Group>
          <Group title="What they asked">
            <Textarea id="en-note" rows={4} value={f.note} placeholder="Child's age or grade, when they want to join, questions for the counsellor" onChange={(e) => set({ note: e.target.value })} />
          </Group>
          <div className="flex flex-col gap-3 pt-6">
            {create.error && !Object.keys(errors).length && <p role="alert" className="text-small text-destructive">{(create.error as ApiError).message}</p>}
            <Button type="submit" size="lg" disabled={create.isPending}>{create.isPending ? "Sending…" : "Send to the admissions team"}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
