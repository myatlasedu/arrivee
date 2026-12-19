// Family emails, after keyed-backend admission/tasks.py: one branded layout for every email (EMAIL_HTML /
// admission_email), the step emails (step_email), the reminder timings (send_admission_reminders) and the
// {placeholders} the counsellor's own email uses (StaffLeadEmailAPIView).
// ponytail: the backend's templates are still in code; these are what a per-school template table would hold.

/** How every family email looks: the school's own branding */
export type Brand = {
  /** The small label above each heading, e.g. "Green Valley Admissions" */
  portal: string;
  /** Data URL; blank uses the first campus logo, then the school name */
  logo?: string;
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
  portal: "Admissions", accent: "#9b2a26", button: "#1d2b45", fromName: "Admissions Team", replyTo: "", phone: "", website: "", tagline: "",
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

export const whenText = (t: EmailTemplate) => {
  const wait = t.after > 0 ? `${t.after} ${t.after === 1 ? t.unit.slice(0, -1) : t.unit}` : "";
  if (t.trigger === "reminder") return `Reminder after ${wait || "…"} if the step isn't done`;
  if (t.trigger === "staff") return "When admissions sends it";
  const what = t.trigger === "start" ? "the family reaches this step" : "the family finishes this step";
  return wait ? `${wait} after ${what}` : `Instantly when ${what}`;
};

/* ---------- the standard emails, by journey step id (from the backend's step_email and reminders) ---------- */

const mk = (p: Partial<EmailTemplate> & Pick<EmailTemplate, "trigger" | "subject" | "section" | "title" | "body">): Omit<EmailTemplate, "id"> => ({
  on: true, after: 0, unit: "hours", rows: [], button: "", signoff: "Warm regards,", team: "Admissions Team", ...p,
});

const STANDARD: Record<string, Omit<EmailTemplate, "id">[]> = {
  form: [
    mk({ trigger: "start", subject: "Thank you for registering with {school}", section: "Application", title: "Thank you for your enquiry",
      body: "Thank you for your interest in {school}. We have received your enquiry for **{student first name}** at **{campus}**.\n\nOur Admissions Team will be in touch with the next steps. You may also begin your application now.",
      rows: ["Reference | {reference}"], button: "Begin your application" }),
    mk({ trigger: "reminder", after: 24, subject: "Finish {student first name}'s application", section: "Application", title: "Your application is waiting",
      body: "You started an application for **{student first name}** at **{campus}**. It takes about 15 minutes to finish, and your answers so far are saved.\n\nIf you need help, reply to this email or call us.",
      button: "Continue your application" }),
    mk({ trigger: "reminder", after: 5, unit: "days", subject: "A last reminder about {student first name}'s application", section: "Application", title: "Your application isn't finished yet",
      body: "**{student first name}**'s application at **{campus}** is still incomplete. Places for {academic year} fill up, so please finish it soon.",
      rows: ["Reference | {reference}"], button: "Finish your application" }),
  ],
  regfee: [
    mk({ trigger: "done", subject: "Registration fee received", section: "Registration", title: "Payment received", signoff: "Regards,",
      body: "We have received the registration fee for **{student first name}**'s application. Thank you.\n\nThe next step is to select an available school visit time.",
      rows: ["Amount received | {amount}", "Receipt | {receipt}"], button: "Book your visit" }),
    mk({ trigger: "reminder", after: 48, subject: "Registration fee due for {student first name}", section: "Fees & Payment", title: "Your registration fee is due",
      body: "Thank you for submitting **{student first name}**'s application. To move it forward, please pay the registration fee.",
      rows: ["Amount due | {amount}", "Reference | {reference}"], button: "Pay the registration fee" }),
  ],
  slot: [
    mk({ trigger: "done", subject: "Your campus visit is confirmed", section: "School Visit", title: "Your visit is confirmed",
      body: "Your visit to **{campus}** for **{student first name}** has been confirmed. We look forward to meeting your family.\n\nPlease arrive at your booked time and bring a valid photo ID. Your visitor pass is in your journey.\n\nA campus visit is part of the admissions process and is not an offer of admission.",
      rows: ["Date | {visit date}", "Time | {visit time}", "Gate | {gate}"], button: "View visit details" }),
    mk({ trigger: "reminder", after: 48, subject: "Book your visit to {campus}", section: "School Visit", title: "Choose a time to visit",
      body: "Thank you for paying the registration fee for **{student first name}**. Please choose a time to visit **{campus}** and meet our team.",
      button: "Book your visit" }),
  ],
  test: [
    mk({ trigger: "staff", subject: "Aptitude test scheduled", section: "Aptitude Test", title: "Your test appointment", signoff: "Regards,",
      body: "The aptitude test appointment for **{student first name}** is confirmed.\n\nPlease see your journey for the venue or online instructions and anything to bring.",
      rows: ["Date | {test date}", "Time | {test time}", "Format | {test mode}"], button: "View test instructions" }),
  ],
  review: [
    mk({ trigger: "start", subject: "Your application is under review", section: "Admissions Decision", title: "Your application is under review", signoff: "Regards,",
      body: "**{student first name}**'s application has moved to the review stage. Our Admissions Team will contact you once a decision is available.\n\nNo further action is needed at this stage unless the school asks for more information.",
      button: "View application status" }),
    mk({ trigger: "staff", subject: "An update on {student first name}'s application", section: "Admissions Decision", title: "Your application is on the waitlist",
      body: "Thank you for the time you have given to the admissions process. At present, we are unable to confirm a place for **{student first name}** in **{grade}**. The application has been placed on our waitlist for **{academic year}**.\n\nWe will contact you if the application status changes. No action is needed now.",
      button: "View application status" }),
    mk({ trigger: "staff", subject: "Application status update", section: "Admissions Decision", title: "An update on your application",
      body: "Thank you for considering **{campus}** and for taking the time to complete the admissions process.\n\nAfter careful consideration, we are unable to offer **{student first name}** a place for **{academic year}**. We appreciate your interest in the school and wish your family the very best." }),
  ],
  offer: [
    mk({ trigger: "start", subject: "Offer of admission for {student first name}", section: "Admissions Decision", title: "An offer of admission",
      body: "We are pleased to offer **{student first name}** a place in **{grade}** at **{campus}** for **{academic year}**.\n\nYour formal offer letter is ready. Please review the terms and respond by **{respond by}**. The letter explains the next steps, including documents and fees.",
      rows: ["Year group | {grade}", "Respond by | {respond by}"], button: "View offer letter" }),
    mk({ trigger: "reminder", after: 5, unit: "days", subject: "{student first name}'s offer closes soon", section: "Admissions Decision", title: "Your offer closes on {respond by}",
      body: "The offer of a place for **{student first name}** in **{grade}** at **{campus}** closes on **{respond by}**. Please accept it before then to keep the place.\n\nYour counsellor, {counsellor}, can answer any questions.",
      button: "Respond to the offer" }),
  ],
  admfee: [
    mk({ trigger: "start", subject: "Fee invoice for {student first name}", section: "Fees & Payment", title: "Admissions fee invoice", signoff: "Regards,", team: "Accounts Team",
      body: "Thank you for accepting the offer for **{student first name}**. The admissions fee invoice is now ready.\n\nAccepting the offer does not by itself reserve the seat; it is secured once the fee is received. Please pay by **{due date}**.",
      rows: ["Amount due | {amount}", "Due date | {due date}"], button: "View invoice" }),
    mk({ trigger: "done", subject: "Admission fee received", section: "Fees & Payment", title: "Payment received", signoff: "Regards,", team: "Accounts Team",
      body: "We have received the admissions fee payment for **{student first name}**. The receipt is in your journey.\n\nYou can now complete the remaining joining formalities.",
      rows: ["Receipt | {receipt}", "Amount received | {amount}"], button: "View receipt" }),
    mk({ trigger: "reminder", after: 4, unit: "days", subject: "Admission fee due by {due date}", section: "Fees & Payment", title: "Your admission fee is due", team: "Accounts Team",
      body: "This is a reminder that the admission fee for **{student first name}** in **{grade}** is due by **{due date}**. The seat is secured only once the fee is received.",
      rows: ["Amount due | {amount}", "Due date | {due date}"], button: "Pay the admission fee" }),
  ],
};

/** A step's emails: its own once changed, else the standard ones (ids stable so they can be selected) */
export const emailsOf = (s: { id: string; emails?: EmailTemplate[] }): EmailTemplate[] =>
  s.emails ?? (STANDARD[s.id] ?? []).map((t, i) => ({ ...structuredClone(t), id: `${s.id}-std-${i}` }));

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
  const src = brand.logo || logo;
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
