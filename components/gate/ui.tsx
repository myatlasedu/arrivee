"use client";

import { HugeiconsIcon } from "@hugeicons/react";
import { Login03Icon, Logout03Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import type { Desk, GateAction, Visit } from "@/api/gate.api";
import { Pill } from "@/components/admissions/ui";
import { Button } from "@/components/ui/button";
import { useDesk, useGateAction } from "@/services/gate.service";
import { useSetup } from "@/store/setup.store";

// The gate's shared pieces: a visit's status in its colour, and what the person at the desk can do next

const TONE: Record<string, string> = {
  pending: "bg-warn-soft text-warn", expected: "bg-accent-soft text-accent", checked_in: "bg-success-soft text-success",
  checked_out: "bg-secondary text-foreground", no_show: "bg-error-soft text-error", cancelled: "bg-secondary text-muted-foreground", rejected: "bg-error-soft text-error",
};
export const VisitStatus = ({ v }: { v: Pick<Visit, "status" | "status_label"> }) => <Pill className={TONE[v.status]}>{v.status_label}</Pill>;

export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
export const whenOf = (iso: string) => new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** What each status can move to, and who may do it (the backend's VISIT_ACTIONS) */
const NEXT: Record<string, [GateAction, string, Desk["role"][]][]> = {
  pending: [["approve", "Approve", ["admin", "reception"]], ["reject", "Turn away", ["admin", "reception"]], ["cancel", "Cancel", ["admin", "reception"]]],
  expected: [["check_in", "Check in", ["admin", "reception", "guard"]], ["no_show", "Didn't come", ["admin", "reception"]], ["cancel", "Cancel", ["admin", "reception"]]],
  checked_in: [["check_out", "Check out", ["admin", "reception", "guard"]]],
};
const ICON: Partial<Record<GateAction, typeof Tick02Icon>> = { approve: Tick02Icon, check_in: Login03Icon, check_out: Logout03Icon };

/** The buttons for a visit's next step; a guard sees only check in and out */
export function VisitActions({ v, size = "default" }: { v: Visit; size?: "default" | "sm" }) {
  const desk = useDesk().data;
  const act = useGateAction();
  const notify = useSetup((s) => s.notify);
  const can = (NEXT[v.status] ?? []).filter(([, , roles]) => desk && roles.includes(desk.role));
  if (v.status === "pending" && desk?.role === "guard") return <span className="text-small text-muted-foreground">Waiting for reception to approve</span>;
  if (!can.length) return null;
  const run = async (action: GateAction, label: string) => {
    try {
      await act.mutateAsync({ id: v.id, action });
      notify(`${v.name}: ${label.toLowerCase()}`);
    } catch (e) {
      notify(`Not changed: ${(e as Error).message}`);
    }
  };
  return (
    <span className="inline-flex flex-wrap gap-2">
      {can.map(([action, label], i) => (
        <Button key={action} size={size} variant={i === 0 ? "default" : action === "cancel" ? "ghost" : "outline"} disabled={act.isPending}
          onClick={() => void run(action, label)}>
          {ICON[action] && <HugeiconsIcon icon={ICON[action]!} data-icon="inline-start" />}{label}
        </Button>
      ))}
    </span>
  );
}
