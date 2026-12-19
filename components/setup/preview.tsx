"use client";

import { createContext, useContext, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon, Book02Icon, Calendar03Icon, Call02Icon, Camera01Icon, Cancel01Icon, CheckmarkCircle02Icon, ComputerIcon, File01Icon, HelpCircleIcon, Home01Icon, PenTool01Icon, PlusSignIcon, Pulse01Icon, SmartPhone01Icon, SparklesIcon, Tick02Icon, UserIcon, UserMultiple02Icon, UserMultipleIcon, Wallet01Icon } from "@hugeicons/core-free-icons";
import { feeLine, FIELD_TYPES, inr } from "@/components/setup/field-types";
import { useFeePlans } from "@/components/setup/fees";
import { btn, Segmented } from "@/components/setup/ui";
import { cn } from "@/lib/utils";
import { yearly, type FeePlan } from "@/services/fee.service";
import { LINKS, openGrades, openSlots, openYears, ordered, planFor, useSetup, type Campus, type Field, type Section, type Step } from "@/store/setup.store";

// The family preview copies atlas-admission: its step page (components/admission/step-page.tsx),
// the application form (steps/application-step.tsx) and its controls (steps/application-fields.tsx),
// in its own colours (.theme-atlas in globals.css).

type Val = string | boolean | string[] | undefined;
type Row = Record<string, Val>;
/** sec: the open section; open: phone only, the section form is showing instead of the list */
type Answers = { v: Record<string, Val | Row[]>; sec?: string; open: boolean; miss: boolean; done: boolean };

const filled = (v: unknown) => (Array.isArray(v) ? v.length > 0 : v === true || (typeof v === "string" && v.trim() !== ""));

function shown(f: Field, ctx: Row) {
  const w = f.when;
  if (!w || !w.field) return true;
  const v = ctx[w.field];
  switch (w.op) {
    case "on": return v === true;
    case "off": return !v;
    case "is": return v === w.value;
    case "not": return v !== w.value;
    case "has": return Array.isArray(v) && v.includes(w.value);
  }
}

function sectionStats(s: Section, p: Answers) {
  let req = 0, miss = 0;
  const count = (row: Row) => {
    const ctx = { ...(p.v as Row), ...row };
    s.fields.forEach((f) => {
      if (!f.required || FIELD_TYPES[f.type].stat || !shown(f, ctx)) return;
      req++;
      if (!filled(row[f.key])) miss++;
    });
  };
  if (s.repeat) ((p.v[s.id] as Row[] | undefined) ?? []).forEach(count);
  else count(p.v as Row);
  return { req, miss };
}

// ponytail: icon picked from the section title; add an icon field to Section if schools want to choose
const ICONS: [RegExp, IconSvgElement][] = [
  [/question/i, HelpCircleIcon], [/about/i, SparklesIcon], [/sibling/i, UserMultiple02Icon], [/emergency|contact/i, Call02Icon],
  [/parent|guardian|family/i, UserMultipleIcon], [/child|student/i, UserIcon], [/address|home/i, Home01Icon], [/school|education/i, Book02Icon],
  [/health|medical|support/i, Pulse01Icon], [/declar|consent|sign/i, PenTool01Icon], [/pay|fee/i, Wallet01Icon], [/visit|slot|day|test/i, Calendar03Icon],
];
const iconOf = (title: string) => ICONS.find(([re]) => re.test(title))?.[1] ?? File01Icon;

/** The next 12 days the school is open (not Sunday), starting the day after tomorrow */
function slotDays() {
  const out: Date[] = [];
  const d = new Date();
  d.setDate(d.getDate() + 2);
  while (out.length < 12) {
    if (d.getDay() !== 0) out.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

const wideQuery = "(min-width: 1024px)";
const useWide = () =>
  useSyncExternalStore(
    (cb) => { const m = matchMedia(wideQuery); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => matchMedia(wideQuery).matches,
    () => true,
  );

// Atlas controls
const control = "h-11 w-full rounded-thumb border border-line bg-transparent px-3 text-small text-fg outline-none focus-visible:border-focus focus-visible:ring-3 focus-visible:ring-focus/50 aria-invalid:border-error";
const pill = (on: boolean) =>
  cn("min-h-11 rounded-pill border px-4 py-2 text-small font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-focus/50",
    on ? "border-brand bg-brand text-on-brand" : "border-line text-fg hover:bg-sunken");
const primary = "inline-flex h-12 items-center justify-center gap-2 rounded-container bg-action px-4 text-body font-semibold text-on-action outline-none transition-colors hover:bg-action-hover focus-visible:ring-3 focus-visible:ring-focus/50 disabled:pointer-events-none disabled:opacity-50";
const dashed = "inline-flex h-11 w-full items-center justify-center gap-2 rounded-container border border-dashed border-line bg-surface text-small font-medium text-fg outline-none hover:bg-sunken focus-visible:ring-3 focus-visible:ring-focus/50";
const link = "inline-flex min-h-11 items-center gap-1 rounded-thumb px-1 text-small font-medium text-brand underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-focus/50";

/** What linked fields offer: Your school's campuses and fee plans, and the campus, year and grade the family picked
 * on the application form (or the first of each, so later steps still preview with real choices) */
type Linked = { campuses: Campus[]; plans: FeePlan[]; campus?: Campus; yearId: string; gradeId: string };
const LinkedCtx = createContext<Linked>({ campuses: [], plans: [], yearId: "", gradeId: "" });

const timeLabel = (time: string) => new Date(`2000-01-01T${time}`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

function PvField({ f, row, set, miss, id }: { f: Field; row: Row; set: (k: string, v: Val) => void; miss: boolean; id: string }) {
  const linked = useContext(LinkedCtx);
  const v = row[f.key];
  const bad = miss && f.required && !filled(v) && !FIELD_TYPES[f.type].stat;
  const star = f.required && <span className="text-error"> *</span>;
  const help = f.help && <p className="text-small text-fg-muted">{f.help}</p>;
  const err = bad && <p role="alert" className="text-small text-error">Answer this to continue</p>;
  const wrap = (inner: React.ReactNode, labelFor?: string) => (
    <div className="flex min-w-0 flex-col gap-2">
      {labelFor ? (
        <label htmlFor={labelFor} className="text-small leading-snug font-medium text-fg">{f.label}{star}</label>
      ) : (
        <p className="text-small leading-snug font-medium text-fg">{f.label}{star}</p>
      )}
      {inner}{help}{err}
    </div>
  );
  const invalid = bad || undefined;
  const pick = (options: { value: string; label: string }[], empty: string) =>
    wrap(
      <select id={id} value={(v as string) ?? ""} aria-invalid={invalid} disabled={!options.length} onChange={(e) => set(f.key, e.target.value)} className={cn(control, "disabled:opacity-60")}>
        <option value="">{options.length ? f.placeholder || "Choose" : empty}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>, id);
  const { campus } = linked;

  if (f.source === "campus") return pick(linked.campuses.map((c) => ({ value: c.id, label: c.name || "Unnamed campus" })), "No campuses yet");
  if (f.source === "academic_year") return pick(campus ? openYears(campus).map((y) => ({ value: y.id, label: y.name })) : [], campus ? "No year open for admission" : "Choose the campus first");
  if (f.source === "grade") return pick(campus ? openGrades(campus).map((g) => ({ value: g.id, label: g.label || g.name })) : [], campus ? "No grades at this campus" : "Choose the campus first");
  if (f.source === "visit_slot") {
    const slots = campus ? openSlots(campus).sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`)) : [];
    const chosen = slots.find((x) => x.id === v);
    const days = [...new Set(slots.map((x) => x.date))];
    const day = chosen?.date ?? days[0];
    const dayText = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00`).toLocaleDateString("en-IN", o);
    if (!slots.length) return wrap(<p className="rounded-container bg-sunken px-4 py-3 text-small text-fg">No visit slots open at {campus?.name || "this campus"} yet.</p>);
    return wrap(
      <>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {days.map((d) => (
            <button key={d} type="button" aria-pressed={d === day} onClick={() => set(f.key, slots.find((x) => x.date === d)!.id)}
              className={cn("flex min-w-14 flex-col items-center rounded-container border px-2 py-2 text-caption outline-none focus-visible:ring-3 focus-visible:ring-focus/50",
                d === day ? "border-brand bg-brand text-on-brand" : "border-line text-fg hover:bg-sunken")}>
              {dayText(d, { weekday: "short" })}<b className="text-h3">{dayText(d, { day: "numeric" })}</b>{dayText(d, { month: "short" })}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {slots.filter((x) => x.date === day).map((x) => (
            <button key={x.id} type="button" aria-pressed={x.id === v} onClick={() => set(f.key, x.id)} className={pill(x.id === v)}>{timeLabel(x.start)}</button>
          ))}
        </div>
        {chosen && <p className="text-small text-success">Booked for {dayText(chosen.date, { weekday: "long", day: "numeric", month: "long" })} at {timeLabel(chosen.start)}</p>}
      </>);
  }

  switch (f.type) {
    case "text": case "email": case "tel": case "number": case "date":
      return wrap(<input id={id} type={f.type} value={(v as string) ?? ""} placeholder={f.placeholder} min={f.min || undefined} max={f.max || undefined}
        aria-invalid={invalid} onChange={(e) => set(f.key, e.target.value)} className={control} />, id);
    case "textarea":
      return wrap(<textarea id={id} rows={3} value={(v as string) ?? ""} placeholder={f.placeholder} aria-invalid={invalid}
        onChange={(e) => set(f.key, e.target.value)} className={cn(control, "h-auto py-2")} />, id);
    case "select":
      return wrap(
        <select id={id} value={(v as string) ?? ""} aria-invalid={invalid} onChange={(e) => set(f.key, e.target.value)} className={control}>
          <option value="">{f.placeholder || "Choose"}</option>
          {f.options.map((o) => <option key={o}>{o}</option>)}
        </select>, id);
    case "seg":
      return wrap(
        <div role="group" aria-label={f.label} className="flex flex-wrap gap-2">
          {f.options.map((o) => (
            <button key={o} type="button" aria-pressed={o === v} onClick={() => set(f.key, o)} className={pill(o === v)}>{o}</button>
          ))}
        </div>);
    case "chips": {
      const a = (v as string[]) ?? [];
      // "None" can't sit alongside anything else
      const toggle = (o: string) => set(f.key, a.includes(o) ? a.filter((x) => x !== o) : o === "None" ? ["None"] : [...a.filter((x) => x !== "None"), o]);
      return wrap(
        <div role="group" aria-label={f.label} className="flex flex-wrap gap-2">
          {f.options.map((o) => (
            <button key={o} type="button" aria-pressed={a.includes(o)} className={pill(a.includes(o))} onClick={() => toggle(o)}>{o}</button>
          ))}
        </div>);
    }
    case "tags": {
      const a = (v as string[]) ?? [];
      const add = (el: HTMLInputElement) => {
        const t = el.value.trim();
        el.value = "";
        if (t && !a.some((x) => x.toLowerCase() === t.toLowerCase())) set(f.key, [...a, t]);
      };
      return wrap(
        <div className="flex flex-col gap-2">
          {a.length > 0 && (
            <div role="group" aria-label={f.label} className="flex flex-wrap gap-2">
              {a.map((o) => (
                <button key={o} type="button" aria-label={`Remove ${o}`} className={cn(pill(true), "inline-flex items-center gap-2")} onClick={() => set(f.key, a.filter((x) => x !== o))}>
                  {o}<HugeiconsIcon icon={Cancel01Icon} className="size-4" aria-hidden />
                </button>
              ))}
            </div>
          )}
          <input id={id} type="text" maxLength={50} aria-invalid={invalid} className={control}
            placeholder={a.length ? "Add another and press Enter" : "Type and press Enter"}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(e.currentTarget); } }}
            onBlur={(e) => add(e.currentTarget)} />
        </div>, id);
    }
    case "toggle":
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4">
            <span className="flex flex-col gap-1">
              <label htmlFor={id} className="text-small leading-snug text-fg">{f.label}{star}</label>
              {help}
            </span>
            <button id={id} type="button" role="switch" aria-checked={v === true} aria-invalid={invalid} onClick={() => set(f.key, v !== true)}
              className="relative h-7 w-12 shrink-0 rounded-pill bg-fg-muted/25 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-focus/50 aria-checked:bg-brand">
              <span aria-hidden className={cn("absolute top-1 left-1 size-5 rounded-pill bg-surface shadow-raised transition-transform", v === true && "translate-x-5")} />
            </button>
          </div>
          {err}
        </div>
      );
    case "file":
      return wrap(
        <div className={cn("flex items-center gap-3 rounded-container border border-dashed p-3", bad ? "border-error bg-error-soft" : "border-line")}>
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-thumb has-focus-visible:ring-3 has-focus-visible:ring-focus/50">
            <span className="grid size-9 shrink-0 place-items-center rounded-pill bg-accent-soft text-brand">
              {v ? <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-4" aria-hidden /> : <HugeiconsIcon icon={Camera01Icon} className="size-4" aria-hidden />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-small font-semibold text-fg">{(v as string) || "Take a photo or choose a file"}</span>
              <span className="block text-caption text-fg-muted">{v ? "Choose another file to replace it" : `${f.accept}, up to ${f.maxMb} MB`}</span>
            </span>
            <input type="file" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) set(f.key, file.name); e.target.value = ""; }} />
          </label>
          {v ? <button type="button" className={link} onClick={() => set(f.key, "")}>Remove</button>
            : <button type="button" className={link} onClick={() => set(f.key, `${f.key}-sample.pdf`)}>Use sample</button>}
        </div>);
    case "note":
      return (
        <div className="rounded-container bg-sunken px-4 py-3">
          <p className="text-small font-semibold text-fg">{f.label}</p>
          {f.help && <p className="text-small text-fg-muted">{f.help}</p>}
        </div>
      );
    case "slot": {
      const days = slotDays();
      const [di, tm] = ((v as string) || "").split("|");
      const d = Number(di) || 0;
      return wrap(
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {days.map((x, i) => (
              <button key={i} type="button" aria-pressed={i === d && !!v} onClick={() => set(f.key, `${i}|${tm ?? ""}`)}
                className={cn("flex min-w-14 flex-col items-center rounded-container border px-2 py-2 text-caption outline-none focus-visible:ring-3 focus-visible:ring-focus/50",
                  i === d && v ? "border-brand bg-brand text-on-brand" : "border-line text-fg hover:bg-sunken")}>
                {x.toLocaleDateString("en-IN", { weekday: "short" })}
                <b className="text-h3">{x.getDate()}</b>
                {x.toLocaleDateString("en-IN", { month: "short" })}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {f.options.map((t) => (
              <button key={t} type="button" aria-pressed={tm === t} onClick={() => set(f.key, `${d}|${t}`)} className={pill(tm === t)}>{t}</button>
            ))}
          </div>
          {v && tm && (
            <p className="text-small text-success">Booked for {days[d]!.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} at {tm}</p>
          )}
        </>);
    }
    case "payment": {
      const plan = f.source && campus ? planFor(linked.plans, f.source === "registration_fee" ? "registration" : "admission", campus.id, linked.yearId, linked.gradeId) : undefined;
      if (f.source && !plan) {
        return <p className="rounded-container bg-sunken px-4 py-3 text-small text-fg">No {LINKS[f.source].label.toLowerCase()} plan for this campus, year and grade yet. Add one under Fees.</p>;
      }
      const lines: [string, number][] = plan ? plan.items.filter((i) => !i.optional).map((i) => [i.label, yearly(i, plan.terms)]) : f.options.map(feeLine);
      const total = lines.reduce((t, [, n]) => t + n, 0);
      const m = (v as string) || "UPI";
      return (
        <div className="flex flex-col gap-3">
          <div className="divide-y divide-line rounded-container border border-line text-small">
            {lines.map(([k, n], i) => (
              <p key={i} className="flex justify-between gap-4 px-4 py-3"><span>{k}</span><span className="tabular-nums">{inr(n)}</span></p>
            ))}
            <p className="flex justify-between gap-4 px-4 py-3 font-semibold"><span>Amount payable</span><span className="tabular-nums">{inr(total)}</span></p>
          </div>
          <div role="group" aria-label="How you'll pay" className="flex flex-wrap gap-2">
            {["UPI", "Bank transfer"].map((o) => (
              <button key={o} type="button" aria-pressed={o === m} onClick={() => set(f.key, o)} className={pill(o === m)}>{o}</button>
            ))}
          </div>
          <p className="rounded-container bg-sunken px-4 py-3 text-small text-fg">
            {m === "UPI" ? "Pay the school's UPI ID with any UPI app, then add the reference below." : "Use the account details your counsellor shares, then add the reference below."}
          </p>
        </div>
      );
    }
  }
}

function ProgressRing({ value }: { value: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <span className="relative flex size-14 shrink-0 items-center justify-center" role="img" aria-label={`${value}% complete`}>
      <svg viewBox="0 0 56 56" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" className="stroke-sunken" />
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} className="stroke-brand transition-[stroke-dashoffset]" />
      </svg>
      <span className="text-small font-semibold tabular-nums">{value}%</span>
    </span>
  );
}

const Body = ({ className, ...props }: React.ComponentProps<"div">) => <div className={cn("flex flex-1 flex-col gap-8 px-6 py-6", className)} {...props} />;
const Footer = ({ className, ...props }: React.ComponentProps<"div">) => <div className={cn("flex shrink-0 flex-col gap-2 border-t border-line bg-surface px-6 py-4", className)} {...props} />;
const pad = (n: number) => String(n).padStart(2, "0");

/** The selected step as a family sees it in Atlas, with working answers */
export function Preview() {
  const { sel, steps, stages, school, me, campuses, select, notify } = useSetup();
  const { plans } = useFeePlans();
  const [device, setDevice] = useState<"desk" | "phone">("desk");
  const wide = useWide();
  const store = useRef<Record<string, Answers>>({});
  const [, rerender] = useReducer((x: number) => x + 1, 0);

  const all = ordered({ stages, steps });
  const stepId = sel.kind === "step" ? sel.id : sel.kind === "field" || sel.kind === "section" ? sel.stepId : all[0]?.id;
  const st = steps.find((s) => s.id === stepId) ?? all[0];
  if (!st) return <p className="py-24 text-center text-body text-fg-muted">Add a step to preview it.</p>;

  const idx = all.indexOf(st) + 1;
  const p = (store.current[st.id] ??= { v: {}, open: false, miss: false, done: false });

  // The family's campus, year and grade from the application form; later steps fall back to the first of each
  const answer = (source: "campus" | "academic_year" | "grade") => {
    const v = store.current[LINKS[source].step]?.v[LINKS[source].key];
    return typeof v === "string" ? v : "";
  };
  const onForm = st.id === LINKS.campus.step;
  const campus = campuses.find((c) => c.id === answer("campus")) ?? (onForm ? undefined : campuses[0]);
  const linked: Linked = {
    campuses, plans: plans ?? [], campus,
    yearId: answer("academic_year") || (!onForm && campus && openYears(campus)[0]?.id) || "",
    gradeId: answer("grade") || (!onForm && campus && openGrades(campus)[0]?.id) || "",
  };
  st.sections.forEach((s) => {
    if (!s.repeat) return;
    const rows = ((p.v[s.id] as Row[] | undefined) ??= []);
    while (rows.length < s.repeat.min) rows.push({});
  });
  const stats = st.sections.map((s) => sectionStats(s, p));
  const req = stats.reduce((n, x) => n + x.req, 0);
  const missing = stats.reduce((n, x) => n + x.miss, 0);
  const pct = req ? Math.round(((req - missing) / req) * 100) : 100;
  const todo = st.sections.find((_, n) => stats[n]!.miss);
  const many = st.sections.length > 1;
  // As in Atlas: on a wide screen the section list sits beside the open section; on a phone you drill in
  const split = many && device === "desk" && wide;
  const sec = st.sections.find((s) => s.id === p.sec) ?? (split || !many ? (todo ?? st.sections[0]) : undefined);
  const i = sec ? st.sections.indexOf(sec) : -1;
  const showForm = !!sec && (split || !many || p.open);
  const next = all[idx];

  const go = (s: Step | undefined) => s && select({ kind: "step", id: s.id });
  const setter = (row: Row) => (k: string, v: Val) => { row[k] = v; rerender(); };
  const open = (id: string) => { p.sec = id; p.open = true; rerender(); };

  const finish = () => { p.done = true; p.miss = false; p.open = false; rerender(); notify(many ? "Application submitted" : `${st.cta || "Done"}: done`); };
  const save = () => {
    if (!sec) return;
    const left = stats[i]!.miss;
    if (left) {
      p.miss = true;
      rerender();
      notify(`${left} required ${left === 1 ? "answer" : "answers"} missing in ${sec.title}`);
      return;
    }
    if (!many) return finish();
    const after = st.sections[i + 1];
    // Last section saved: back to the list (phone) or on to whatever is still missing (wide)
    p.sec = after?.id ?? todo?.id;
    p.open = !!after;
    rerender();
  };

  const status = (x: { req: number; miss: number }) =>
    p.done ? "Submitted" : x.req === 0 ? "Optional" : x.miss ? `${x.miss} required left` : "Complete";

  const overview = (
    <>
      <Body>
        <div className="flex items-center gap-4">
          <ProgressRing value={p.done ? 100 : pct} />
          <div className="min-w-0">
            <p className="font-semibold">{p.done ? `${st.title} is submitted` : "New application"}</p>
            <p className="text-small text-fg-muted">
              {p.done ? "You can still add or change answers any time." : todo ? `Next: ${todo.title}. Saved as you go.` : "Everything required is filled in. Submit when you're ready."}
            </p>
          </div>
        </div>
        <ul className="divide-y divide-line rounded-container border border-line">
          {st.sections.map((s, n) => {
            const Icon = iconOf(s.title);
            const x = stats[n]!;
            const complete = x.miss === 0;
            return (
              <li key={s.id}>
                <button type="button" onClick={() => open(s.id)} aria-current={split && s === sec ? "step" : undefined}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-sunken focus-visible:bg-sunken aria-[current=step]:bg-accent-soft">
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-pill", complete || p.done ? "bg-brand text-on-brand" : "bg-sunken text-fg-muted")}>
                    {complete && !p.done ? <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-4" aria-hidden /> : <HugeiconsIcon icon={Icon} className="size-4" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium break-words">{s.title}</span>
                    <span className={cn("block text-caption", p.miss && x.miss ? "font-medium text-error" : "text-fg-muted")}>{status(x)}</span>
                  </span>
                  <HugeiconsIcon icon={ArrowRight01Icon} className="size-4 shrink-0 text-fg-muted" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </Body>
      <Footer>
        {p.done ? (
          next ? <button type="button" className={primary} onClick={() => go(next)}>Next: {next.title}</button>
            : <button type="button" className={primary} onClick={() => { p.done = false; rerender(); }}>Fill it in again</button>
        ) : (
          <>
            <p className="text-center text-caption text-fg-muted">You can still add or change answers after you submit.</p>
            <button type="button" className={cn(primary, "h-auto min-h-12 py-3 leading-snug")} disabled={pct < 100} onClick={finish}>
              {pct < 100 ? "Complete the required fields to submit" : st.cta || "Submit application"}
            </button>
          </>
        )}
      </Footer>
    </>
  );

  let form: React.ReactNode = null;
  if (sec) {
    const rows = sec.repeat ? (p.v[sec.id] as Row[]) : null;
    const fields = (row: Row, path: string) => {
      const list = sec.fields.filter((f) => shown(f, { ...(p.v as Row), ...row }));
      return list.length ? (
        list.map((f) => <PvField key={f.id} f={f} row={row} set={setter(row)} miss={p.miss} id={`pv-${path}-${f.id}`} />)
      ) : (
        <p className="rounded-container bg-sunken px-4 py-3 text-small text-fg-muted">No fields in this section yet. Switch to Build to add some.</p>
      );
    };
    form = (
      <>
        <Body className="gap-6">
          <div>
            {many && !split && (
              <button type="button" onClick={() => { p.open = false; rerender(); }} className={cn(link, "-ml-1")}>
                <HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden />All sections
              </button>
            )}
            <h3 className="text-h3 font-semibold">{sec.title}</h3>
            {many && <p className="text-caption text-fg-muted">Section {i + 1} of {st.sections.length}</p>}
          </div>
          {rows ? (
            <>
              {rows.map((r, ri) => (
                <fieldset key={ri} className="flex min-w-0 flex-col gap-5 rounded-container border border-line p-4">
                  <legend className="px-1 text-small font-semibold">{sec.repeat!.one} {ri + 1}</legend>
                  {fields(r, `${sec.id}-${ri}`)}
                  {rows.length > sec.repeat!.min && (
                    <button type="button" onClick={() => { rows.splice(ri, 1); rerender(); }} className="min-h-11 self-start text-small font-medium text-error hover:underline">Remove</button>
                  )}
                </fieldset>
              ))}
              {rows.length < 6 && (
                <button type="button" className={dashed} onClick={() => { rows.push({}); rerender(); }}>
                  <HugeiconsIcon icon={PlusSignIcon} className="size-4" aria-hidden />{sec.repeat!.add}
                </button>
              )}
            </>
          ) : (
            <div className="flex flex-col gap-5">{fields(p.v as Row, sec.id)}</div>
          )}
        </Body>
        <Footer>
          <button type="button" className={primary} onClick={save}>
            {!many ? st.cta || "Continue" : i === st.sections.length - 1 ? "Save and review" : "Save and continue"}
          </button>
        </Footer>
      </>
    );
  }

  let card: React.ReactNode;
  if (!st.sections.length) {
    card = <Body><p className="text-body text-fg-muted">This step has no sections yet. Switch to Build to add some.</p></Body>;
  } else if (p.done && !many) {
    card = (
      <Body className="items-center py-12 text-center">
        <span className="grid size-12 place-items-center rounded-pill bg-brand text-on-brand"><HugeiconsIcon icon={Tick02Icon} className="size-6" aria-hidden /></span>
        <div>
          <p className="text-h3 font-semibold">{st.title} is done</p>
          <p className="text-small text-fg-muted">Families move on to the next step from here.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className={link} onClick={() => { p.done = false; rerender(); }}>Fill it in again</button>
          {next && <button type="button" className={primary} onClick={() => go(next)}>Next: {next.title}</button>}
        </div>
      </Body>
    );
  } else if (split) {
    card = (
      <div className="grid grid-cols-[20rem_minmax(0,1fr)] divide-x divide-line">
        <div className="flex flex-col">{overview}</div>
        <div className="flex flex-col">{form}</div>
      </div>
    );
  } else {
    card = <div className="flex flex-col">{showForm ? form : overview}</div>;
  }

  const initials = (me?.name ?? "Parent").split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  const badge = !st.enabled ? ["Off", "bg-sunken text-fg-muted"] : p.done ? ["Done", "bg-success-soft text-success"] : ["To do", "bg-accent-soft text-brand"];

  return (
    <LinkedCtx.Provider value={linked}>
    <div className="flex w-full flex-col items-center gap-4 pb-12">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" className={btn} disabled={idx <= 1} onClick={() => go(all[idx - 2])}>Previous step</button>
        <div className="w-60">
          <Segmented label="Preview size" value={device} onChange={setDevice}
            options={[
              { value: "desk", label: <><HugeiconsIcon icon={ComputerIcon} className="size-4" aria-hidden />Desktop</> },
              { value: "phone", label: <><HugeiconsIcon icon={SmartPhone01Icon} className="size-4" aria-hidden />Phone</> },
            ]} />
        </div>
        <button type="button" className={btn} disabled={idx >= all.length} onClick={() => go(next)}>Next step</button>
        <button type="button" className={btn} onClick={() => { delete store.current[st.id]; rerender(); notify("Answers cleared"); }}>Clear answers</button>
      </div>

      <div className={cn("theme-atlas w-full overflow-hidden rounded-container border border-line bg-canvas text-fg shadow-float transition-[max-width] duration-300", device === "phone" ? "max-w-sm" : "max-w-6xl")}>
        <header className="flex h-16 items-center gap-4 border-b border-line bg-canvas px-4 sm:px-6">
          <b className="min-w-0 truncate text-h3 font-semibold text-brand">{school?.name}</b>
          <span className="ml-auto hidden text-small text-fg-muted sm:block">Admissions</span>
          <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-pill bg-brand text-caption font-semibold text-on-brand">{initials || "P"}</span>
        </header>
        <div className="p-4 sm:p-6">
          <span className={cn(link, "-ml-1")}><HugeiconsIcon icon={ArrowLeft01Icon} className="size-4" aria-hidden />Back to your journey</span>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-small text-fg-muted tabular-nums">Step {pad(idx)} of {pad(all.length)}</p>
              <h1 className="mt-1 text-h1 font-bold tracking-tight break-words">{st.title}</h1>
            </div>
            <span className={cn("rounded-pill px-2 py-1 text-caption font-medium", badge[1])}>{badge[0]}</span>
          </div>
          {(!st.enabled || st.owner !== "family") && (
            <p className="mt-4 rounded-container bg-warn-soft px-4 py-3 text-small text-warn">
              {!st.enabled ? "This step is off, so families skip it. You're seeing it as it would look. " : ""}
              {st.owner === "admissions" ? "Families see this step as a status. The admissions team fills in the form below." : st.owner === "auto" ? "Nothing is needed from anyone here. This step completes on its own." : ""}
            </p>
          )}
          <div className="mt-6 overflow-clip rounded-container bg-surface ring-1 ring-fg/5">{card}</div>
        </div>
      </div>
      <p className="text-caption text-fg-muted">Answers typed here stay in this preview. Nothing is sent to families.</p>
    </div>
    </LinkedCtx.Provider>
  );
}
