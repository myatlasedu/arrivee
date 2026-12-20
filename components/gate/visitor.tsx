"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, PrinterIcon } from "@hugeicons/core-free-icons";
import { familyHref } from "@/components/admissions/leads";
import { LoadError } from "@/components/admissions/ui";
import { VisitActions, VisitStatus, whenOf } from "@/components/gate/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApiError } from "@/lib/http";
import { GATE_PATH } from "@/lib/setup-sections";
import { useDesk, usePass } from "@/services/gate.service";

/*
 * One visitor, after myaisee's visit pass: the pass to show or print (a QR of the pass code for the scanner), the
 * visit's details, its next action, and what happened when. One call: visits/<id>/pass/.
 */

export function VisitorPass() {
  const id = Number(useParams<{ id: string }>().id);
  const { data: v, error, refetch } = usePass(id);
  const desk = useDesk().data;

  if (error && !v) return <LoadError what="This visitor" message={(error as ApiError).message} retry={() => void refetch()} />;
  if (!v) return <div className="mx-auto flex w-full max-w-3xl flex-col gap-4"><Skeleton className="h-4 w-24" /><Skeleton className="h-96 rounded-4xl" /></div>;

  const rows: [string, React.ReactNode][] = [
    ["Purpose", v.child_name ? `${v.purpose_label}, about ${v.child_name}` : v.purpose_label],
    ["Meeting with", v.host_name || "No one in particular"],
    ["When", whenOf(v.expected_at)],
    ["Gate", [v.gate_name || "Any gate", v.campus_name].filter(Boolean).join(", ")],
    ["People", v.party_size],
    ["Mobile", v.phone_number],
    ["Email", v.email],
    ["Company", v.company],
    ["ID seen", v.id_type ? `${v.id_type_label}${v.id_last4 ? `, ending ${v.id_last4}` : ""}` : ""],
    ["Vehicle", v.vehicle_number],
    ["Notes", v.notes],
  ];
  const timeline = ([["Added", v.created_at, v.source_label], ["Checked in", v.checked_in_at, ""], ["Left", v.checked_out_at, ""]] as const).filter(([, at]) => at);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Link href={`${GATE_PATH}/visitors`} className="inline-flex w-fit items-center gap-1 text-small text-muted-foreground hover:text-foreground print:hidden">
        <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden /> Visitors
      </Link>

      <div className="grid items-start gap-4 md:grid-cols-5">
        {/* The pass: what prints */}
        <Card className="items-center gap-3 p-6 text-center md:col-span-2">
          <span className="text-caption font-semibold text-muted-foreground">Visit pass</span>
          {/* eslint-disable-next-line @next/next/no-img-element -- an SVG data URI from the server */}
          <img src={v.qr} alt={`QR code for pass ${v.pass_code}`} width={200} height={200} className="size-50 rounded-2xl bg-paper p-2" />
          <b className="font-mono text-h2 tracking-widest">{v.pass_code}</b>
          <b className="text-h3 font-bold">{v.name}</b>
          <span className="text-small text-muted-foreground">{whenOf(v.expected_at)}</span>
          <VisitStatus v={v} />
          <Button variant="outline" className="mt-2 print:hidden" onClick={() => window.print()}><HugeiconsIcon icon={PrinterIcon} data-icon="inline-start" /> Print the pass</Button>
        </Card>

        <div className="flex flex-col gap-4 md:col-span-3 print:hidden">
          <Card className="gap-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-h2 font-bold tracking-tight">{v.name}</h1>
              <VisitStatus v={v} />
            </div>
            <VisitActions v={v} />
            {v.decision_note && <p className="rounded-2xl bg-secondary px-4 py-3 text-small">{v.decision_note}</p>}
            <dl className="grid grid-cols-5 gap-x-3 gap-y-2 text-small">
              {rows.filter(([, value]) => value !== "" && value != null).map(([label, value]) => (
                <div key={label} className="contents"><dt className="col-span-2 text-muted-foreground">{label}</dt><dd className="col-span-3 break-words">{value}</dd></div>
              ))}
            </dl>
            {v.family && desk?.role === "admin" && <Link href={familyHref(v.family, "")} className="text-small font-semibold text-accent underline">Open the family file</Link>}
          </Card>
          <Card className="gap-3 p-6">
            <b className="text-small font-semibold">What happened</b>
            <ol className="flex flex-col gap-3 border-l pl-4">
              {timeline.map(([label, at, by]) => (
                <li key={label} className="relative flex flex-col text-small">
                  <i aria-hidden className="absolute top-1.5 -left-5.5 size-2.5 rounded-full border-2 border-background bg-accent" />
                  <span>{label}{by ? `, ${by.toLowerCase()}` : ""}</span>
                  <span className="text-caption text-muted-foreground">{whenOf(at!)}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
