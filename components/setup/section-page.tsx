"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { Canvas } from "@/components/setup/canvas";
import { loadEmails } from "@/components/setup/emails";
import { Inspector } from "@/components/setup/inspector";
import { LoadProblem } from "@/components/setup/shell";
import { Drawer } from "@/components/setup/sheet-form";
import { Bone, btnSolid, useMounted } from "@/components/setup/ui";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ApiError } from "@/lib/http";
import { pathOf, sectionPath, SECTIONS, type SectionSlug } from "@/lib/setup-sections";
import { loadJourney } from "@/services/journey.service";
import { useQueryClient } from "@tanstack/react-query";
import { loadBase, loadGrades, loadPayments, loadSlots, loadTeam, loadYears } from "@/services/school.service";
import { useSetup } from "@/store/setup.store";

/** What each page fetches when it opens, after the school and campuses */
const LOADS: Partial<Record<SectionSlug, (() => Promise<unknown>)[]>> = {
  campuses: [loadTeam],
  grades: [loadGrades],
  "visit-slots": [loadSlots, loadTeam],
  payments: [loadPayments],
  fees: [loadYears, loadGrades],
  branding: [],
  // Emails live on the journey's steps, and their preview names a counsellor, a year and a grade
  emails: [loadYears, loadGrades, loadTeam, () => loadJourney().then(loadEmails)],
};

/**
 * The scrolling page under the header. Its content waits for the browser: the side menu's data (who is signed in, the
 * campuses) can arrive before the page has hydrated, and then it wouldn't match the loading state the server sent.
 */
export function PageBody({ children }: { children: React.ReactNode }) {
  const mounted = useMounted();
  return (
    // `relative` keeps visually hidden labels and file inputs inside the scrolling panel
    <main className="relative min-w-0 flex-1 overflow-y-auto bg-canvas [scrollbar-width:thin] print:overflow-visible">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:py-10">
        {/* Lists read the clock (React Query), so they render per visit, not at build time */}
        <Suspense fallback={<ListSkeleton />}>{mounted ? children : <ListSkeleton />}</Suspense>
      </div>
    </main>
  );
}

/** A list page's shape while it opens: title, search and a few rows */
function ListSkeleton() {
  return (
    <div aria-busy aria-label="Loading" className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2"><Skeleton className="h-7 w-48" /><Skeleton className="h-4 w-80 max-w-full" /></div>
        <Skeleton className="h-11 w-36 rounded-lg" />
      </div>
      <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3 px-6 py-4">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex flex-1 flex-col gap-2"><Skeleton className="h-3 w-32" /><Skeleton className="h-3 w-20" /></div>
            <Skeleton className="h-3 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

const LIST_KINDS: string[] = ["campuses", "people", "payments", "years", "grades", "slots", "fees", "branding", "emails"];

/** One part of Your school as its own page (/setup/<slug>), with its settings panel beside it */
export function SectionPage({ slug }: { slug: SectionSlug }) {
  const section = SECTIONS.find((s) => s.slug === slug)!;
  const school = useSetup((s) => s.school);
  // The page's own list, with nothing picked: the settings panel stays out of the way so the table gets the room
  const listOnly = useSetup((s) => LIST_KINDS.includes(s.sel.kind));
  const [error, setError] = useState<ApiError>();
  const [loaded, setLoaded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const qc = useQueryClient();

  useEffect(() => {
    const st = useSetup.getState();
    // Opened by a link to something on this page (a campus, a fee plan): keep it picked
    if (pathOf(st.sel) !== sectionPath(slug)) st.select(section.sel);
    let live = true;
    loadBase(qc)
      .then(() => Promise.all((LOADS[slug] ?? []).map((load) => load())))
      .then(() => live && setLoaded(true), (e: ApiError) => live && setError(e));
    return () => { live = false; };
  }, [slug, section, attempt, qc]);

  if (error) return <LoadProblem status={error.status} message={error.message} retry={() => { setError(undefined); setLoaded(false); setAttempt((n) => n + 1); }} />;

  if (!loaded)
    return (
      <div aria-busy aria-label={`Loading ${section.title.toLowerCase()}`} className="grid flex-1 gap-6 p-6 xl:grid-cols-3">
        <div className="flex flex-col gap-4 xl:col-span-2">
          <Bone className="h-10 w-1/2" />
          <Bone className="h-40" />
          <Bone className="h-40" />
        </div>
        <Bone className="hidden h-96 xl:block" />
      </div>
    );

  if (!school)
    return (
      <div className="mx-auto flex max-w-100 flex-1 flex-col items-center justify-center px-4 py-12 text-center">
        <h1 className="text-h2 font-semibold tracking-tight">No school set up yet</h1>
        <p className="mt-2 mb-6 text-body text-fg-muted">Set-up starts with your school and its campuses. It takes about a minute.</p>
        <Link href="/arrivee-setup" className={btnSolid}>Set up your school</Link>
      </div>
    );

  // Emails: the page shows the picked email's preview, so the drawer sits beside it (and the page makes room for it)
  const beside = slug === "emails" && !listOnly;

  return (
    <div className={cn("relative flex min-h-0 flex-1 transition-[padding] duration-200", beside && "lg:pr-120")}>
      <PageBody>
        <Canvas />
      </PageBody>
      {/* Anything picked on the page opens in the drawer; closing it goes back to the list */}
      <Drawer open={!listOnly} beside={beside} onClose={() => useSetup.getState().select(section.sel)}>
        <Inspector />
      </Drawer>
    </div>
  );
}
