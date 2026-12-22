// Family emails. The templates live on keyed-backend (arrivee_email_template, api/email.api.ts) and the backend sends
// them (arrivee/tasks.py). This file has their shape, the checks the editor shows, and emailHtml(): the preview, the
// same layout as the backend's render_email (arrivee/serializers.py). Change one, change the other.

/** How every family email looks: the school's own branding */
export type Brand = {
  /** The small label above each heading, e.g. "Green Valley Admissions" */
  portal: string;
  /** The top bar and the section label */
  accent: string;
  /** The button */
  button: string;
  fromName: string;
  replyTo: string;
  phone: string;
  website: string;
  /** The last line of the footer */
  tagline: string;
};

export const DEFAULT_BRAND: Brand = {
  portal: "Admissions", accent: "#124B43", button: "#124B43", fromName: "Admissions Team", replyTo: "", phone: "", website: "", tagline: "",
};

export type Trigger = "start" | "done" | "reminder" | "staff";
export const TRIGGERS: Record<Trigger, string> = {
  start: "When the family reaches this step",
  done: "When the family finishes this step",
  reminder: "Reminder, if the family hasn't finished this step",
  staff: "When admissions sends it",
};
export type Unit = "minutes" | "hours" | "days";

export type EmailTemplate = {
  id: string;
  on: boolean;
  trigger: Trigger;
  /** Wait before sending; 0 sends at once. A reminder needs more than 0 */
  after: number;
  unit: Unit;
  subject: string;
  /** The small label above the heading, e.g. School visit */
  section: string;
  title: string;
  /** Blank lines split paragraphs; **text** is bold */
  body: string;
  /** The summary box, one "Label | value" line each */
  rows: string[];
  /** Button text; it opens the family's journey at this step. Blank: no button */
  button: string;
  signoff: string;
  team: string;
};

/** The placeholders an email can use, as the counsellor's email names them, with what each is */
export const PLACEHOLDERS: [string, string][] = [
  ["parent name", "The parent or guardian"], ["student first name", "The child's first name"], ["student name", "The child's full name"],
  ["grade", "Grade applied for"], ["academic year", "Academic year applied for"], ["campus", "Campus applied to"],
  ["reference", "Application number"], ["counsellor", "Their counsellor"], ["school", "Your school's name"],
  ["visit date", "Booked visit date"], ["visit time", "Booked visit time"], ["gate", "Gate for the visit"],
  ["test date", "Aptitude test date"], ["test time", "Aptitude test time"], ["test mode", "Online or on campus"],
  ["amount", "The fee due or paid"], ["due date", "Fee due date"], ["respond by", "Offer closing date"], ["receipt", "Payment receipt number"],
];
const KNOWN = new Set(PLACEHOLDERS.map(([k]) => k));

/** Placeholders used in a template that aren't known, as typed */
export function unknownPlaceholders(t: EmailTemplate) {
  const text = [t.subject, t.title, t.body, t.button, ...t.rows].join("\n");
  return [...new Set([...text.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]!).filter((k) => !KNOWN.has(k.trim().toLowerCase())))];
}

export function emailErrors(t: EmailTemplate) {
  const e: { subject?: string; title?: string; body?: string; after?: string; placeholders?: string } = {};
  if (!t.subject.trim()) e.subject = "Write a subject";
  if (!t.title.trim()) e.title = "Write a heading";
  if (!t.body.trim()) e.body = "Write the message";
  if (t.trigger === "reminder" && !(t.after > 0)) e.after = "A reminder needs a wait, like 24 hours";
  else if (t.after < 0 || !Number.isFinite(t.after)) e.after = "Enter 0 or more";
  const bad = unknownPlaceholders(t);
  if (bad.length) e.placeholders = `Unknown placeholder: ${bad.map((b) => `{${b}}`).join(", ")}. Pick one from the list`;
  return e;
}

/** stepId "lead": the enquiry's emails, sent when a lead comes in */
export const whenText = (t: EmailTemplate, stepId?: string) => {
  const wait = t.after > 0 ? `${t.after} ${t.after === 1 ? t.unit.slice(0, -1) : t.unit}` : "";
  if (stepId === "lead" && t.trigger !== "staff") return wait ? `${wait} after an enquiry comes in` : "Instantly when an enquiry comes in";
  if (t.trigger === "reminder") return `Reminder after ${wait || "…"} if the step isn't done`;
  if (t.trigger === "staff") return "When admissions sends it";
  const what = t.trigger === "start" ? "the family reaches this step" : "the family finishes this step";
  return wait ? `${wait} after ${what}` : `Instantly when ${what}`;
};

/** A step's emails, as loaded from the server (Emails page) */
export const emailsOf = (s: { emails?: EmailTemplate[] }): EmailTemplate[] => s.emails ?? [];

export const blankEmail = (id: string): EmailTemplate => ({
  id, on: true, trigger: "reminder", after: 24, unit: "hours", subject: "", section: "", title: "",
  body: "", rows: [], button: "", signoff: "Warm regards,", team: "Admissions Team",
});

/* ---------- the html ---------- */

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const hex = (v: string, fallback: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : fallback);
const font = "font-family:Arial,'Helvetica Neue',sans-serif;";

/** The email as the family gets it: the backend's layout with this school's branding. Every value is escaped. */
export function emailHtml(t: EmailTemplate, brand: Brand, school: string, values: Record<string, string>, logo?: string) {
  const fill = (s: string) => s.replace(/\{([^{}]+)\}/g, (m, k: string) => values[k.trim().toLowerCase()] ?? m);
  const rich = (s: string) => esc(fill(s)).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
  const accent = hex(brand.accent, DEFAULT_BRAND.accent);
  const button = hex(brand.button, DEFAULT_BRAND.button);
  const paras = t.body.split(/\n\s*\n/).filter((p) => p.trim())
    .map((p) => `<p style="margin:0 0 16px;${font}font-size:15px;line-height:26px;color:#2d3748;">${rich(p.trim())}</p>`).join("");
  const rows = t.rows.map((r) => r.split("|").map((x) => x.trim())).filter(([l]) => l);
  const rowsHtml = rows.length
    ? `<table border="0" cellpadding="0" cellspacing="0" width="100%" role="presentation" bgcolor="#f4f6f8" style="border:1px solid #e3e7ec;background:#f4f6f8;margin:0 0 32px;">${rows.map(([l, v], i) => {
        const line = i ? "border-top:1px solid #e3e7ec;" : "";
        return `<tr><td style="padding:20px 22px;${line}${font}font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#5b6675;">${esc(fill(l!))}</td><td align="right" style="padding:20px 22px;${line}${font}font-size:17px;font-weight:700;color:#1d2b45;word-break:break-word;">${esc(fill(v ?? ""))}</td></tr>`;
      }).join("")}</table>`
    : "";
  const btn = t.button.trim()
    ? `<table border="0" cellpadding="0" cellspacing="0" role="presentation" style="margin:0 0 40px;"><tr><td bgcolor="${button}"><a href="#" style="display:inline-block;padding:18px 56px;${font}font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;white-space:nowrap;">${esc(fill(t.button))}&nbsp;&nbsp;&rarr;</a></td></tr></table>`
    : "";
  const src = logo;
  const logoHtml = src
    ? `<img src="${esc(src)}" height="48" alt="${esc(school)}" style="display:block;height:48px;width:auto;border:0;">`
    : `<span style="${font}font-size:18px;font-weight:700;color:#1d2b45;">${esc(school)}</span>`;
  const contact = [brand.phone && `<a href="tel:${esc(brand.phone.replace(/\s/g, ""))}" style="color:#1d2b45;text-decoration:none;">${esc(brand.phone)}</a>`,
    brand.website && `<a href="${esc(brand.website)}" style="color:#1d2b45;text-decoration:none;">${esc(brand.website.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a>`]
    .filter(Boolean).join('&nbsp;&nbsp;<span style="color:#b6bdc7;">|</span>&nbsp;&nbsp;');
  const signoff = [t.signoff, t.team, values.campus].filter(Boolean).map(esc).join("<br>");
  const year = values["academic year"] ? `<br>${esc(values["academic year"])}` : "";

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(fill(t.subject))}</title>
<style>body{margin:0;padding:0;background:#eef0f4}@media only screen and (max-width:640px){.wrap{width:100% !important}.px{padding-left:24px !important;padding-right:24px !important}.h1{font-size:28px !important}}</style></head>
<body style="margin:0;padding:0;background:#eef0f4;">
<table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#eef0f4"><tr><td align="center" style="padding:32px 8px;">
<table class="wrap" width="640" border="0" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#ffffff" style="width:640px;max-width:100%;background:#ffffff;border:1px solid #e1e4e9;border-collapse:collapse;text-align:left;">
<tr><td bgcolor="${accent}" height="4" style="height:4px;line-height:4px;font-size:0;">&nbsp;</td></tr>
<tr><td class="px" style="padding:28px 40px;border-bottom:1px solid #eef0f3;"><table width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation"><tr>
<td valign="middle">${logoHtml}</td>
<td align="right" valign="middle" style="${font}font-size:11px;line-height:18px;letter-spacing:1.5px;color:#6b7685;">ADMISSIONS${year}</td></tr></table></td></tr>
<tr><td class="px" style="padding:40px 40px 0;">
${t.section.trim() || brand.portal.trim() ? `<p style="margin:0 0 14px;${font}font-size:11px;line-height:14px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${accent};">${[brand.portal, t.section].filter((x) => x.trim()).map(esc).join("&nbsp;&nbsp;/&nbsp;&nbsp;")}</p>` : ""}
<h1 class="h1" style="margin:0;padding:0 0 26px;border-bottom:1px solid #eef0f3;${font}font-size:34px;line-height:1.15;font-weight:700;color:#1d2b45;">${esc(fill(t.title))}</h1>
<p style="margin:26px 0 16px;${font}font-size:15px;line-height:26px;color:#2d3748;">Dear ${esc(values["parent name"] || "Parent")},</p>
${paras}
${signoff ? `<p style="margin:24px 0 24px;${font}font-size:14.5px;line-height:25px;color:#2d3748;">${signoff}</p>` : ""}
${rowsHtml}${btn}
</td></tr>
<tr><td class="px" bgcolor="#f7f8fa" style="padding:28px 40px 30px;border-top:1px solid #eef0f3;">
<p style="margin:0 0 12px;${font}font-size:11px;font-weight:700;letter-spacing:1.5px;color:#5b6675;">NEED ASSISTANCE?</p>
${contact ? `<p style="margin:0 0 18px;${font}font-size:15px;line-height:22px;color:#1d2b45;">${contact}</p>` : `<p style="margin:0 0 18px;${font}font-size:15px;line-height:22px;color:#1d2b45;">Reply to this email</p>`}
<p style="margin:0;${font}font-size:11px;font-weight:700;letter-spacing:1.5px;color:#8a94a3;">${esc((brand.tagline || school).toUpperCase())}</p>
</td></tr></table></td></tr></table></body></html>`;
}
