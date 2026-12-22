"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Mail01Icon, SentIcon } from "@hugeicons/core-free-icons";
import { pageEmails, type EmailStatus, type SentEmail } from "@/api/email.api";
import { dateTime } from "@/components/admissions/ui";
import { Labelled, Select } from "@/components/setup/canvas";
import { Chip, DataTable, Two } from "@/components/setup/data-table";
import { Group } from "@/components/setup/inspector";
import { Drawer, SheetForm } from "@/components/setup/sheet-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Select as Picker, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ApiError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { campusHref, useCampus } from "@/services/admissions.service";
import { emailKeys, useEmail, useEmailTemplates, useFamilyEmails, useResendEmail, useSendEmail } from "@/services/email.service";
import { useSetup } from "@/store/setup.store";

/*
 * Every email to families, as keyed-backend recorded it: sent, failed (and why), waiting, or not sent (and why).
 * The log page lists the school's; the family file's Emails tab lists one family's and sends from a template.
 */

const TONE: Record<EmailStatus, React.ComponentProps<typeof Chip>["tone"]> = { sent: "success", failed: "error", queued: "neutral", cancelled: "neutral" };

export function EmailStatusChip({ e }: { e: SentEmail }) {
  return <Chip tone={TONE[e.status]}>{e.status === "failed" && e.attempts < 6 ? "Failed, trying again" : e.status_label}</Chip>;
}

/** When it went, or when it will */
const when = (e: SentEmail) => (e.sent_at ? dateTime(e.sent_at) : e.status === "queued" ? `Due ${dateTime(e.send_at)}` : e.status === "failed" ? `Next try ${dateTime(e.send_at)}` : dateTime(e.updated_at));

/** One email, as the family got it */
function EmailView({ id, onDone }: { id: number; onDone: () => void }) {
  const { data, error } = useEmail(id);
  const resend = useResendEmail();
  const notify = useSetup((s) => s.notify);
  return (
    <SheetForm title={data?.subject || "Email"} description={data ? `${data.to} · ${when(data)}` : undefined}
      submitLabel="Send it again" canSave={!!data} saving={resend.isPending} error={(error ?? resend.error) ? ((error ?? resend.error) as ApiError).message : undefined}
      onSubmit={() => resend.mutate(id, { onSuccess: () => { notify("Sending it again"); onDone(); } })}>
      {!data ? <Skeleton className="mt-6 h-96 rounded-2xl" /> : (
        <>
          <Group>
            <div className="flex flex-wrap items-center gap-2"><EmailStatusChip e={data} /><span className="text-small text-muted-foreground">{data.trigger_label}{data.sent_by && ` · ${data.sent_by}`}</span></div>
            {data.error && <p role="alert" className="rounded-container bg-error-soft p-3 text-small text-error">{data.error}</p>}
          </Group>
          {/* sandbox: the html is ours, but it holds what families and admins typed */}
          {data.html ? <iframe title="The email" sandbox="" srcDoc={data.html} className="mt-4 h-[70dvh] w-full rounded-container border" />
            : <p className="mt-4 text-small text-muted-foreground">Not sent yet, so there is nothing to show. It is written when it goes, with the family&apos;s details at that moment.</p>}
        </>
      )}
    </SheetForm>
  );
}

const STATUSES = [["sent", "Sent"], ["failed", "Failed"], ["queued", "Waiting to send"], ["cancelled", "Not sent"]] as const;

export function EmailLogPage() {
  const router = useRouter();
  const campus = useCampus();
  const [status, setStatus] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  return (
    <DataTable<SentEmail>
      title="Emails to families"
      sub="Every email Arrivee sends families: sent, failed and why, waiting to go, or not sent because the family had already moved on."
      toolbar={
        <Picker value={status} onValueChange={(v) => setStatus(v ?? "all")}>
          <SelectTrigger size="sm" aria-label="Status" className="min-w-36"><SelectValue>{(v: string) => STATUSES.find(([k]) => k === v)?.[1] ?? "Every status"}</SelectValue></SelectTrigger>
          <SelectContent><SelectGroup><SelectItem value="all">Every status</SelectItem>{STATUSES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectGroup></SelectContent>
        </Picker>
      }
      before={<Drawer open={open !== null} onClose={() => setOpen(null)}>{open !== null && <EmailView id={open} onDone={() => setOpen(null)} />}</Drawer>}
      queryKey={emailKeys.all}
      filters={{ status: status === "all" ? "" : status }}
      fetchPage={pageEmails}
      rowKey={(e) => String(e.id)}
      onOpen={(e) => setOpen(e.id)}
      actions={[{ label: () => "Open the family", icon: Mail01Icon, onClick: (e) => router.push(campusHref(`/admission/families/${e.family}`, campus)) }]}
      noun={["email", "emails"]}
      search="Search subject, email address or family"
      empty={{ icon: Mail01Icon, title: "No emails yet", body: "Emails appear here as families enquire and move through your journey." }}
      columns={[
        { key: "email", label: "Email", cell: (e) => <Two top={e.subject || "Not written yet"} sub={[e.step, e.trigger_label].filter(Boolean).join(" · ")} /> },
        { key: "family", label: "Family", hideBelow: "md", cell: (e) => <Two top={e.family_name} sub={e.child_name || e.to} /> },
        { key: "status", label: "Status", cell: (e) => <span className="flex flex-col items-start gap-1"><EmailStatusChip e={e} />{e.error && <span className="max-w-60 truncate text-caption text-muted-foreground" title={e.error}>{e.error}</span>}</span> },
        { key: "when", label: "When", hideBelow: "sm", cell: (e) => <span className="whitespace-nowrap">{when(e)}</span> },
      ]}
    />
  );
}

/** The family file's Emails tab: this child's emails and the family's enquiry email, and send one now */
export function FamilyEmails({ family, application }: { family: number; application: number }) {
  const { data, error } = useFamilyEmails(family);
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const rows = data?.filter((e) => e.application === application || e.application === null);
  return (
    <Card className="gap-4 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="flex-1 text-h3 font-semibold">Emails</h3>
        <Button variant="outline" onClick={() => setPicking(true)}><HugeiconsIcon icon={SentIcon} data-icon="inline-start" /> Send an email</Button>
      </div>
      {error && !data ? <p role="alert" className="text-small text-error">{(error as ApiError).message}</p> : !rows ? <Skeleton className="h-32 rounded-2xl" /> : !rows.length ? (
        <p className="text-small text-muted-foreground">No emails yet. They go out as the family moves through the journey.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {rows.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => setOpen(e.id)} className="flex w-full flex-wrap items-center gap-3 py-3 text-left hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-focus">
                <span className="min-w-0 flex-1"><Two top={e.subject || "Not written yet"} sub={`${e.step} · ${e.trigger_label}`} /></span>
                <span className="flex flex-col items-end gap-1"><EmailStatusChip e={e} /><span className="text-caption text-muted-foreground">{when(e)}</span></span>
              </button>
              {e.error && <p className={cn("pb-3 text-caption", e.status === "failed" ? "text-error" : "text-muted-foreground")}>{e.error}</p>}
            </li>
          ))}
        </ul>
      )}
      <Drawer open={picking || open !== null} onClose={() => { setPicking(false); setOpen(null); }}>
        {open !== null ? <EmailView id={open} onDone={() => setOpen(null)} /> : picking && <SendForm family={family} application={application} onDone={() => setPicking(false)} />}
      </Drawer>
    </Card>
  );
}

function SendForm({ family, application, onDone }: { family: number; application: number; onDone: () => void }) {
  const templates = useEmailTemplates(true);
  const send = useSendEmail();
  const notify = useSetup((s) => s.notify);
  const [pick, setPick] = useState("");
  // The team's own emails first (Under review's decisions, the test), then the rest
  const list = [...(templates.data ?? [])].sort((a, b) => Number(b.trigger === "staff") - Number(a.trigger === "staff"));
  return (
    <SheetForm title="Send an email" description="It goes now, filled in with this family's details." submitLabel="Send now" canSave={!!pick} why="Choose an email"
      saving={send.isPending} error={((send.error ?? templates.error) as ApiError | null)?.message}
      onSubmit={() => send.mutate({ family, application, template: pick }, { onSuccess: () => { notify("Sending the email"); onDone(); } })}>
      <Group>
        {templates.isPending ? <Skeleton className="h-9 rounded-3xl" /> : (
          <Labelled id="send-template" label="Email">
            <Select id="send-template" value={pick} onChange={(e) => setPick(e.target.value)}>
              <option value="" disabled>Choose an email</option>
              {list.map((t) => <option key={t.id} value={t.id}>{t.subject}{t.trigger === "staff" ? " (sent by the team)" : ""}</option>)}
            </Select>
          </Labelled>
        )}
        <p className="text-small text-muted-foreground">Change what it says under Your school, Emails.</p>
      </Group>
    </SheetForm>
  );
}
