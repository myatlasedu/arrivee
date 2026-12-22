"use client";

import { useEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft02Icon, ComputerIcon, Copy01Icon, Delete02Icon, Mail01Icon, PaintBoardIcon, PlusSignIcon, SmartPhone01Icon } from "@hugeicons/core-free-icons";
import { Labelled, Select } from "@/components/setup/canvas";
import { SheetForm } from "@/components/setup/sheet-form";
import { Button } from "@/components/ui/button";
import { useDraft, useSaving } from "@/hooks/use-draft";
import { getEmailSetup, saveEmailSetup, type StepTemplate } from "@/api/email.api";
import { Group, Hint } from "@/components/setup/inspector";
import { btn, btnGhost, control, Segmented, SwitchRow, Tag } from "@/components/setup/ui";
import {
  blankEmail, DEFAULT_BRAND, emailErrors, emailHtml, emailsOf, PLACEHOLDERS, TRIGGERS, whenText,
  type Brand, type EmailTemplate, type Trigger, type Unit,
} from "@/lib/email";
import { cn } from "@/lib/utils";
import { fullName, nameParts, ordered, uid, useSetup, type Data, type Step } from "@/store/setup.store";

const card = "rounded-container border border-line bg-surface";
const star = <span className="text-error"> *</span>;

export const brandOf = (d: Pick<Data, "brand" | "school">): Brand =>
  d.brand ?? { ...DEFAULT_BRAND, portal: `${d.school?.name ?? "School"} Admissions`, tagline: d.school?.name ?? "" };

/** Made-up values for the preview, from this set-up where it has them */
function useSample() {
  const { campuses, team, school } = useSetup();
  const c = campuses[0];
  const counsellor = team.find((m) => m.role === "counsellor");
  const year = c?.years?.find((y) => y.active && !y.admissionClosed)?.name ?? "2026–27";
  const grade = c?.grades?.find((g) => g.active && g.name.startsWith("Year"))?.name ?? "Year 3";
  return {
    values: {
      "parent name": "Anita Mehra", "student first name": "Aarav", "student name": "Aarav Mehra", grade, "academic year": year,
      campus: c?.name || "Main campus", reference: "APP-2026-00012", counsellor: counsellor ? fullName(nameParts(counsellor)) : "Priya Sharma",
      school: school?.name ?? "Your school", "visit date": "Friday, 27 November 2026", "visit time": "10:30 AM", gate: c?.gates[0]?.name ?? "Gate 1",
      "test date": "Saturday, 28 November 2026", "test time": "11:00 AM", "test mode": "On campus", amount: "₹25,000",
      "due date": "7 December 2026", "respond by": "30 November 2026", receipt: "TXN-48213",
    } as Record<string, string>,
    school: school?.name ?? "Your school",
  };
}

/** The enquiry's emails sit on this made-up step: sent when a lead is captured, before any child is added */
export const LEAD_STEP = "lead";

/** The step an email belongs to, the enquiry included */
export function emailStep(d: Pick<Data, "steps" | "leadEmails">, stepId: string): Step | undefined {
  if (stepId !== LEAD_STEP) return d.steps.find((s) => s.id === stepId);
  return { id: LEAD_STEP, title: "Enquiry captured", emails: d.leadEmails ?? [] } as Step;
}

/** Templates of steps no longer in the journey: kept on the server, sent back untouched */
let others: StepTemplate[] = [];
/** The emails and branding as the server last had them: closing a drawer without Save puts these back */
let saved = "";
const snapshot = (d: Data) => JSON.stringify({ steps: d.steps.map((s) => [s.id, s.emails]), lead: d.leadEmails, brand: d.brand });

/** Puts the server's templates and branding in the store (the editor works on them there) */
function applySetup({ templates, brand }: { templates: StepTemplate[]; brand: Brand }) {
  const strip = (t: StepTemplate): EmailTemplate => { const { stepId, ...rest } = t; void stepId; return rest; };
  useSetup.getState().sync((d) => {
    d.steps.forEach((s) => { s.emails = templates.filter((t) => t.stepId === s.id).map(strip); });
    d.leadEmails = templates.filter((t) => t.stepId === LEAD_STEP).map(strip);
    d.brand = brand;
  });
  const known = new Set([LEAD_STEP, ...useSetup.getState().steps.map((s) => s.id)]);
  others = templates.filter((t) => !known.has(t.stepId));
  saved = snapshot(useSetup.getState());
}

/** The Emails page's loader: after the journey (its steps name the groups) */
export const loadEmails = async () => applySetup(await getEmailSetup());

/**
 * An email's drawer. The email is part of the journey, so Save sends the journey; closing without saving puts
 * the journey back as it was saved (a new email that was never saved goes away again).
 */
function EmailForm({ title, description, extra, children }: { title: string; description: string; extra?: React.ReactNode; children: React.ReactNode }) {
  const { select, notify, sync } = useSetup();
  const current = useSetup(snapshot);
  const { saving, error, run } = useSaving();
  const dirty = current !== saved;
  // Closed without saving: the emails go back to what the server has
  useEffect(() => () => {
    if (!saved || snapshot(useSetup.getState()) === saved) return;
    const back = JSON.parse(saved) as { steps: [string, EmailTemplate[] | undefined][]; lead?: EmailTemplate[]; brand?: Brand };
    sync((d) => {
      d.steps.forEach((s) => { const was = back.steps.find(([id]) => id === s.id); if (was) s.emails = was[1]; });
      d.leadEmails = back.lead;
      d.brand = back.brand;
    });
  }, [sync]);
  const save = () => run(async () => {
    await saveEmails();
    notify("Emails saved");
    select({ kind: "emails" });
  });
  return (
    <SheetForm title={title} description={description} onSubmit={() => void save()} saving={saving} error={error}
      canSave={dirty} why="Change something to save" danger={extra}>
      {children}
    </SheetForm>
  );
}

/** Sends every template and the branding to the server, and takes back what it saved (new emails get their ids) */
async function saveEmails() {
  const d = useSetup.getState();
  const tag = (stepId: string) => (t: EmailTemplate): StepTemplate => ({ ...t, stepId });
  const templates = [...(d.leadEmails ?? []).map(tag(LEAD_STEP)), ...d.steps.flatMap((s) => (s.emails ?? []).map(tag(s.id))), ...others];
  applySetup(await saveEmailSetup(templates, brandOf(d)));
}

function useEmailEdit(stepId: string) {
  const edit = useSetup((s) => s.edit);
  return (fn: (list: EmailTemplate[]) => void, key?: string) =>
    edit((d) => {
      if (stepId === LEAD_STEP) { d.leadEmails = d.leadEmails ?? []; fn(d.leadEmails); return; }
      const st = d.steps.find((s) => s.id === stepId)!;
      st.emails = emailsOf(st);
      fn(st.emails);
    }, key);
}

/* ---------- canvas ---------- */

function Preview({ t, step }: { t: EmailTemplate; step?: Step }) {
  const { select, notify, ...d } = useSetup();
  const brand = brandOf(d);
  const { values, school } = useSample();
  const [width, setWidth] = useState<"desktop" | "phone">("desktop");
  const html = emailHtml(t, brand, school, values);
  const subject = t.subject.replace(/\{([^{}]+)\}/g, (m, k: string) => values[k.trim().toLowerCase()] ?? m);
  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={() => select({ kind: "emails" })} className={cn(btnGhost, "self-start")}>
        <HugeiconsIcon icon={ArrowLeft02Icon} className="size-4" aria-hidden /> All emails
      </button>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-small text-fg-muted">{step ? `${step.title} · ${whenText(t, step.id)}` : "Branding, shown on every email"}</p>
          <h1 className="text-h2 font-semibold tracking-tight text-fg">{subject || "No subject yet"}</h1>
          <p className="text-small text-fg-muted">From {brand.fromName || "Admissions Team"}{brand.replyTo && ` · replies go to ${brand.replyTo}`} · to {values["parent name"]}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented label="Preview width" value={width} onChange={setWidth}
            options={[{ value: "desktop", label: <><HugeiconsIcon icon={ComputerIcon} className="size-4" aria-hidden />Desktop</> }, { value: "phone", label: <><HugeiconsIcon icon={SmartPhone01Icon} className="size-4" aria-hidden />Phone</> }]} />
          <button type="button" className={btn} onClick={() => navigator.clipboard.writeText(html).then(() => notify("HTML copied"), () => notify("Couldn't copy. Allow clipboard access and try again"))}>
            <HugeiconsIcon icon={Copy01Icon} className="size-4" aria-hidden /> Copy HTML
          </button>
        </div>
      </header>
      <p className="text-caption text-fg-muted">Filled with sample details. Each family sees their own.</p>
      {/* sandbox with no permissions: the html is ours, but it holds what admins typed */}
      <iframe title="Email preview" sandbox="" srcDoc={html}
        className={cn("h-dvh rounded-container border border-line bg-surface", width === "phone" ? "mx-auto w-full max-w-sm" : "w-full")} />
    </div>
  );
}

export function Emails() {
  const { sel, select, steps, stages, ...d } = useSetup();
  const brand = brandOf(d);
  const journey = ordered({ steps, stages }).filter((s) => s.enabled);

  const lead = emailStep({ steps, leadEmails: d.leadEmails }, LEAD_STEP)!;
  if (sel.kind === "email") {
    const step = emailStep({ steps, leadEmails: d.leadEmails }, sel.stepId);
    const t = step && emailsOf(step).find((x) => x.id === sel.id);
    if (t) return <Preview t={t} step={step} />;
  }
  if (sel.kind === "brand") {
    const first = [lead, ...journey].map((s) => emailsOf(s)[0]).find(Boolean);
    if (first) return <Preview t={first} />;
  }

  const count = [lead, ...journey].reduce((n, s) => n + emailsOf(s).filter((t) => t.on).length, 0);
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-h1 font-semibold tracking-tight text-fg">Emails</h1>
        <p className="mt-1 max-w-prose text-body text-fg-muted">
          The emails parents and guardians get at each step: straight away, after a wait, or as a reminder when a step isn&apos;t done. {count} {count === 1 ? "email is" : "emails are"} on.
        </p>
      </header>

      <button type="button" onClick={() => select({ kind: "brand" })}
        className={cn(card, "flex w-full flex-wrap items-center gap-4 p-4 text-left transition-colors duration-150 hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus sm:p-6")}>
        <HugeiconsIcon icon={PaintBoardIcon} className="size-5 text-fg-muted" aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-h3 font-semibold text-fg">Branding</span>
          <span className="text-small text-fg-muted">Logo, colours, sender and footer on every email</span>
        </span>
        {/* The school's chosen colours, shown as they are */}
        <span className="flex gap-1" aria-hidden>
          <span className="size-6 rounded-pill border border-line" style={{ background: brand.accent }} />
          <span className="size-6 rounded-pill border border-line" style={{ background: brand.button }} />
        </span>
      </button>

      <StepEmails step={lead} />
      {journey.map((s, i) => <StepEmails key={s.id} step={s} n={i + 1} />)}
    </div>
  );
}

function StepEmails({ step, n }: { step: Step; n?: number }) {
  const { sel, select } = useSetup();
  const change = useEmailEdit(step.id);
  const list = emailsOf(step);
  const add = () => {
    const id = uid();
    change((l) => { l.push({ ...blankEmail(id), section: step.title, button: step.cta }); });
    select({ kind: "email", stepId: step.id, id });
  };
  return (
    <section className="flex flex-col gap-2">
      <h2 className="flex items-baseline gap-2 text-h3 font-semibold text-fg">{n && <span className="text-small text-fg-muted tabular-nums">{n}</span>}{step.title}</h2>
      {list.length ? (
        <ul className="flex flex-col gap-2">
          {list.map((t) => {
            const on = sel.kind === "email" && sel.id === t.id;
            const bad = Object.keys(emailErrors(t)).length > 0;
            return (
              <li key={t.id}>
                <button type="button" onClick={() => select({ kind: "email", stepId: step.id, id: t.id })} aria-pressed={on}
                  className={cn(card, "flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus", on && "border-accent")}>
                  <HugeiconsIcon icon={Mail01Icon} className="size-5 shrink-0 text-fg-muted" aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("truncate text-body font-semibold", t.on ? "text-fg" : "text-fg-muted")}>{t.subject || "No subject yet"}</span>
                    <span className="text-small text-fg-muted">{whenText(t, step.id)}</span>
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {t.trigger === "reminder" && <Tag>Reminder</Tag>}
                    {bad ? <Tag tone="warn">Needs fixing</Tag> : !t.on && <Tag>Off</Tag>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-small text-fg-muted">No emails for this step.</p>
      )}
      <button type="button" onClick={add} className={cn(btnGhost, "self-start")}><HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden /> Add email</button>
    </section>
  );
}

/* ---------- inspector ---------- */

export function EmailPanel({ step, t }: { step: Step; t: EmailTemplate }) {
  const { select, notify } = useSetup();
  const change = useEmailEdit(step.id);
  const upd = (patch: Partial<EmailTemplate>, key?: string) => change((l) => { Object.assign(l.find((x) => x.id === t.id)!, patch); }, key);
  const errors = emailErrors(t);
  const body = useRef<HTMLTextAreaElement>(null);
  const insert = (k: string) => {
    const el = body.current;
    const at = el?.selectionStart ?? t.body.length;
    const end = el?.selectionEnd ?? at;
    upd({ body: `${t.body.slice(0, at)}{${k}}${t.body.slice(end)}` });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + k.length + 2, at + k.length + 2); });
  };
  // Delete and Duplicate are their own actions: they save the journey straight away
  const remove = async () => {
    change((l) => { l.splice(l.findIndex((x) => x.id === t.id), 1); });
    try {
      await saveEmails();
      notify(`Deleted “${t.subject || "email"}”`);
      select({ kind: "emails" });
    } catch (e) {
      notify(`Not deleted: ${(e as Error).message}`);
    }
  };
  const duplicate = async () => {
    const id = uid();
    change((l) => { l.splice(l.findIndex((x) => x.id === t.id) + 1, 0, { ...structuredClone(t), id, subject: `${t.subject} (copy)` }); });
    try {
      await saveEmails();
      select({ kind: "email", stepId: step.id, id });
    } catch (e) {
      notify(`Not duplicated: ${(e as Error).message}`);
    }
  };

  return (
    <EmailForm title={t.subject || "New email"} description={step.title}
      extra={<>
        <Button type="button" variant="outline" size="lg" className="h-11" onClick={() => void duplicate()}><HugeiconsIcon icon={Copy01Icon} /> Duplicate</Button>
        <Button type="button" variant="destructive" size="lg" className="h-11" onClick={() => void remove()}><HugeiconsIcon icon={Delete02Icon} /> Delete</Button>
      </>}>
        <Group title="When it's sent">
          <SwitchRow title="Send this email" sub="Off keeps it here without sending it" checked={t.on} onChange={(on) => upd({ on })} />
          <Labelled id="em-trigger" label={<>Send{star}</>}>
            <Select id="em-trigger" value={t.trigger}
              onChange={(e) => { const trigger = e.target.value as Trigger; upd({ trigger, ...(trigger === "reminder" && !t.after && { after: 24, unit: "hours" as Unit }) }); }}>
              {Object.entries(TRIGGERS).filter(([k]) => step.id !== LEAD_STEP || k === "start" || k === "staff").map(([k, v]) => <option key={k} value={k}>{step.id === LEAD_STEP && k === "start" ? "When an enquiry comes in" : v}</option>)}
            </Select>
          </Labelled>
          {t.trigger !== "staff" && (
            <Labelled id="em-after" label={t.trigger === "reminder" ? <>Remind after{star}</> : "Wait before sending"} error={errors.after}>
              <div className="flex gap-2">
                <input id="em-after" type="number" min={0} inputMode="numeric" value={t.after} aria-invalid={!!errors.after} className={cn(control, "w-24")}
                  onChange={(e) => upd({ after: Math.max(0, Math.floor(Number(e.target.value) || 0)) }, `emafter-${t.id}`)} />
                <Select aria-label="Unit" value={t.unit} onChange={(e) => upd({ unit: e.target.value as Unit })}>
                  <option value="minutes">minutes</option><option value="hours">hours</option><option value="days">days</option>
                </Select>
              </div>
            </Labelled>
          )}
          <Hint>
            {t.trigger === "staff" ? "A counsellor sends it from the family's application, for example after scheduling a test."
              : t.trigger === "reminder" ? "Sent once, only if the family is still on this step then. Reminders stop when admission closes for their year."
              : t.after ? `Sent ${whenText(t, step.id).toLowerCase()}.` : "0 sends it straight away."}
          </Hint>
        </Group>

        <Group title="Message">
          <Labelled id="em-subject" label={<>Subject{star}</>} error={errors.subject}>
            <input id="em-subject" value={t.subject} aria-invalid={!!errors.subject} className={control} onChange={(e) => upd({ subject: e.target.value }, `emsub-${t.id}`)} />
          </Labelled>
          <Labelled id="em-section" label="Label above the heading">
            <input id="em-section" value={t.section} placeholder="e.g. School visit" className={control} onChange={(e) => upd({ section: e.target.value }, `emsec-${t.id}`)} />
          </Labelled>
          <Labelled id="em-title" label={<>Heading{star}</>} error={errors.title}>
            <input id="em-title" value={t.title} aria-invalid={!!errors.title} className={control} onChange={(e) => upd({ title: e.target.value }, `emtitle-${t.id}`)} />
          </Labelled>
          <Labelled id="em-body" label={<>Message{star}</>} error={errors.body}>
            <textarea id="em-body" ref={body} rows={8} value={t.body} aria-invalid={!!errors.body} className={cn(control, "h-auto resize-y py-2")}
              onChange={(e) => upd({ body: e.target.value }, `embody-${t.id}`)} />
          </Labelled>
          <Hint>Starts with “Dear parent name,”. Leave a blank line between paragraphs. Wrap words in **two stars** to make them bold.</Hint>
          <div className="flex flex-col gap-1">
            <p className="text-small text-fg">Insert a detail</p>
            <div className="flex flex-wrap gap-1">
              {PLACEHOLDERS.map(([k, what]) => (
                <button key={k} type="button" title={what} onClick={() => insert(k)}
                  className="inline-flex min-h-8 items-center rounded-pill border border-line px-2 text-caption text-fg-muted transition-colors duration-150 hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus">
                  {`{${k}}`}
                </button>
              ))}
            </div>
          </div>
          {errors.placeholders && <p role="alert" className="text-caption text-error">{errors.placeholders}</p>}
        </Group>

        <Group title="Summary box and button">
          <Labelled id="em-rows" label="Summary box">
            <textarea id="em-rows" rows={3} value={t.rows.join("\n")} placeholder={"Date | {visit date}\nTime | {visit time}"} className={cn(control, "h-auto resize-y py-2")}
              onChange={(e) => upd({ rows: e.target.value.split("\n") }, `emrows-${t.id}`)} />
          </Labelled>
          <Hint>One line each, written as: label | value. Leave empty for no box.</Hint>
          <Labelled id="em-button" label="Button">
            <input id="em-button" value={t.button} placeholder="No button" className={control} onChange={(e) => upd({ button: e.target.value }, `embtn-${t.id}`)} />
          </Labelled>
          <Hint>Opens the family&apos;s journey at “{step.title}”.</Hint>
        </Group>

        <Group title="Sign-off">
          <Labelled id="em-signoff" label="Closing">
            <input id="em-signoff" value={t.signoff} placeholder="Warm regards," className={control} onChange={(e) => upd({ signoff: e.target.value }, `emso-${t.id}`)} />
          </Labelled>
          <Labelled id="em-team" label="Signed by">
            <input id="em-team" value={t.team} placeholder="Admissions Team" className={control} onChange={(e) => upd({ team: e.target.value }, `emteam-${t.id}`)} />
          </Labelled>
          <Hint>The campus name goes under it.</Hint>
        </Group>

    </EmailForm>
  );
}

function Colour({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const ok = /^#[0-9a-f]{6}$/i.test(value);
  return (
    <Labelled id={id} label={label} error={ok ? undefined : "Enter a colour like #9b2a26"}>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label}, picker`} value={ok ? value : "#000000"} onChange={(e) => onChange(e.target.value)}
          className="h-11 w-14 shrink-0 cursor-pointer rounded-container border border-line bg-surface p-1 focus-visible:outline-2 focus-visible:outline-focus" />
        <input id={id} value={value} maxLength={7} aria-invalid={!ok || undefined} className={control} onChange={(e) => onChange(e.target.value.trim())} />
      </div>
    </Labelled>
  );
}

export function BrandPanel() {
  const { edit, select, notify, ...d } = useSetup();
  const { draft: b, patch, dirty } = useDraft(brandOf(d));
  const { saving, error, run } = useSaving();
  const upd = patch;
  const emailOk = !b.replyTo || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.replyTo);
  const webOk = !b.website || /^https?:\/\/\S+\.\S+/.test(b.website);
  return (
    <SheetForm title="Email branding" description="How every email to families looks" canSave={dirty && emailOk && webOk} why={dirty ? "Fix the highlighted fields" : "Change something to save"}
      saving={saving} error={error}
      onSubmit={() => void run(async () => { edit((x) => { x.brand = b; }); await saveEmails(); notify("Email branding saved"); select({ kind: "emails" }); })}>
        <Group title="Look">
          <Hint>Emails show your school&apos;s name at the top.</Hint>
          <Colour id="br-accent" label="Accent colour" value={b.accent} onChange={(accent) => upd({ accent })} />
          <Hint>The bar along the top and the label above each heading.</Hint>
          <Colour id="br-button" label="Button colour" value={b.button} onChange={(button) => upd({ button })} />
          <Hint>Use a dark colour so the white button text stays readable.</Hint>
          <Labelled id="br-portal" label="Label before each section">
            <input id="br-portal" value={b.portal} className={control} onChange={(e) => upd({ portal: e.target.value })} />
          </Labelled>
        </Group>
        <Group title="Sender">
          <Labelled id="br-from" label="From name">
            <input id="br-from" value={b.fromName} className={control} onChange={(e) => upd({ fromName: e.target.value })} />
          </Labelled>
          <Labelled id="br-reply" label="Replies go to" error={emailOk ? undefined : "Enter an email address, like admissions@school.org"}>
            <input id="br-reply" type="email" value={b.replyTo} placeholder="admissions@school.org" aria-invalid={!emailOk || undefined} className={control}
              onChange={(e) => upd({ replyTo: e.target.value.trim() })} />
          </Labelled>
          <Hint>Emails are sent from the platform&apos;s address so they reach inboxes; a family&apos;s reply comes to you.</Hint>
        </Group>
        <Group title="Footer">
          <Labelled id="br-phone" label="Help line">
            <input id="br-phone" type="tel" value={b.phone} placeholder="1800 10 27333" className={control} onChange={(e) => upd({ phone: e.target.value })} />
          </Labelled>
          <Labelled id="br-web" label="Website" error={webOk ? undefined : "Enter a full link that starts with https://"}>
            <input id="br-web" type="url" value={b.website} placeholder="https://" aria-invalid={!webOk || undefined} className={control}
              onChange={(e) => upd({ website: e.target.value.trim() })} />
          </Labelled>
          <Labelled id="br-tag" label="Last line">
            <input id="br-tag" value={b.tagline} placeholder="Your school's name or motto" className={control} onChange={(e) => upd({ tagline: e.target.value })} />
          </Labelled>
        </Group>
    </SheetForm>
  );
}
