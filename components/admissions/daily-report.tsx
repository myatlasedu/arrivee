"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon } from "@hugeicons/core-free-icons";
import type { DailyReport } from "@/api/admissions.api";
import { inr, LoadError, PageTitle, Pill } from "@/components/admissions/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useCampus, useDailyReport } from "@/services/admissions.service";
import { useSetup } from "@/store/setup.store";

/*
 * Daily report, after Keyed's Admissions v2: the report each campus sends on WhatsApp. The first lines fill from the
 * live record (GET admissions/daily-report); the rest are typed by the counsellor and kept in this browser for the day.
 * All campuses: every campus's card. One campus: its card with the typed lines, beside the WhatsApp text to copy.
 */

/** Lines the counsellor types each day */
const TYPED: [string, string][] = [["meetings", "Parent meetings"], ["calls", "Calls made"], ["emails", "Emails sent"], ["other", "Anything else"]];
/** How many lines lines() fills */
const SYSTEM_LINES = 8;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** ["2026-12-20", "2026-12-21"] → "20, 21 Dec" */
const days = (ds: string[]) => {
  const by: Record<string, number[]> = {};
  ds.forEach((d) => (by[MON[+d.slice(5, 7) - 1]] ??= []).push(+d.slice(8)));
  return Object.entries(by).map(([m, n]) => `${n.join(", ")} ${m}`).join(", ");
};
const nil = (n: number, text: string) => (n ? text : "Nil");

function lines(r: DailyReport): [string, string][] {
  const pending = r.pending.reduce((n, p) => n + p.n, 0);
  return [
    ["Enquiry", `${r.enquiry.today ? `${r.enquiry.today} today` : "Nil today"}, ${r.enquiry.total} total`],
    ["Form sold", r.form_sold.total ? `${r.form_sold.total} total${r.form_sold.today ? `, ${r.form_sold.today} today` : ""}` : "Nil"],
    ["Campus visit", `${r.tour.today ? `${r.tour.today} today` : "Nil today"}, ${r.tour.done} done${r.tour.booked ? `, ${r.tour.booked} booked (${days(r.tour.booked_dates)})` : ""}`],
    ["Offer", nil(r.offers_open, `${r.offers_open} open`)],
    ["Admission", `${r.admission.done || "Nil"}${r.admission.fee_pending ? ` (${r.admission.fee_pending} accepted, fee pending)` : ""}`],
    ["Withdrawal", nil(r.withdrawn_today, `${r.withdrawn_today} today`)],
    ["Pending with school", nil(pending, `${pending} (${r.pending.map((p) => `${p.label} ${p.n}`).join(", ")})`)],
    ["Fees received", inr(r.fees_received)],
  ];
}

/** The typed lines for a campus, kept in this browser for today only */
function useTyped(campusId: number, date: string) {
  const key = `arrivee-dr-${date}-${campusId}`;
  const [typed, setTyped] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; }
  });
  const set = (k: string, v: string) => {
    const next = { ...typed, [k]: v };
    setTyped(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* storage off: it stays on screen until the page closes */ }
  };
  return [typed, set] as const;
}

function whatsapp(r: DailyReport, title: string, typed: Record<string, string>) {
  const out = [title, "", r.name, "", `NEW ADMISSIONS # ${String(r.new_admissions).padStart(2, "0")}`, ""];
  let i = 1;
  lines(r).forEach(([l, v]) => out.push(`${i++}. ${l} - ${v}`));
  TYPED.forEach(([k, l]) => out.push(`${i++}. ${l} - ${(typed[k] || "").trim() || "Nil"}`));
  return out.join("\n");
}

export function DailyReportPage() {
  const campus = useCampus();
  const { data, error, refetch } = useDailyReport();
  const title = data ? `DR ${data.date.split("-").reverse().join("-")}` : "";

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Daily report" sub="What each campus sends at the end of the day. The first lines fill from the system; type the rest.">
        <Pill>{`${SYSTEM_LINES} of ${SYSTEM_LINES + TYPED.length} lines filled by the system`}</Pill>
      </PageTitle>
      {error && !data ? <LoadError what="The daily report" message={(error as ApiError).message} retry={() => void refetch()} />
        : !data ? <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-96 rounded-4xl" /><Skeleton className="h-96 rounded-4xl" /></div>
          : campus && data.campuses[0] ? <One r={data.campuses[0]} title={title} date={data.date} />
            : <div className="grid items-start gap-4 lg:grid-cols-2">{data.campuses.map((r) => <ReportCard key={r.campus_id} r={r} title={title} date={data.date} />)}</div>}
    </div>
  );
}

function One({ r, title, date }: { r: DailyReport; title: string; date: string }) {
  const [typed, set] = useTyped(r.campus_id, date);
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <ReportCard r={r} title={title} date={date} edit={[typed, set]} />
      <Card className="gap-3 p-6">
        <b className="text-small font-semibold">WhatsApp text</b>
        <pre className="overflow-x-auto rounded-2xl bg-secondary p-4 font-mono text-caption leading-relaxed whitespace-pre-wrap text-foreground">{whatsapp(r, title, typed)}</pre>
      </Card>
    </div>
  );
}

function ReportCard({ r, title, date, edit }: { r: DailyReport; title: string; date: string; edit?: readonly [Record<string, string>, (k: string, v: string) => void] }) {
  const [stored] = useTyped(r.campus_id, date);
  const notify = useSetup((s) => s.notify);
  const typed = edit ? edit[0] : stored;
  const copy = async () => {
    try { await navigator.clipboard.writeText(whatsapp(r, title, typed)); notify("Copied for WhatsApp"); } catch { notify("Couldn't copy. Your browser blocked the clipboard."); }
  };
  let i = 1;
  return (
    <Card className="gap-0 p-0">
      <div className="flex items-center justify-between gap-3 border-b px-6 py-4">
        <div className="flex min-w-0 flex-col"><b className="text-small font-semibold">{title}</b><span className="truncate text-caption text-muted-foreground">{r.name}</span></div>
        <Button onClick={() => void copy()}><HugeiconsIcon icon={Copy01Icon} data-icon="inline-start" /> Copy for WhatsApp</Button>
      </div>
      <div className="flex items-center justify-between border-b px-6 py-3 text-small">
        <span className="text-caption font-semibold tracking-wider text-muted-foreground uppercase">New admissions</span>
        <b className={cn("text-h3 tabular-nums", !r.new_admissions && "text-muted-foreground")}>{String(r.new_admissions).padStart(2, "0")}</b>
      </div>
      <ol className="flex flex-col divide-y">
        {lines(r).map(([label, value]) => (
          <li key={label} className="flex items-baseline justify-between gap-4 px-6 py-3 text-small">
            <span className="shrink-0 text-muted-foreground">{i++}. {label}</span>
            <b className={cn("text-right font-semibold", value.startsWith("Nil") && "text-muted-foreground")}>{value}</b>
          </li>
        ))}
        {TYPED.map(([k, label]) => (
          <li key={k} className="flex items-center justify-between gap-4 px-6 py-2 text-small">
            <span className="shrink-0 text-muted-foreground">{i++}. {label}</span>
            {edit ? <Input value={typed[k] ?? ""} placeholder="Type here" aria-label={label} onChange={(e) => edit[1](k, e.target.value)} className="max-w-60" />
              : <span className="text-right text-muted-foreground">{(typed[k] || "").trim() || "Typed by the counsellor"}</span>}
          </li>
        ))}
      </ol>
    </Card>
  );
}
