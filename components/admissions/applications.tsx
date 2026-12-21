"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { File01Icon } from "@hugeicons/core-free-icons";
import { pageApplications, type ApplicationRow } from "@/api/admissions.api";
import { familyHref } from "@/components/admissions/leads";
import { APPLICATION_STATUSES, ago, dateOnly, StatusPill } from "@/components/admissions/ui";
import { DataTable, Two, Who } from "@/components/setup/data-table";
import { Select as Picker, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { admissionKeys, useCampus, useDeleteApplications, useStages } from "@/services/admissions.service";
import { useSetup } from "@/store/setup.store";

/*
 * Applications, after Keyed's Admissions v2 journey pages: every child's application, walked in the order of this
 * school's published journey. Stage tabs (with how many are on each now), then a step or status within it.
 */

export function ApplicationsPage() {
  const router = useRouter();
  const campus = useCampus();
  const stages = useStages();
  const remove = useDeleteApplications();
  const notify = useSetup((s) => s.notify);
  // Analytics links here with a step already picked
  const asked = useSearchParams();
  const [stage, setStage] = useState(asked.get("stage") || "all");
  const [step, setStep] = useState(asked.get("step") || "all");
  const [status, setStatus] = useState("all");
  const steps = stages.data?.flatMap((g) => g.steps) ?? [];
  const stepTitle = (id: string) => steps.find((s) => s.id === id)?.title ?? id;
  const inStage = stages.data?.find((g) => g.id === stage)?.steps ?? [];
  const count = (n: number) => <span className="ml-1 tabular-nums opacity-70">{n}</span>;

  return (
    <DataTable<ApplicationRow>
      title="Applications"
      sub="Every child applying, in the order of your journey. Pick a stage to see who is on each of its steps."
      toolbar={
        stages.isPending ? <Skeleton className="h-8 w-80 rounded-pill" /> : (
          <>
            <ToggleGroup size="sm" spacing={0} value={[stage]} aria-label="Stage" className="rounded-pill bg-secondary p-0.5"
              onValueChange={(v) => { if (v[0]) { setStage(v[0]); setStep("all"); } }}>
              <ToggleGroupItem value="all" className="px-3 aria-pressed:bg-foreground aria-pressed:text-background">All</ToggleGroupItem>
              {stages.data?.map((g) => (
                <ToggleGroupItem key={g.id} value={g.id} className="px-3 aria-pressed:bg-foreground aria-pressed:text-background">
                  {g.label}{count(g.steps.reduce((n, s) => n + s.n, 0))}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {stage !== "all" && inStage.length > 1 && (
              <Picker value={step} onValueChange={(v) => setStep(v ?? "all")}>
                <SelectTrigger size="sm" aria-label="Step" className="min-w-40"><SelectValue>{(v: string) => (v === "all" ? "Every step" : stepTitle(v))}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">Every step</SelectItem>
                    {inStage.map((s) => <SelectItem key={s.id} value={s.id}>{s.title} ({s.n})</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Picker>
            )}
            {stage === "all" && (
              <Picker value={status} onValueChange={(v) => setStatus(v ?? "all")}>
                <SelectTrigger size="sm" aria-label="Status" className="min-w-36"><SelectValue>{(v: string) => (v === "all" ? "Every status" : APPLICATION_STATUSES.find(([k]) => k === v)?.[1])}</SelectValue></SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">Every status</SelectItem>
                    {APPLICATION_STATUSES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectGroup>
                </SelectContent>
              </Picker>
            )}
          </>
        )
      }
      queryKey={admissionKeys.applications}
      filters={{
        campus,
        stage: stage === "all" ? "" : stage,
        step: step === "all" ? "" : step,
        status: stage === "all" && status !== "all" ? status : "",
      }}
      fetchPage={pageApplications}
      rowKey={(a) => String(a.id)}
      onOpen={(a) => router.push(familyHref(a.family, campus))}
      onDeleteRows={async (rows) => {
        await remove.mutateAsync(rows.map((a) => a.id));
        notify(`Removed ${rows.length} ${rows.length === 1 ? "application" : "applications"}`);
      }}
      noun={["application", "applications"]}
      search="Search child, parent, email, phone or reference"
      empty={{ icon: File01Icon, title: "No applications here", body: "Applications start when a family adds a child, or when you add one from Leads." }}
      columns={[
        { key: "child", label: "Child", cell: (a) => <Who name={a.child_name || "Child not named yet"} sub={a.reference} /> },
        { key: "family", label: "Family", hideBelow: "md", cell: (a) => <Two top={a.family_name || a.family_email} sub={a.family_phone || a.family_email} /> },
        { key: "class", label: "Class", hideBelow: "lg", cell: (a) => <Two top={a.grade_name || "Grade not chosen"} sub={[a.campus_name, a.academic_year_name].filter(Boolean).join(" · ")} /> },
        { key: "step", label: "Step", cell: (a) => (a.status === "in_progress" ? <Two top={stepTitle(a.current_step) || "All steps done"} /> : <span className="text-muted-foreground">–</span>) },
        { key: "status", label: "Status", cell: (a) => <StatusPill status={a.status} label={a.status_label} /> },
        { key: "started", label: "Started", hideBelow: "sm", cell: (a) => <Two top={dateOnly(a.created_at)} sub={ago(a.created_at)} /> },
      ]}
    />
  );
}
