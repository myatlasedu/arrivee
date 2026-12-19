"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, LinkSquare02Icon, PaintBoardIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Labelled, Select } from "@/components/setup/canvas";
import { Group, Hint } from "@/components/setup/inspector";
import { Bone, btn, control, ImagePick, SwitchRow, Tag } from "@/components/setup/ui";
import { useDraft, useSaving } from "@/hooks/use-draft";
import { SheetForm } from "@/components/setup/sheet-form";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  blankBrand, FONTS, getBranding, HEX_RE, resetCampusBrand, saveCampusBrand, saveSchoolBrand, SUBDOMAIN_RE,
  type Branding as BrandingData, type CampusBrand, type PortalBrand, type SchoolBrand,
} from "@/services/branding.service";
import { uploadFile } from "@/services/upload.service";
import { useSetup } from "@/store/setup.store";

// The family portal's look and address, school-wide with per-campus overrides (arrivee_branding). Families open
// the portal at the school's subdomain, or at the common domain with the school's 4-character code.

const card = "rounded-container border border-line bg-surface";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_RE = /^https?:\/\/\S+\.\S+/;

type Store = {
  data?: BrandingData; error?: string; loading?: boolean;
  load: () => Promise<void>; putSchool: (s: SchoolBrand) => void; putCampus: (c: CampusBrand) => void; dropCampus: (id: string) => void;
};

const useBranding = create<Store>((set, get) => ({
  load: async () => {
    if (get().loading) return;
    set({ loading: true, error: undefined });
    try {
      set({ data: await getBranding(), loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
    }
  },
  putSchool: (school) => set((s) => ({ data: s.data && { ...s.data, school } })),
  putCampus: (c) => set((s) => ({ data: s.data && { ...s.data, campuses: [...s.data.campuses.filter((x) => x.campusId !== c.campusId), c] } })),
  dropCampus: (id) => set((s) => ({ data: s.data && { ...s.data, campuses: s.data.campuses.filter((x) => x.campusId !== id) } })),
}));

const useLoadedBranding = () => {
  const store = useBranding();
  const needed = !store.data && !store.error && !store.loading;
  useEffect(() => { if (needed) void useBranding.getState().load(); }, [needed]);
  return store;
};

/** Black or white text, whichever reads better on the colour */
const onColor = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return (l + 0.05) / 0.05 > 1.05 / (l + 0.05) ? "#000000" : "#ffffff";
};

/** Each field's own value, or the school's where it's blank: what families see */
const merge = (own: PortalBrand, school?: PortalBrand): PortalBrand =>
  school ? (Object.fromEntries(Object.entries(own).map(([k, v]) => [k, (Array.isArray(v) ? v.length : v) ? v : school[k as keyof PortalBrand]])) as PortalBrand) : own;

/** What's wrong with the fields, by name */
function brandErrors(b: PortalBrand) {
  const e: Partial<Record<keyof PortalBrand, string>> = {};
  if (b.primary && !HEX_RE.test(b.primary)) e.primary = "Use a colour like #1F6FEB";
  if (b.accent && !HEX_RE.test(b.accent)) e.accent = "Use a colour like #1F6FEB";
  if (b.helpEmail && !EMAIL_RE.test(b.helpEmail)) e.helpEmail = "Enter an email like admissions@school.org";
  if (b.replyTo && !EMAIL_RE.test(b.replyTo)) e.replyTo = "Enter an email like admissions@school.org";
  if (b.website && !URL_RE.test(b.website)) e.website = "Start with https://, like https://school.org";
  if (b.privacyUrl && !URL_RE.test(b.privacyUrl)) e.privacyUrl = "Start with https://";
  return e;
}

function Color({ id, label, value, inherit, error, onChange }: { id: string; label: string; value: string; inherit?: string; error?: string; onChange: (v: string) => void }) {
  const shown = HEX_RE.test(value) ? value : inherit && HEX_RE.test(inherit) ? inherit : "#808080";
  return (
    <Labelled id={id} label={label} error={error}>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label}, picker`} value={shown} onChange={(e) => onChange(e.target.value)}
          className="h-11 w-14 shrink-0 cursor-pointer rounded-container border border-line bg-sunken p-1" />
        <input id={id} value={value} placeholder={inherit ? `Same as the school (${inherit})` : "#1F6FEB"} aria-invalid={!!error} spellCheck={false}
          className={cn(control, "font-mono")} onChange={(e) => onChange(e.target.value.trim())} />
      </div>
    </Labelled>
  );
}

/** The look and login content, for the school or (with `inherit`) a campus whose blank fields use the school's */
function BrandFields({ v, set, inherit }: { v: PortalBrand; set: (patch: Partial<PortalBrand>) => void; inherit?: PortalBrand }) {
  const e = brandErrors(v);
  const same = (x: string) => (inherit && x ? `Same as the school: ${x}` : undefined);
  const upload = (file: File, onProgress: (p: number) => void) => uploadFile("brand_image", file, onProgress);
  return (
    <>
      <Group title="Look">
        <ImagePick id={`${inherit ? "cb" : "sb"}-logo`} label="Logo" value={v.logo || inherit?.logo} upload={upload}
          hint={inherit && !v.logo ? "Using the campus logo or the school's. Upload one to change it here." : "Shown at the top of every portal page and email. PNG or SVG, up to 5 MB."}
          onChange={(url, key) => set({ logo: url, logoKey: key ?? "" })} />
        <ImagePick id={`${inherit ? "cb" : "sb"}-hero`} label="Login page picture" wide value={v.hero || inherit?.hero} upload={upload}
          hint="A photo of the campus or children at school, beside the sign-in form." onChange={(url, key) => set({ hero: url, heroKey: key ?? "" })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Color id={`${inherit ? "cb" : "sb"}-primary`} label="Main colour" value={v.primary} inherit={inherit?.primary} error={e.primary} onChange={(primary) => set({ primary })} />
          <Color id={`${inherit ? "cb" : "sb"}-accent`} label="Highlight colour" value={v.accent} inherit={inherit?.accent} error={e.accent} onChange={(accent) => set({ accent })} />
        </div>
        <Hint>Buttons use the main colour. Their text turns black or white, whichever reads better.</Hint>
        <Labelled id={`${inherit ? "cb" : "sb"}-font`} label="Font">
          <Select id={`${inherit ? "cb" : "sb"}-font`} value={v.font} onChange={(ev) => set({ font: ev.target.value })}>
            <option value="">{inherit ? `Same as the school${inherit.font ? ` (${FONTS.find((f) => f.value === inherit.font)?.label})` : ""}` : "Inter (default)"}</option>
            {FONTS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </Select>
        </Labelled>
      </Group>
      <Group title="Login page">
        <Labelled id={`${inherit ? "cb" : "sb"}-title`} label="Heading">
          <input id={`${inherit ? "cb" : "sb"}-title`} value={v.loginTitle} maxLength={120} placeholder={same(inherit?.loginTitle ?? "") ?? "e.g. Apply to Green Valley School"}
            className={control} onChange={(ev) => set({ loginTitle: ev.target.value })} />
        </Labelled>
        <Labelled id={`${inherit ? "cb" : "sb"}-intro`} label="Introduction">
          <textarea id={`${inherit ? "cb" : "sb"}-intro`} rows={3} value={v.loginIntro} placeholder={same(inherit?.loginIntro ?? "") ?? "Two lines on what makes the school or campus special."}
            className={cn(control, "h-auto py-2")} onChange={(ev) => set({ loginIntro: ev.target.value })} />
        </Labelled>
        <Labelled id={`${inherit ? "cb" : "sb"}-highlights`} label="Highlights, one per line">
          <textarea id={`${inherit ? "cb" : "sb"}-highlights`} rows={4} value={v.highlights.join("\n")}
            placeholder={inherit?.highlights.length ? `Same as the school:\n${inherit.highlights.join("\n")}` : "Cambridge curriculum\nTransport across the city\nSmall classes"}
            className={cn(control, "h-auto py-2")} onChange={(ev) => set({ highlights: ev.target.value.split("\n").slice(0, 6) })} />
        </Labelled>
        <Hint>Up to 6 short lines, shown as a list under the introduction.</Hint>
      </Group>
      <Group title="Contact and footer">
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            ["helpPhone", "Help line", "tel", "1800 102 7333"], ["helpEmail", "Help email", "email", "admissions@school.org"],
            ["website", "Website", "url", "https://school.org"], ["privacyUrl", "Privacy policy link", "url", "https://school.org/privacy"],
            ["fromName", "Emails come from", "text", "Green Valley Admissions"], ["replyTo", "Replies go to", "email", "admissions@school.org"],
          ] as const).map(([k, label, type, ph]) => (
            <Labelled key={k} id={`${inherit ? "cb" : "sb"}-${k}`} label={label} error={e[k]}>
              <input id={`${inherit ? "cb" : "sb"}-${k}`} type={type} value={v[k]} placeholder={same(inherit?.[k] ?? "") ?? ph} aria-invalid={!!e[k]}
                className={control} onChange={(ev) => set({ [k]: ev.target.value })} />
            </Labelled>
          ))}
        </div>
        <Labelled id={`${inherit ? "cb" : "sb"}-footer`} label="Footer line">
          <input id={`${inherit ? "cb" : "sb"}-footer`} value={v.footer} maxLength={300} placeholder={same(inherit?.footer ?? "") ?? "e.g. Affiliated to Cambridge Assessment International Education"}
            className={control} onChange={(ev) => set({ footer: ev.target.value })} />
        </Labelled>
      </Group>
    </>
  );
}

/** A small picture of the login page with this look */
function LoginPreview({ b, school, campus }: { b: PortalBrand; school: string; campus?: string }) {
  const primary = HEX_RE.test(b.primary) ? b.primary : undefined;
  return (
    <figure className={cn(card, "overflow-hidden")} aria-label="Login page preview">
      <div className="grid sm:grid-cols-2">
        <div className="flex flex-col gap-3 p-4 sm:p-6">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage link */}
            {b.logo ? <img src={b.logo} alt="" className="size-8 rounded-thumb object-contain" /> : <HugeiconsIcon icon={PaintBoardIcon} className="size-6 text-fg-muted" aria-hidden />}
            <span className="text-small font-semibold text-fg">{school}{campus && `, ${campus}`}</span>
          </div>
          <p className="text-h3 font-semibold text-fg">{b.loginTitle || `Apply to ${school}`}</p>
          {b.loginIntro && <p className="text-small text-fg-muted">{b.loginIntro}</p>}
          {b.highlights.filter(Boolean).length > 0 && (
            <ul className="flex flex-col gap-1 text-small text-fg">
              {b.highlights.filter(Boolean).map((h, i) => <li key={i} className="flex items-center gap-2"><HugeiconsIcon icon={Tick02Icon} className="size-4 text-fg-muted" aria-hidden />{h}</li>)}
            </ul>
          )}
          <div className="h-11 rounded-container border border-line bg-sunken px-3 text-small leading-11 text-fg-muted">Parent&apos;s email</div>
          {/* The school's own colour: data, not a design token */}
          <div className="grid h-11 place-items-center rounded-pill text-small font-semibold" style={primary ? { background: primary, color: onColor(primary) } : undefined}>
            <span className={primary ? undefined : "text-fg"}>Send me a code</span>
          </div>
          {(b.helpPhone || b.footer) && <p className="text-caption text-fg-muted">{[b.helpPhone && `Help: ${b.helpPhone}`, b.footer].filter(Boolean).join(" · ")}</p>}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed storage link */}
        {b.hero ? <img src={b.hero} alt="" className="hidden size-full object-cover sm:block" /> : <div className="hidden bg-sunken sm:block" />}
      </div>
      <figcaption className="border-t border-line px-4 py-2 text-caption text-fg-muted">Preview of the sign-in page families see</figcaption>
    </figure>
  );
}

function PortalAddress({ v, set, domain, saved }: { v: SchoolBrand; set: (p: Partial<SchoolBrand>) => void; domain: string; saved: SchoolBrand }) {
  const [copied, setCopied] = useState(false);
  const subError = v.subdomain && !SUBDOMAIN_RE.test(v.subdomain) ? "Use 3 to 40 lowercase letters, numbers or hyphens, like green-valley" : undefined;
  const copy = async () => {
    try { await navigator.clipboard.writeText(saved.portalUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* the link is shown to copy by hand */ }
  };
  return (
    <section className={cn(card, "flex flex-col gap-4 p-4 sm:p-6")}>
      <div>
        <h2 className="text-h3 font-semibold text-fg">Portal address</h2>
        <p className="mt-1 text-small text-fg-muted">Where families sign in and apply. Share this link on your website and in your messages.</p>
      </div>
      <SwitchRow title="Use a subdomain" sub={`Families open ${v.subdomain || "your-school"}.${domain}`} checked={v.isSubdomain}
        disabled={!v.isSubdomain && (!v.subdomain || !!subError)} onChange={(isSubdomain) => set({ isSubdomain })} />
      <Labelled id="sb-subdomain" label="Subdomain" error={subError}>
        <div className="flex items-center gap-2">
          <input id="sb-subdomain" value={v.subdomain} placeholder="green-valley" spellCheck={false} aria-invalid={!!subError} className={cn(control, "font-mono")}
            onChange={(e) => set({ subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""), ...(e.target.value ? {} : { isSubdomain: false }) })} />
          <span className="shrink-0 text-small text-fg-muted">.{domain}</span>
        </div>
      </Labelled>
      {!v.isSubdomain && <Hint>Choose a subdomain to turn on the subdomain address. Until then families use the school code below.</Hint>}
      <div className="flex flex-wrap items-center gap-2">
        <Tag>School code {saved.code}</Tag>
        <a href={saved.portalUrl} target="_blank" rel="noreferrer" className={cn(btn, "max-w-full")}>
          <HugeiconsIcon icon={LinkSquare02Icon} className="size-4" aria-hidden /><span className="truncate">{saved.portalUrl.replace(/^https?:\/\//, "")}</span>
        </a>
        <button type="button" className={btn} onClick={() => void copy()}>
          {copied ? <HugeiconsIcon icon={Tick02Icon} className="size-4" aria-hidden /> : <HugeiconsIcon icon={Copy01Icon} className="size-4" aria-hidden />}{copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <p className="text-caption text-fg-muted">
        {saved.isSubdomain ? `The old address ${domain}/${saved.code} sends families here.` : "The code is fixed, so links you've already shared keep working."}
      </p>
    </section>
  );
}

function SchoolBrandForm({ data }: { data: BrandingData }) {
  const { school } = useSetup();
  const putSchool = useBranding((s) => s.putSchool);
  const [v, setV] = useState(data.school);
  const set = (patch: Partial<SchoolBrand>) => setV((x) => ({ ...x, ...patch }));
  const valid = !Object.keys(brandErrors(v)).length && (!v.subdomain || SUBDOMAIN_RE.test(v.subdomain)) && (!v.isSubdomain || !!v.subdomain);
  const dirty = JSON.stringify(v) !== JSON.stringify(data.school);
  const { saving, error, run } = useSaving();
  const notify = useSetup((s) => s.notify);
  const save = () => run(async () => {
    putSchool(await saveSchoolBrand(v));
    notify("Branding saved. The portal shows it now");
  });
  return (
    <>
      <PortalAddress v={v} set={set} domain={data.domain} saved={data.school} />
      <LoginPreview b={v} school={school?.name ?? "Your school"} />
      <section className={cn(card, "px-4 sm:px-6")}>
        <BrandFields v={v} set={set} />
      </section>
      {/* Nothing is sent until Save; the bar stays in view while there's something to save */}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-lg">
        <p role={error ? "alert" : "status"} className={cn("min-w-0 flex-1 text-sm", error ? "text-destructive" : "text-muted-foreground")}>
          {error ?? (!dirty ? "All changes saved" : valid ? "You have unsaved changes" : "Fix the highlighted fields to save")}
        </p>
        {dirty && <Button type="button" variant="outline" size="lg" className="h-11" disabled={saving} onClick={() => setV(data.school)}>Discard</Button>}
        <Button type="button" size="lg" className="h-11 px-5" disabled={!dirty || !valid || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save branding"}</Button>
      </div>
    </>
  );
}

/** The board: the school's look and portal address, and which campuses have their own look */
export function Branding() {
  const { campuses, sel, select } = useSetup();
  const { data, error, load } = useLoadedBranding();
  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-h1 font-semibold tracking-tight text-fg">Branding and portal</h1>
        <p className="mt-1 max-w-prose text-body text-fg-muted">How the family portal and emails look, and the address families open. A campus can have its own look; anything it leaves blank uses the school&apos;s.</p>
      </header>
      {error ? (
        <div role="alert" className={cn(card, "flex flex-wrap items-center gap-3 p-4")}>
          <p className="flex-1 text-small text-error">Branding didn&apos;t load: {error}</p>
          <button type="button" className={btn} onClick={() => void load()}>Try again</button>
        </div>
      ) : !data ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading branding"><Bone className="h-40" /><Bone className="h-64" /></div>
      ) : (
        <>
          <SchoolBrandForm data={data} />
          <section className="flex flex-col gap-2">
            <h2 className="text-h3 font-semibold text-fg">Campus looks</h2>
            <ul className="flex flex-col gap-2">
              {campuses.map((c) => {
                const own = data.campuses.find((x) => x.campusId === c.id);
                const on = sel.kind === "campusBrand" && sel.id === c.id;
                return (
                  <li key={c.id}>
                    <button type="button" aria-pressed={on} onClick={() => select({ kind: "campusBrand", id: c.id })}
                      className={cn(card, "flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition-colors duration-150 hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus", on && "border-accent")}>
                      <span className="text-body font-semibold text-fg">{c.name || "Unnamed campus"}</span>
                      <Tag tone={own ? "accent" : "neutral"}>{own ? "Own look" : "Uses the school's look"}</Tag>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

/** One campus's own look; blank fields use the school's */
export function CampusBrandPanel({ campusId }: { campusId: string }) {
  const { campuses, school, select, notify } = useSetup();
  const { data, putCampus, dropCampus } = useLoadedBranding();
  const campus = campuses.find((c) => c.id === campusId);
  if (!data) return <div className="flex flex-col gap-3 p-4" aria-busy="true"><Bone className="h-8" /><Bone className="h-64" /></div>;
  if (!campus) return <p className="px-6 py-16 text-center text-small text-fg-muted">This campus no longer exists. Pick another.</p>;
  const own = data.campuses.find((x) => x.campusId === campusId);
  return <CampusBrandForm key={campusId} campusId={campusId} name={campus.name} schoolName={school?.name ?? ""} initial={own}
    inherit={{ ...data.school, logo: data.school.logo || campus.logo || "" }} onSaved={putCampus}
    onReset={async () => {
      try {
        await resetCampusBrand(campusId);
        dropCampus(campusId);
        select({ kind: "branding" });
        notify(`${campus.name} uses the school's look again`);
      } catch (error) {
        notify(`Not reset: ${(error as Error).message}`);
      }
    }} />;
}

function CampusBrandForm({ campusId, name, schoolName, initial, inherit, onSaved, onReset }: {
  campusId: string; name: string; schoolName: string; initial?: CampusBrand; inherit: PortalBrand;
  onSaved: (c: CampusBrand) => void; onReset: () => Promise<void>;
}) {
  const { select, notify } = useSetup();
  const start = initial ?? { ...blankBrand(), campusId };
  const { draft: v, patch: set, dirty } = useDraft<CampusBrand>(start);
  const { saving, error, run } = useSaving();
  const [resetting, setResetting] = useState(false);
  const save = () => run(async () => {
    onSaved(await saveCampusBrand(v));
    notify(`Saved the look for ${name || "the campus"}`);
    select({ kind: "branding" });
  });
  return (
    <SheetForm title={name || "Campus"} description="This campus's own look" onSubmit={() => void save()} saving={saving} error={error}
      canSave={dirty && !Object.keys(brandErrors(v)).length} why={dirty ? "Fix the highlighted fields" : "Change something to save"}
      danger={initial && (
        <Button type="button" variant="destructive" size="lg" className="h-11" disabled={resetting || saving} onClick={async () => { setResetting(true); await onReset(); setResetting(false); }}>
          {resetting ? "Resetting…" : "Use the school's look"}
        </Button>
      )}>
      <p className="pt-4 text-sm text-muted-foreground">Fill in only what&apos;s different at this campus. Families who open the portal for {name || "this campus"} see this look.</p>
      <div className="py-4"><LoginPreview b={merge(v, inherit)} school={schoolName} campus={name} /></div>
      <BrandFields v={v} set={set} inherit={inherit} />
    </SheetForm>
  );
}
