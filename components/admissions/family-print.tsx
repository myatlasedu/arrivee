"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { PrinterIcon } from "@hugeicons/core-free-icons";
import { Answers, journeySteps } from "@/components/admissions/family-file";
import { channelLabel } from "@/components/admissions/leads";
import { dateOnly, dateTime, inr, LoadError } from "@/components/admissions/ui";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { useFamily } from "@/services/admissions.service";
import { useSetup } from "@/store/setup.store";

/*
 * The family file as a document to print or save as PDF (the browser's own Save as PDF): the family, and each child's
 * application step by step with every answer, and their payments. The print dialog opens once it has loaded.
 */
export function FamilyPrint() {
  const id = Number(useParams<{ id: string }>().id);
  const { data, error, refetch } = useFamily(id);
  const school = useSetup((s) => s.school?.name);

  useEffect(() => {
    if (!data) return;
    const t = setTimeout(() => window.print(), 300);
    return () => clearTimeout(t);
  }, [data]);

  if (error && !data) return <LoadError what="This family" message={(error as ApiError).message} retry={() => void refetch()} />;
  if (!data) return <div aria-busy aria-label="Getting the document ready" className="flex flex-col gap-3"><Skeleton className="h-9 w-72" /><Skeleton className="h-96 rounded-2xl" /></div>;
  const { family, applications } = data;

  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-8 text-foreground">
      <div className="flex justify-end print:hidden">
        <Button onClick={() => window.print()}><HugeiconsIcon icon={PrinterIcon} data-icon="inline-start" /> Print or save as PDF</Button>
      </div>
      <header className="flex flex-col gap-1 border-b pb-4">
        <span className="text-caption font-semibold tracking-wider text-muted-foreground uppercase">{school ?? "Admissions"} · Family file</span>
        <h1 className="text-h1 font-bold tracking-tight">{family.name || family.email}</h1>
        <p className="text-small text-muted-foreground">
          {[family.email, family.phone, family.campus_name || "Campus not chosen", channelLabel(family.channel), `Lead since ${dateOnly(family.created_at)}`].filter(Boolean).join(" · ")}
        </p>
      </header>
      {!applications.length && <p className="text-small text-muted-foreground">No child added yet.</p>}
      {applications.map((a) => (
        <section key={a.id} className="flex break-before-page flex-col gap-4 first-of-type:break-before-auto">
          <div className="flex flex-col gap-1">
            <h2 className="text-h2 font-bold">{a.child_name || "Child not named yet"}</h2>
            <p className="text-small text-muted-foreground">{[a.reference, a.status_label, a.grade_name, a.academic_year_name, a.campus_name].filter(Boolean).join(" · ")}</p>
          </div>
          {journeySteps(a).map((st) => {
            const row = a.steps.find((p) => p.step_id === st.id);
            return (
              <div key={st.id} className="break-inside-avoid rounded-2xl border p-4">
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <h3 className="text-h3 font-semibold">{st.title}</h3>
                  <span className="text-caption text-muted-foreground">{row?.status === "done" ? `Done ${row.completed_at ? dateTime(row.completed_at) : ""}` : row?.status === "skipped" ? "Skipped" : row ? "In progress" : "Not started"}</span>
                </div>
                <Answers a={a} st={st} answers={row?.answers ?? {}} />
              </div>
            );
          })}
          {a.payments.length > 0 && (
            <div className="break-inside-avoid rounded-2xl border p-4">
              <h3 className="mb-2 text-h3 font-semibold">Payments</h3>
              <ul className="flex flex-col gap-1 text-small">
                {a.payments.map((p) => <li key={p.id}>{p.kind_label} · {inr(p.amount)} · {p.status === "success" ? `Paid ${p.paid_at ? dateOnly(p.paid_at) : ""}` : p.status.replace(/_/g, " ")}</li>)}
              </ul>
            </div>
          )}
        </section>
      ))}
    </article>
  );
}
