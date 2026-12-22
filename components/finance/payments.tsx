"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { LinkSquare02Icon } from "@hugeicons/core-free-icons";
import { pagePayments, type FeePayment } from "@/api/finance.api";
import { dateOnly, dateTime, inr } from "@/components/admissions/ui";
import { Chip, DataTable, Two, Who } from "@/components/setup/data-table";
import { Labelled } from "@/components/setup/canvas";
import { Group } from "@/components/setup/inspector";
import * as N from "@/components/setup/nav-icons";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { Button } from "@/components/ui/button";
import { Select as Picker, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useCampusNames } from "@/services/campus.service";
import { financeKeys, usePayment, useReviewPayment } from "@/services/finance.service";
import { useSetup } from "@/store/setup.store";
import { control } from "@/components/setup/ui";

/*
 * Payments, after Keyed-frontend finance/admissions "Fee Submissions": every fee families paid or sent a receipt for,
 * the receipts to check first. A row opens the payment: what it covers, the receipt, the child and family, and every
 * payment for that child; a receipt waiting here is approved (the family moves on) or rejected with a reason they see.
 */

const STATUSES = [["pending", "To check"], ["success", "Approved"], ["failed", "Rejected"], ["cancelled", "Cancelled"], ["all", "All"]] as const;
const TONE = { pending: "warn", success: "success", failed: "error", cancelled: "neutral" } as const;
const KINDS = [["registration", "Application fee"], ["admission", "Admission fee"]] as const;
const MODES = [["receipt", "Receipt"], ["offline", "At the desk"], ["online", "Online"]] as const;

/** How it was paid: a receipt, at the desk (cash, cheque…), or online */
export const paidBy = (p: Pick<FeePayment, "gateway" | "gateway_payment_mode">) =>
  p.gateway === "receipt" ? "Receipt" : p.gateway === "offline" ? ["At the desk", p.gateway_payment_mode].filter(Boolean).join(" · ") : "Online";
/** An online attempt fails; a receipt is rejected */
const statusText = (p: Pick<FeePayment, "status" | "gateway">) =>
  p.status === "failed" && p.gateway !== "receipt" ? "Failed" : STATUSES.find(([k]) => k === p.status)?.[1] ?? p.status;
export const PayStatus = ({ p }: { p: Pick<FeePayment, "status" | "gateway"> }) => <Chip tone={TONE[p.status]}>{statusText(p)}</Chip>;

export function PaymentsPage() {
  const params = useSearchParams();
  const [status, setStatus] = useState(params.get("status") ?? "pending");
  const [kind, setKind] = useState("all");
  const [mode, setMode] = useState("all");
  const [campus, setCampus] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  const campuses = useCampusNames().data ?? [];

  const pick = (all: string, value: string, set: (v: string) => void, items: readonly (readonly [string, string])[], aria: string) => (
    <Picker value={value} onValueChange={(v) => set(v ?? "all")}>
      <SelectTrigger size="sm" aria-label={aria} className="min-w-36"><SelectValue>{(v: string) => (v === "all" ? all : items.find(([k]) => k === v)?.[1] ?? v)}</SelectValue></SelectTrigger>
      <SelectContent><SelectGroup>
        <SelectItem value="all">{all}</SelectItem>
        {items.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectGroup></SelectContent>
    </Picker>
  );

  return (
    <DataTable<FeePayment>
      title="Payments"
      sub="Every fee families pay: receipts to check first, then what was approved, rejected or taken at the desk."
      toolbar={
        <>
          <ToggleGroup size="sm" spacing={0} value={[status]} onValueChange={(v) => v[0] && setStatus(v[0])} aria-label="Status" className="rounded-pill bg-secondary p-0.5">
            {STATUSES.map(([v, l]) => <ToggleGroupItem key={v} value={v} className="px-3 aria-pressed:bg-foreground aria-pressed:text-background">{l}</ToggleGroupItem>)}
          </ToggleGroup>
          {pick("Every fee", kind, setKind, KINDS, "Fee")}
          {pick("Every way to pay", mode, setMode, MODES, "Paid by")}
          {campuses.length > 1 && pick("All campuses", campus, setCampus, campuses.map((c) => [c.id, c.name] as const), "Campus")}
        </>
      }
      before={<Drawer open={open !== null} onClose={() => setOpen(null)}>{open !== null && <PaymentView id={open} onDone={() => setOpen(null)} />}</Drawer>}
      queryKey={financeKeys.payments}
      filters={{ status: status === "all" ? "" : status, kind: kind === "all" ? "" : kind, gateway: mode === "all" ? "" : mode, campus: campus === "all" ? "" : campus }}
      fetchPage={pagePayments}
      rowKey={(p) => String(p.id)}
      onOpen={(p) => setOpen(p.id)}
      isOpen={(p) => open === p.id}
      noun={["payment", "payments"]}
      search="Search child, family, phone, email or reference"
      empty={{ icon: N.CheckIcon, title: status === "pending" ? "Nothing to check" : "No payments here", body: status === "pending" ? "Receipts families send for a fee wait here until you approve them." : "Payments show here as families pay their fees." }}
      columns={[
        { key: "child", label: "Child", cell: (p) => <Who name={p.child_name || "Child"} sub={[p.reference, p.grade_name].filter(Boolean).join(" · ")} /> },
        { key: "family", label: "Family", hideBelow: "md", cell: (p) => <Two top={p.family_name} sub={p.family_phone} /> },
        { key: "campus", label: "Campus", hideBelow: "lg", cell: (p) => <Two top={p.campus_name || "No campus"} sub={p.academic_year_name} /> },
        { key: "fee", label: "Fee", hideBelow: "sm", cell: (p) => <Two top={p.kind_label} sub={paidBy(p)} /> },
        { key: "amount", label: "Amount", num: true, cell: (p) => <b className="font-semibold tabular-nums">{inr(p.amount)}</b> },
        { key: "when", label: "Sent", hideBelow: "lg", cell: (p) => <Two top={dateOnly(p.created_at)} sub={p.gateway_transaction_id || undefined} /> },
        { key: "status", label: "Status", cell: (p) => <PayStatus p={p} /> },
      ]}
    />
  );
}

/** Label and value, in two columns; rows with nothing to say are left out */
function Facts({ title, rows }: { title: string; rows: [string, React.ReactNode][] }) {
  const shown = rows.filter(([, v]) => v);
  if (!shown.length) return null;
  return (
    <Group title={title}>
      <dl className="grid gap-x-6 gap-y-3 rounded-container border p-4 sm:grid-cols-2">
        {shown.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-caption text-muted-foreground">{k}</dt>
            <dd className="mt-0.5 text-small break-words text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </Group>
  );
}

/** One payment. A receipt waiting here is approved, or rejected with a reason the family sees. */
function PaymentView({ id, onDone }: { id: number; onDone: () => void }) {
  const { data: p, error } = usePayment(id);
  const review = useReviewPayment();
  const notify = useSetup((s) => s.notify);
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [why, setWhy] = useState<string>();
  const reviewable = !!p && p.gateway === "receipt" && p.status === "pending";

  const decide = (decision: "approve" | "reject") => {
    if (decision === "reject" && !note.trim()) return setWhy("Tell the family why, so they can send the right receipt.");
    setWhy(undefined);
    review.mutate({ id, decision, note: note.trim() }, {
      onSuccess: () => { notify(decision === "approve" ? `Approved. ${p?.child_name || "The family"} moves to the next step.` : "Rejected. The family can pay again."); onDone(); },
    });
  };
  const isImage = !!p?.receipt_url && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(p.receipt_url);
  const problem = why ?? ((error ?? review.error) ? ((error ?? review.error) as ApiError).message : undefined);

  return (
    <SheetForm
      title={p ? p.child_name || "Payment" : "Payment"}
      description={p ? [p.reference, p.grade_name, p.campus_name].filter(Boolean).join(" · ") : undefined}
      submitLabel={rejecting ? "Reject receipt" : "Approve payment"}
      canSave={reviewable}
      why={p && !reviewable ? (p.gateway === "receipt" ? "This receipt has been checked." : "Only receipts families send are checked here.") : undefined}
      saving={review.isPending}
      error={problem}
      onSubmit={() => decide(rejecting ? "reject" : "approve")}
      danger={reviewable && (
        <Button type="button" variant="outline" className={cn(!rejecting && "text-destructive")} onClick={() => { setRejecting((r) => !r); setWhy(undefined); }}>
          {rejecting ? "Cancel" : "Reject"}
        </Button>
      )}
    >
      {!p ? <Skeleton className="mt-6 h-96 rounded-2xl" /> : (
        <>
          <Group>
            <div className="flex items-end justify-between gap-4 rounded-container border p-4">
              <div>
                <p className="text-caption text-muted-foreground uppercase">Amount</p>
                <p className="text-h1 font-bold tracking-tight tabular-nums">{inr(p.amount)}</p>
              </div>
              <PayStatus p={p} />
            </div>
            {p.failure_reason && p.status === "failed" && <p role="note" className="rounded-container bg-error-soft p-3 text-small text-error">{p.failure_reason}</p>}
          </Group>

          {reviewable && rejecting && (
            <Group title="Why it's rejected">
              <Labelled id="pay-note" label="The family sees this">
                <textarea id="pay-note" autoFocus rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
                  placeholder="For example: the amount doesn't match the fee" className={cn(control, "h-auto py-2")} />
              </Labelled>
            </Group>
          )}

          <Facts title="Payment" rows={[
            ["Fee", p.kind_label], ["Step", p.step_title], ["Paid by", paidBy(p)], ["Reference", p.gateway_transaction_id],
            ["Sent", dateTime(p.created_at)], [p.gateway === "receipt" ? "Approved on" : "Paid on", p.paid_at && dateTime(p.paid_at)],
            [p.gateway === "offline" ? "Taken by" : "Checked by", p.received_by_name], ["Payment no.", `#${p.id}`],
          ]} />

          {p.breakdown.length > 0 && (
            <Group title="What it covers">
              <ul className="divide-y rounded-container border">
                {p.breakdown.map((b, i) => (
                  <li key={i} className="flex justify-between gap-4 px-4 py-2 text-small"><span className="text-muted-foreground">{b.label}</span><span className="tabular-nums">{inr(b.annual_amount)}</span></li>
                ))}
              </ul>
            </Group>
          )}

          {p.receipt_url && (
            <Group title="Receipt">
              {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage link that expires */}
              {isImage && <img src={p.receipt_url} alt="The receipt the family sent" className="w-full rounded-container border" />}
              <a href={p.receipt_url} target="_blank" rel="noopener noreferrer" className="inline-flex w-fit items-center gap-1.5 text-small font-semibold text-accent hover:underline">
                Open the receipt <HugeiconsIcon icon={LinkSquare02Icon} className="size-4" aria-hidden />
              </a>
            </Group>
          )}

          <Facts title="Child" rows={[["Name", p.child_name], ["Application no.", p.reference], ["Grade", p.grade_name], ["Academic year", p.academic_year_name], ["Campus", p.campus_name]]} />
          <Facts title="Family" rows={[
            ["Name", p.family_name],
            ["Mobile", p.family_phone && <a href={`tel:${p.family_phone}`} className="text-accent hover:underline">{p.family_phone}</a>],
            ["Email", p.family_email && <a href={`mailto:${p.family_email}`} className="text-accent hover:underline">{p.family_email}</a>],
          ]} />

          {(p.history?.length ?? 0) > 1 && (
            <Group title="Every payment for this child">
              <ul className="divide-y rounded-container border">
                {p.history!.map((h) => (
                  <li key={h.id} className={cn("flex items-center gap-3 px-4 py-2.5", h.id === p.id && "bg-muted")}>
                    <span className="min-w-0 flex-1">
                      <span className="block text-small">{h.kind_label}{h.id === p.id && <span className="text-caption text-muted-foreground"> · this payment</span>}</span>
                      <span className="block truncate text-caption text-muted-foreground">{[paidBy(h), dateOnly(h.paid_at ?? h.created_at), h.gateway_transaction_id].filter(Boolean).join(" · ")}</span>
                    </span>
                    <b className="text-small font-semibold tabular-nums">{inr(h.amount)}</b>
                    <PayStatus p={h} />
                  </li>
                ))}
              </ul>
            </Group>
          )}
        </>
      )}
    </SheetForm>
  );
}
