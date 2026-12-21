"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { PlusSignIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { familyHref, LeadForm } from "@/components/admissions/leads";
import { ago, LoadError, PageTitle, pl } from "@/components/admissions/ui";
import { Chip, PAGE_SIZE, Pager } from "@/components/setup/data-table";
import { Drawer } from "@/components/setup/sheet-form";
import { Avatar } from "@/components/setup/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Skeleton } from "@/components/ui/skeleton";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { useCampus, useFamilyCards } from "@/services/admissions.service";

/*
 * Families, after Keyed's Admissions v2 Families: a card for every family with a child applying or joined, furthest
 * along first. One paged call per search and page; a card opens the family file.
 */

const GRID = "grid gap-4 md:grid-cols-2 xl:grid-cols-3";

export function FamiliesPage() {
  const router = useRouter();
  const campus = useCampus();
  const [text, setText] = useState("");
  const [page, setPage] = useState(1);
  const [capturing, setCapturing] = useState(false);
  const q = useDebounce(text.trim());
  // Another search or campus starts at page 1
  const [asked, setAsked] = useState(campus + q);
  if (asked !== campus + q) {
    setAsked(campus + q);
    setPage(1);
  }
  const { data, error, refetch, isFetching } = useFamilyCards(campus, q, page, PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Families" sub="Every family with a child applying or joined. Open a card to see the parents, each child, the journey step by step, payments and the visit." />
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="w-96 max-w-full bg-surface">
          <InputGroupAddon><HugeiconsIcon icon={Search01Icon} /></InputGroupAddon>
          <InputGroupInput type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search parent, child, phone, email or locality" aria-label="Search families" />
        </InputGroup>
        <span className="flex-1" />
        <Button onClick={() => setCapturing(true)}><HugeiconsIcon icon={PlusSignIcon} data-icon="inline-start" /> Capture a lead</Button>
      </div>

      {error && !data ? <LoadError what="The families" message={error.message} retry={() => void refetch()} /> : !data ? (
        <div role="status" aria-label="Loading families" className={GRID}>{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}</div>
      ) : !data.results.length ? (
        <Card><Empty><EmptyHeader>
          <EmptyTitle>{q ? "No family matches this search" : "No families yet"}</EmptyTitle>
          <EmptyDescription>{q ? "Try a shorter word, or another name." : "A family shows here once a child is added. Until then it is under Leads."}</EmptyDescription>
        </EmptyHeader></Empty></Card>
      ) : (
        <div className={cn("flex flex-col gap-4 transition-opacity duration-150", isFetching && "opacity-60")}>
          <p className="text-small text-muted-foreground" aria-live="polite">{pl(data.count, "family", "families")}, {pl(data.children_total, "child", "children")}. Furthest along first.</p>
          <div className={GRID}>
            {data.results.map((f) => (
              <Link key={f.id} href={familyHref(f.id, campus)}
                className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                <span className="flex min-w-0 items-center gap-3">
                  <Avatar name={f.parent} />
                  <span className="flex min-w-0 flex-col">
                    <b className="truncate text-body font-bold text-foreground">{f.parent}</b>
                    <span className="truncate text-caption text-muted-foreground">{[...new Set(f.children.map((c) => c.campus_name).filter(Boolean))].join(", ") || "Campus not chosen"}</span>
                  </span>
                </span>
                {f.children.map((c) => (
                  <span key={c.id} className="flex items-center justify-between gap-2 text-small">
                    <span className="min-w-0 truncate"><b className="font-semibold">{c.child || "Child not named yet"}</b> <span className="text-muted-foreground">{c.grade}</span></span>
                    <Chip tone={c.status === "joined" ? "success" : "accent"}>{c.label}{c.status === "in_progress" && ` · ${c.step}/${c.steps_total}`}</Chip>
                  </span>
                ))}
                <span className="mt-auto truncate text-caption text-muted-foreground">{f.locality && `${f.locality} · `}Last activity {ago(f.last_activity).toLowerCase()}</span>
              </Link>
            ))}
          </div>
          <Pager total={data.count} page={page} onPage={setPage} />
        </div>
      )}

      <Drawer open={capturing} onClose={() => setCapturing(false)}>
        {capturing && <LeadForm onDone={(id) => { setCapturing(false); if (id) router.push(familyHref(id, campus)); }} />}
      </Drawer>
    </div>
  );
}
