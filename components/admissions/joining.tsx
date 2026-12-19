"use client";

import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { pageApplications } from "@/api/admissions.api";
import { familyHref } from "@/components/admissions/leads";
import { ago, Kpi, LoadError, PageTitle } from "@/components/admissions/ui";
import { Who } from "@/components/setup/data-table";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { admissionKeys, useCampus } from "@/services/admissions.service";

/*
 * Joining, after Keyed's Admissions v2 Joining: from an offer to the first day. Offers the family still has to answer,
 * accepted ones getting ready to join, and those who joined. One paged call per card (the first 50 of each).
 */

const STAGES = [
  { status: "offered", title: "Offer made", caption: "Waiting for the family to accept.", empty: "No offer waiting" },
  { status: "accepted", title: "Accepted, getting ready", caption: "Admission fee, documents and the joining date.", empty: "Nobody accepted yet" },
  { status: "joined", title: "Joined", caption: "Families ready for the first day.", empty: "Nobody has joined yet" },
] as const;

function useStage(status: string) {
  const campus = useCampus();
  return useQuery({
    queryKey: [...admissionKeys.applications, "joining", status, campus],
    queryFn: () => pageApplications({ page: 1, pageSize: 50, q: "", filters: { status, campus } }),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function JoiningPage() {
  const queries = [useStage(STAGES[0].status), useStage(STAGES[1].status), useStage(STAGES[2].status)];
  const stages = STAGES.map((s, i) => ({ ...s, q: queries[i] }));
  const n = (i: number) => stages[i].q.data?.count;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Joining" sub="Step 4. From an offer to the first day: who still has to accept, who is getting ready, and who has joined." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi label="Offers waiting" value={n(0)} sub="Family to accept" />
        <Kpi label="Accepted" value={n(1)} sub="Getting ready to join" />
        <Kpi label="Joined" value={n(2)} sub="Ready for the first day" />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        {stages.map((s) => <StageCard key={s.status} {...s} />)}
      </div>
    </div>
  );
}

function StageCard({ title, caption, empty, q }: (typeof STAGES)[number] & { q: ReturnType<typeof useStage> }) {
  const campus = useCampus();
  const rows = q.data?.results;
  return (
    <Card className="gap-3 p-5">
      <div>
        <h2 className="text-h3 font-bold tracking-tight">{title}{q.data ? <span className="ml-2 text-small font-medium text-muted-foreground tabular-nums">{q.data.count}</span> : null}</h2>
        <p className="text-small text-muted-foreground">{caption}</p>
      </div>
      {q.error && !q.data ? <LoadError what={title} message={(q.error as ApiError).message} retry={() => void q.refetch()} />
        : !rows ? <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 rounded-2xl" />)}</div>
          : rows.length ? (
            <ul className="-mx-2 flex flex-col">
              {rows.map((a) => (
                <li key={a.id}>
                  <Link href={familyHref(a.family, campus)} className="flex items-center justify-between gap-3 rounded-2xl px-2 py-2 transition-colors duration-150 hover:bg-muted focus-visible:outline-2 focus-visible:outline-focus">
                    <Who name={a.child_name || a.family_name} sub={[a.grade_name, a.family_name].filter(Boolean).join(" · ")} />
                    <span className="shrink-0 text-caption text-muted-foreground">{ago(a.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-2xl bg-secondary px-4 py-6 text-center text-small text-muted-foreground">{empty}</p>}
    </Card>
  );
}
