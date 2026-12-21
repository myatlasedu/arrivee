"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Download04Icon } from "@hugeicons/core-free-icons";
import { exportVisits } from "@/api/reception.api";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/http";
import { useSetup } from "@/store/setup.store";
import { useRouter, useSearchParams } from "next/navigation";
import { UserAdd01Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { pageVisits, type Visit } from "@/api/gate.api";
import { VisitStatus, whenOf } from "@/components/gate/ui";
import { DataTable, Two, Who } from "@/components/setup/data-table";
import { Select as Picker, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { gateKeys, useDeskArea, useDeskPath, useGateOptions } from "@/services/gate.service";

/*
 * Visitors, after myaisee's visitor log: everyone at the gate, today by default, or upcoming, earlier or all; by status
 * and purpose; searched by name, mobile, company or pass code. A row opens the pass.
 */

const WHEN = [["today", "Today"], ["upcoming", "Upcoming"], ["past", "Earlier"], ["all", "All"]] as const;
const STATUSES = [["pending", "Waiting for approval"], ["expected", "Expected"], ["checked_in", "On campus"], ["checked_out", "Left"], ["no_show", "Didn't come"], ["rejected", "Turned away"], ["cancelled", "Cancelled"]] as const;

export function VisitorLog() {
  const router = useRouter();
  const params = useSearchParams();
  const purposes = useGateOptions().data?.purposes ?? [];
  const area = useDeskArea();
  const GATE_PATH = useDeskPath();
  const [when, setWhen] = useState(params.get("when") ?? "today");
  const [status, setStatus] = useState(params.get("status") ?? "all");
  const [purpose, setPurpose] = useState("all");
  const [downloading, setDownloading] = useState(false);
  const notify = useSetup((s) => s.notify);
  const pick = (all: string, label: (v: string) => string, value: string, set: (v: string) => void, items: readonly (readonly [string, string])[], aria: string) => (
    <Picker value={value} onValueChange={(v) => set(v ?? "all")}>
      <SelectTrigger size="sm" aria-label={aria} className="min-w-40"><SelectValue>{(v: string) => (v === "all" ? all : label(v))}</SelectValue></SelectTrigger>
      <SelectContent><SelectGroup>
        <SelectItem value="all">{all}</SelectItem>
        {items.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectGroup></SelectContent>
    </Picker>
  );
  const purposeItems = [["admission", "Admission visit"], ...purposes.map((p) => [p.value, p.label] as const)] as const;

  const filters = { when: when === "today" ? "" : when, status: status === "all" ? "" : status, purpose: purpose === "all" ? "" : purpose };
  const download = async () => {
    setDownloading(true);
    try { await exportVisits(filters); } catch (e) { notify(`The log didn't download: ${(e as ApiError).message}`); } finally { setDownloading(false); }
  };
  return (
    <DataTable<Visit>
      title="Visitors"
      sub="Everyone at the gate: families on their visit day, parents, meetings, deliveries and contractors."
      add={{ label: "Add a visitor", icon: UserAdd01Icon, onClick: () => router.push(`${GATE_PATH}/add`) }}
      toolbar={
        <>
          <ToggleGroup size="sm" spacing={0} value={[when]} onValueChange={(v) => v[0] && setWhen(v[0])} aria-label="When" className="rounded-pill bg-secondary p-0.5">
            {WHEN.map(([v, l]) => <ToggleGroupItem key={v} value={v} className="px-3 aria-pressed:bg-foreground aria-pressed:text-background">{l}</ToggleGroupItem>)}
          </ToggleGroup>
          {pick("Every status", (v) => STATUSES.find(([k]) => k === v)?.[1] ?? v, status, setStatus, STATUSES, "Status")}
          {pick("Every purpose", (v) => purposeItems.find(([k]) => k === v)?.[1] ?? v, purpose, setPurpose, purposeItems, "Purpose")}
          {area === "reception" && (
            <Button size="sm" variant="outline" disabled={downloading} onClick={() => void download()}>
              <HugeiconsIcon icon={Download04Icon} data-icon="inline-start" /> {downloading ? "Downloading…" : "Download CSV"}
            </Button>
          )}
        </>
      }
      queryKey={gateKeys.list(area)}
      filters={filters}
      fetchPage={pageVisits(area)}
      rowKey={(v) => String(v.id)}
      onOpen={(v) => router.push(`${GATE_PATH}/visitors/${v.id}`)}
      noun={["visitor", "visitors"]}
      search="Search name, mobile, company or pass code"
      empty={{ icon: UserGroupIcon, title: "No visitors here", body: "Visitors you add, and families booked for a visit, show here." }}
      columns={[
        { key: "who", label: "Visitor", cell: (v) => <Who name={v.name} sub={[v.phone_number, v.company].filter(Boolean).join(" · ")} /> },
        { key: "why", label: "Purpose", hideBelow: "md", cell: (v) => <Two top={v.purpose_label} sub={v.child_name ? `About ${v.child_name}` : v.host_name ? `Meeting ${v.host_name}` : undefined} /> },
        { key: "when", label: "When", cell: (v) => <Two top={whenOf(v.expected_at)} sub={[v.gate_name, `pass ${v.pass_code}`].filter(Boolean).join(" · ")} /> },
        { key: "status", label: "Status", cell: (v) => <VisitStatus v={v} /> },
      ]}
    />
  );
}
