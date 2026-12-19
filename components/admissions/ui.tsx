"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Refresh01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";

// Small pieces every admissions page shares, after Keyed's Admissions v2: headline tiles, section labels, pills

export const pct = (a: number, b: number) => `${b ? Math.round((100 * a) / b) : 0}%`;
export const of = (a: number, b: number) => `${a} of ${b} (${pct(a, b)})`;
export const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const inr = (v: string | number) => `₹${Number(v).toLocaleString("en-IN")}`;
export const dateTime = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
export const dateOnly = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** How long ago, in words ("Today", "3 days ago") */
export function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 30 ? `${days} days ago` : `${Math.floor(days / 30)} mo ago`;
}

export const Pill = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <span className={cn("inline-flex h-6 items-center rounded-pill px-2.5 text-caption font-semibold whitespace-nowrap", className ?? "bg-secondary text-muted-foreground")}>{children}</span>
);

/** An application's status, in its colour */
const STATUS_TONE: Record<string, string> = {
  in_progress: "bg-secondary text-foreground",
  offered: "bg-accent-soft text-accent",
  waitlisted: "bg-warn-soft text-warn",
  accepted: "bg-success-soft text-success",
  joined: "bg-success-soft text-success",
  not_offered: "bg-error-soft text-error",
  withdrawn: "bg-secondary text-muted-foreground",
};
export const StatusPill = ({ status, label }: { status: string; label: string }) => <Pill className={STATUS_TONE[status]}>{label}</Pill>;
export const APPLICATION_STATUSES = [
  ["in_progress", "In progress"], ["offered", "Offered"], ["waitlisted", "Waiting list"], ["not_offered", "Not offered"],
  ["accepted", "Accepted"], ["withdrawn", "Withdrawn"], ["joined", "Joined"],
] as const;

/** A headline number: label, the figure, and a line under it */
export function Kpi({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <Card className="gap-1 p-5">
      <span className="text-small text-muted-foreground">{label}</span>
      <b className="text-h2 font-bold tracking-tight tabular-nums text-foreground">{value ?? "–"}</b>
      {sub && <span className="text-caption text-muted-foreground">{sub}</span>}
    </Card>
  );
}

/** A section title above a card */
export const SectionLabel = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <h2 className={cn("mt-8 mb-3 text-caption font-semibold tracking-wider text-muted-foreground uppercase", className)}>{children}</h2>
);

/** A page title with its one line under it */
export const PageTitle = ({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) => (
  <header className="flex flex-wrap items-start justify-between gap-4">
    <div className="flex min-w-0 flex-col gap-2">
      <h1 className="text-h1 font-bold tracking-tight text-foreground">{title}</h1>
      {sub && <p className="max-w-prose text-small text-muted-foreground">{sub}</p>}
    </div>
    {children}
  </header>
);

/** What didn't load, and Try again */
export function LoadError({ what, message, retry }: { what: string; message: string; retry: () => void }) {
  return (
    <Empty role="alert">
      <EmptyHeader>
        <EmptyTitle>{what} didn&apos;t load</EmptyTitle>
        <EmptyDescription>{message}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button variant="outline" onClick={retry}><HugeiconsIcon icon={Refresh01Icon} data-icon="inline-start" /> Try again</Button></EmptyContent>
    </Empty>
  );
}
