import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Brand, EmailTemplate } from "@/lib/email";
import type { FeePlan } from "@/services/fee.service";

// ponytail: no API yet, so the whole set-up lives here (saved in localStorage).
// Every change goes through `edit`, which also records undo history. Swap for API calls later.

export type Owner = "family" | "admissions" | "auto";
export type FieldType =
  | "text" | "textarea" | "email" | "tel" | "number" | "date"
  | "select" | "seg" | "chips" | "tags" | "toggle" | "file" | "note" | "slot" | "payment";
export type When = { field: string; op: "on" | "off" | "is" | "not" | "has"; value: string };
/** Where a linked field's choices come from, in Your school. See LINKS. */
export type Source = "campus" | "academic_year" | "grade" | "visit_slot" | "registration_fee" | "admission_fee";
export type Field = {
  id: string;
  /** Linked: the choices come from Your school, and it can't be deleted, made optional, retyped or re-keyed */
  source?: Source;
  /** Answer key used in exports. Follows the question until someone edits it. */
  key: string;
  keyLocked: boolean;
  label: string;
  type: FieldType;
  required: boolean;
  help: string;
  placeholder: string;
  /** Choices, visit times, or fee lines written as "what it covers | amount" */
  options: string[];
  width: "half" | "full";
  when: When | null;
  accept: string;
  maxMb: number;
  min: string;
  max: string;
};
export type Repeat = { one: string; add: string; min: number };
export type Section = { id: string; title: string; repeat: Repeat | null; fields: Field[] };
export type Stage = { id: string; label: string };
export type Step = {
  id: string;
  stage: string;
  title: string;
  desc: string;
  /** Headline on the family's journey page */
  action: string;
  /** The family's main button */
  cta: string;
  owner: Owner;
  /** "How this step works", one point each */
  details: string[];
  /** "What to have ready", one item each */
  ready: string[];
  sections: Section[];
  enabled: boolean;
  skippable: boolean;
  /** Steps that must be on for this one to be on */
  requires: string[];
  /** Counsellor ids; empty = any counsellor at the family's campus */
  handledBy: string[];
  lock?: boolean;
  atlas?: boolean;
  /** Emails this step sends the family. Missing (older set-ups): the step's standard emails, see emailsOf() */
  emails?: EmailTemplate[];
};
export type Gate = { id: string; name: string };
/**
 * A campus as the builder holds it. From the API (keyed-backend arrivee): schools.Campus, its arrivee_gate,
 * arrivee_academic_year and arrivee_grade rows, and its payment set-up. Kept only in this browser for now: image.
 */
export type Campus = {
  id: string;
  name: string;
  gates: Gate[];
  address: string;
  /** The map pin (main gate), as typed: decimal degrees */
  lat?: string;
  lng?: string;
  // ponytail: images kept as data URLs in localStorage (1 MB cap each); upload to storage and keep the key once the API exists
  /** A link to show the logo, and its storage key (Campus.logo), from the upload API */
  logo?: string;
  logoKey?: string;
  image?: string;
  /** 3D or virtual tour link */
  vr?: string;
  /** How families pay this campus's fees, from the payment API */
  pay?: Payment;
  /** schools.AcademicYear rows for this campus (deleted with it, like the backend's CASCADE). Optional: older saved set-ups load without it */
  years?: AcademicYear[];
  /** Times families can book to visit, from today on (arrivee_visit_slot) */
  slots?: VisitSlot[];
  /** The grades this campus admits, in order (admission CAMPUS_GRADES; order is schools.Grade.order). Optional: older saved set-ups load without it */
  grades?: Grade[];
};

/** A time families can book to visit a campus (arrivee_visit_slot) */
export type VisitSlot = {
  id: string;
  gateId: string;
  /** yyyy-mm-dd and HH:MM */
  date: string;
  start: string;
  minutes: number;
  /** Families, not people */
  capacity: number;
  /** "" = every stage */
  stage: CambridgeStage | "";
  /** Counsellors who meet the families; none = any counsellor at the campus */
  hostIds: string[];
  /** Families holding a place; set by the server */
  booked: number;
};

/** Cambridge stages, as admission.CambridgeStage labels them */
export const STAGES = ["Early Years", "Primary", "Lower Secondary", "Upper Secondary (IGCSE)", "Advanced (AS & A Level)"] as const;
export type CambridgeStage = (typeof STAGES)[number];

/** A grade a campus admits, after schools.Grade (name, order, is_active) and admission GRADE_LABEL / GRADE_STAGE */
export type Grade = {
  id: string;
  /** schools.Grade.name, e.g. Year 3 */
  name: string;
  /** How families read it on the form, e.g. NIDO (12 to 18 months). Blank: the name */
  label: string;
  stage: CambridgeStage;
  active: boolean;
};

/** admission GRADE_LABEL and GRADE_STAGE, in order */
export const DEFAULT_GRADES: Omit<Grade, "id" | "active">[] = [
  ...([["Early NIDO", "8 to 12 months"], ["NIDO", "12 to 18 months"], ["Red", "2+ years"], ["Blue", "3+ years"], ["Yellow", "4+ years"], ["EYFS", "5+ years"]] as const)
    .map(([name, age]) => ({ name, label: `${name} (${age})`, stage: "Early Years" as const })),
  ...Array.from({ length: 12 }, (_, i) => ({
    name: `Year ${i + 1}`, label: "",
    stage: (i < 6 ? "Primary" : i < 9 ? "Lower Secondary" : i < 11 ? "Upper Secondary (IGCSE)" : "Advanced (AS & A Level)") as CambridgeStage,
  })),
];

/** What's wrong with a grade at a campus, by field */
export function gradeErrors(c: Campus | undefined, g: Pick<Grade, "name">, skipId?: string) {
  const e: { campus?: string; name?: string } = {};
  if (!c) e.campus = "Choose a campus";
  if (!g.name.trim()) e.name = "Enter a grade, like Year 3";
  else if ((c?.grades ?? []).some((x) => x.id !== skipId && x.name.trim().toLowerCase() === g.name.trim().toLowerCase())) e.name = "This campus already has that grade";
  return e;
}

/** Mirrors keyed-backend schools.AcademicYear */
export type AcademicYear = {
  id: string;
  /** name, e.g. 2026–27 */
  name: string;
  /** from_date and to_date, as yyyy-mm-dd */
  from: string;
  to: string;
  /** is_active (BaseModel) */
  active: boolean;
  /** is_admission_closed: families can't apply for this year */
  admissionClosed: boolean;
  /** is_admission_fee_accepted: families can pay the application fee for this year */
  feeAccepted: boolean;
};

/** A name from the dates: 2026-06-01 to 2027-03-31 gives 2026–27 */
export const yearName = (from: string, to: string) => {
  const a = from.slice(0, 4), b = to.slice(0, 4);
  return a && b ? (a === b ? a : `${a}–${b.slice(2)}`) : "";
};

/** What's wrong with a year at a campus, by field. Same rules as the backend serializers, but overlap is checked per campus. */
export function yearErrors(c: Campus | undefined, y: Pick<AcademicYear, "name" | "from" | "to">, skipId?: string) {
  const others = (c?.years ?? []).filter((x) => x.id !== skipId);
  const e: { campus?: string; name?: string; from?: string; to?: string } = {};
  if (!c) e.campus = "Choose a campus";
  if (!y.name.trim()) e.name = "Enter a name, like 2026–27";
  else if (others.some((x) => x.name.trim().toLowerCase() === y.name.trim().toLowerCase())) e.name = "This campus already has a year with that name";
  if (!y.from) e.from = "Choose the first day";
  if (!y.to) e.to = "Choose the last day";
  else if (y.from && y.to <= y.from) e.to = "The last day must be after the first day";
  if (!e.from && !e.to) {
    const clash = others.find((x) => x.from <= y.to && x.to >= y.from);
    if (clash) e.to = `These dates overlap ${clash.name} at this campus`;
  }
  return e;
}

/**
 * How families pay a campus, from the API (/api/arrivee/campuses/<id>/payment/): schools.Campus (payment_gateway,
 * invoice_*, fee_policy_pdf) and its schools.PaymentGatewayConfig (merchant_id, aggregator_id, secret_key).
 */
export type Payment = {
  /** Online through ICICI Bank's payment page (Campus.payment_gateway = "icici") */
  online: boolean;
  merchantId: string;
  aggregatorId: string;
  /** The secret key is never sent to the browser; this says whether one is saved */
  secretSet: boolean;
  /** Bank transfer, with a receipt admissions approves (Campus.invoice_bank_*). Optional: all or nothing */
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
  branch: string;
  /** Campus.invoice_payment_note: shown to families with the payment details */
  note: string;
  /** Campus.fee_policy_pdf: the storage key, and a short-lived link to open it */
  policyPdfKey: string;
  policyPdfUrl: string;
  /** The receipt families download (Campus.invoice_*) */
  receiptTitle: string;
  receiptPrefix: string;
  receiptPhone: string;
  receiptEmail: string;
  receiptWebsite: string;
  receiptPolicy: string;
  receiptFooter: string;
  receiptSignature: string;
};

/** A campus's payment set-up, with the backend's defaults until it has loaded */
export const paymentOf = (c: Campus): Payment => ({
  online: false, merchantId: "", aggregatorId: "", secretSet: false,
  accountName: "", accountNumber: "", ifsc: "", bankName: "", branch: "",
  note: "", policyPdfKey: "", policyPdfUrl: "",
  receiptTitle: "FEE RECEIPT", receiptPrefix: "", receiptPhone: "", receiptEmail: "", receiptWebsite: "", receiptPolicy: "",
  receiptFooter: "Computer Generated Receipt, Need No Signature", receiptSignature: "Signature",
  ...c.pay,
});

export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

/** The bank fields, filled or empty: all of them or none (as the API requires) */
export const bankFilled = (p: Payment) => [p.accountName, p.accountNumber, p.ifsc, p.bankName].map((v) => !!v.trim());

/** What stops families paying this campus; empty = ready */
export function paymentGaps(c: Campus) {
  const p = paymentOf(c);
  const bank = bankFilled(p);
  const gaps: string[] = [];
  if (!p.online && !bank.every(Boolean)) return ["no way to pay is set up"];
  if (p.online && !(p.merchantId.trim() && p.aggregatorId.trim() && p.secretSet)) gaps.push("online payment needs its ICICI details");
  if (bank.some(Boolean) && !bank.every(Boolean)) gaps.push("the bank details are incomplete");
  return gaps;
}

/** What a campus still lacks of the details families see */
export const campusGaps = (c: Campus) =>
  [
    !c.address?.trim() && "address",
    !(c.lat?.trim() && c.lng?.trim()) && "map pin",
    !c.logo && "logo",
    !c.image && "photo",
    !c.vr?.trim() && "virtual tour",
  ].filter((x): x is string => !!x);
export type Role = "counsellor" | "guard" | "reception" | "finance";
/** keyed-backend staff.StaffType, the admissions designations */
export const COUNSELLOR_TYPES = ["Admission Counsellor", "Admission Manager", "Head of Admissions"] as const;
export type CounsellorType = (typeof COUNSELLOR_TYPES)[number];

/**
 * One person on the team. Mirrors keyed-backend common.User (email, role = Staff, campus),
 * staff.Staff (honorific, names, phone_number, employee_id, staff_type) and staff.StaffProfile
 * (profile_photo, gender, joining_date). Profile fields are optional: saved set-ups from before them still load.
 */
export type Member = {
  id: string;
  /** Full name, kept in step with first/middle/last */
  name: string;
  mobile: string;
  role: Role;
  campusId: string;
  gateId?: string;
  state: "Invited" | "Active";
  honorific?: string;
  first?: string;
  middle?: string;
  last?: string;
  email?: string;
  /** A link to show the photo, and its storage key (StaffProfile.profile_photo), from the upload API */
  photo?: string;
  photoKey?: string;
  staffType?: CounsellorType;
  employeeId?: string;
  gender?: string;
  /** StaffProfile.joining_date, yyyy-mm-dd */
  joined?: string;
  /** StaffProfile.languages: counsellors and reception */
  languages?: string[];
};

/** First and last name, split from the full name for people saved before the name parts existed */
export function nameParts(m: Member) {
  if (m.first !== undefined) return { first: m.first, middle: m.middle ?? "", last: m.last ?? "" };
  const [first = "", ...rest] = m.name.trim().split(/\s+/);
  return { first, middle: "", last: rest.join(" ") };
}
export const fullName = (p: { first?: string; middle?: string; last?: string }) =>
  [p.first, p.middle, p.last].map((x) => x?.trim()).filter(Boolean).join(" ");

export const uid = () => crypto.randomUUID().slice(0, 8);
export const slug = (s: string) =>
  String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "field";

/** Field types that take the whole row by default */
export const FULL: FieldType[] = ["textarea", "note", "file", "chips", "tags", "slot", "payment"];

type FieldOpts = Partial<Omit<Field, "when">> & { r?: boolean; when?: When | null };
export const field = (key: string, label: string, type: FieldType, o: FieldOpts = {}): Field => {
  const { r, ...rest } = o;
  return {
    id: uid(), key: key || slug(label), keyLocked: !!key, label, type, required: !!r, help: "", placeholder: "",
    options: [], width: FULL.includes(type) ? "full" : "half", when: null, accept: "PDF, JPG or PNG", maxMb: 10, min: "", max: "",
    ...rest,
  };
};
export const sec = (title: string, fields: Field[], repeat: Repeat | null = null): Section => ({ id: uid(), title, repeat, fields });
type StepIn = Pick<Step, "id" | "stage" | "title" | "desc" | "action" | "cta" | "owner" | "details" | "ready" | "sections"> & Partial<Step>;
export const step = (s: StepIn): Step => ({ enabled: true, skippable: false, requires: [], handledBy: [], ...s });

export const on = (f: string): When => ({ field: f, op: "on", value: "" });
// Grades, nationalities and languages as in atlas-admission
const GRADES = DEFAULT_GRADES.map((g) => g.label || g.name);
const NATIONALITIES = ["Indian", "Overseas Citizen of India", "American", "Australian", "Bangladeshi", "British", "Canadian", "Chinese", "French", "German", "Japanese", "Nepalese", "Singaporean", "Sri Lankan", "Emirati", "Other"];
const LANGUAGES = ["English", "Hindi", "Punjabi", "Bengali", "Tamil", "Telugu", "Marathi", "Gujarati", "Malayalam", "Kannada", "Urdu", "Other"];

export const defaultStages = (): Stage[] => [
  { id: "visit", label: "Visit" },
  { id: "offer", label: "Offer" },
];

/** A complete admissions journey, worded for this school, to start from */
export function defaultSteps(school: string, campuses: string[]): Step[] {
  const fee = (label: string, lines: string[]) => [
    field("fee", label, "payment", { options: lines }),
    field("txn_ref", "Transaction reference", "text", { r: true, placeholder: "e.g. 4123 8899 0021" }),
    field("paid_on", "Paid on", "date", { r: true }),
    field("receipt", "Payment receipt", "file", { r: true }),
  ];
  return linkFields([
    step({ id: "form", stage: "visit", title: "Application form", lock: true, owner: "family",
      desc: "Add your child's details. Applying for more than one child? Add each of them",
      action: "Finish your application form", cta: "Submit application",
      details: ["Your child's details, your family's details, home address and emergency contacts.", "Documents as photographs or PDF files, up to 10 MB each.", "Saved as you go, so you can stop and come back any time."],
      ready: ["A recent photograph of your child", "Birth certificate", "Date of birth proof: passport or Aadhaar", "Photographs of the parents", "Address proof", "Your child's last report card, if they are at school now", "Details of each parent and of two emergency contacts"],
      // Same sections, keys and required answers as atlas-admission lib/application-form.ts
      sections: [
        sec("Child", [
          field("campus", "Campus", "select", { r: true, options: campuses }),
          field("first_name", "First name, as on the birth certificate", "text", { r: true }),
          field("last_name", "Last name, as on the birth certificate", "text"),
          field("preferred_name", "Preferred name", "text"),
          field("date_of_birth", "Date of birth", "date", { r: true }),
          field("gender", "Gender", "seg", { r: true, options: ["Girl", "Boy", "Prefer not to say"] }),
          field("nationality", "Nationality", "select", { r: true, options: NATIONALITIES }),
          field("mother_tongue", "Mother tongue", "select", { r: true, options: LANGUAGES }),
          field("home_languages", "Languages spoken at home", "tags", { r: true, help: "Add each language one at a time" }),
          field("grade", "Applying for", "select", { r: true, options: GRADES, help: "Choose the campus first" }),
          field("academic_year", "Academic year", "select", { r: true, options: ["2026–27", "2027–28"], help: "Choose the campus first" }),
          field("child_photo", "Recent photograph of the child", "file", { r: true, help: "Used on the visit pass and the Atlas ID" }),
        ]),
        sec("Parents and guardians", [
          field("relationship", "Relationship to the child", "select", { r: true, options: ["Mother", "Father", "Guardian"] }),
          field("name", "Full name", "text", { r: true }),
          field("photo", "Photo", "file", { accept: "JPG or PNG", help: "Optional. A clear, recent photo of their face." }),
          field("mobile", "Mobile", "tel", { r: true }),
          field("email", "Email", "email", { r: true }),
          field("occupation", "Occupation", "text"),
          field("organisation", "Organisation", "text"),
          field("qualification", "Highest qualification", "select", { options: ["Graduate", "Postgraduate", "Doctorate", "Other"] }),
          field("is_alumnus", `Studied at ${school}`, "toggle"),
          field("is_primary", "Primary contact for admissions", "toggle", { help: "Messages and calls go to this person first" }),
        ], { one: "Parent or guardian", add: "Add another parent or guardian", min: 1 }),
        sec("Home address", [
          field("address_line1", "Address line 1", "text", { r: true }),
          field("address_line2", "Address line 2", "text"),
          field("locality", "Locality", "text", { r: true }),
          field("city", "City", "text", { r: true }),
          field("pin_code", "PIN code", "text", { r: true }),
          field("state", "State", "select", { r: true, options: ["Delhi", "Haryana", "Uttar Pradesh", "Maharashtra", "Goa", "Other"] }),
          field("wants_transport", "Interested in school transport", "toggle"),
        ]),
        sec("Previous schooling", [
          field("is_attending_school", "Currently attending a school or pre-school", "toggle"),
          field("current_school", "School name", "text", { r: true, when: on("is_attending_school") }),
          field("school_curriculum", "Curriculum", "select", { r: true, options: ["Cambridge", "International Baccalaureate (IB)", "CBSE", "ICSE", "Montessori", "Other"], when: on("is_attending_school") }),
          field("school_class", "Current year or class", "text", { r: true, when: on("is_attending_school") }),
          field("school_city", "City", "text", { when: on("is_attending_school") }),
          field("attending_since", "Attending since", "select", { options: ["2026", "2025", "2024", "2023", "Earlier"], when: on("is_attending_school") }),
          field("change_reason", "Reason for the change", "select", { options: ["Relocation", "Curriculum", "Distance", "Fresh start", "Other"], when: on("is_attending_school") }),
          field("report_card", "Most recent report card", "file", { when: on("is_attending_school") }),
        ]),
        sec("Siblings", [
          field("sibling_at_school", `A sibling studies at ${school}`, "toggle"),
          field("sibling_name", "Sibling's name", "text", { r: true, when: on("sibling_at_school") }),
          field("sibling_grade", "Grade", "select", { r: true, options: GRADES, when: on("sibling_at_school") }),
          field("sibling_campus", "Campus", "select", { options: campuses, when: on("sibling_at_school") }),
        ]),
        sec("Health and support", [
          field("blood_group", "Blood group", "select", { options: ["A+", "A−", "B+", "B−", "O+", "O−", "AB+", "AB−", "Not known"] }),
          field("allergies", "Allergies", "chips", { options: ["None", "Peanuts", "Tree nuts", "Dairy", "Eggs", "Gluten", "Dust", "Pollen", "Other"] }),
          field("medical_conditions", "Medical conditions we should know about", "textarea", { help: "Shared with the school nurse only" }),
          field("takes_medication", "Takes regular medication", "toggle"),
          field("medication_details", "Medication and timing", "textarea", { when: on("takes_medication") }),
          field("needs_learning_support", "Learning support needs", "toggle"),
          field("learning_support_details", "Tell us more", "textarea", { when: on("needs_learning_support") }),
          field("hearing_sight_needs", "Hearing or sight needs", "seg", { options: ["None", "Hearing aid", "Glasses", "Both"], help: "We use this to suggest the right kind of campus visit" }),
          field("paediatrician", "Paediatrician's name and number", "text"),
        ]),
        sec("Emergency contacts", [
          field("name", "Name", "text", { r: true }),
          field("relationship", "Relationship", "text", { r: true }),
          field("mobile", "Mobile", "tel", { r: true }),
        ], { one: "Contact", add: "Add another contact", min: 2 }),
        sec("About your child", [
          field("interests", "Interests", "chips", { options: ["Reading", "Football", "Music", "Art", "Dance", "Swimming", "Chess", "Coding", "Theatre", "Nature"] }),
          field("heard_from", `How did you hear about ${school}?`, "select", { r: true, options: ["Website", "Referral", "Event", "Social media", "Walk-in", "Partner platform", "Other"] }),
          field("school_priorities", "What matters most to you in a school?", "textarea"),
          field("notes_for_counsellor", "Anything else you would like us to know", "textarea", { help: "Optional, and read by your counsellor only" }),
        ]),
        sec("Questions for parents", [
          field("reason_to_join", `Why would you like your child to join ${school}?`, "textarea", { r: true }),
          field("family_note", "If offered admission, what would you like the school to know about you?", "textarea", { r: true }),
          field("parent_works_in_school", "Either parent owns or works in a school", "toggle"),
          field("parent_school_details", "Name, role and address of the school", "textarea", { r: true, when: on("parent_works_in_school") }),
          field("father_work", "Father: the nature of your work and key responsibilities at your organisation", "textarea", { r: true }),
          field("mother_work", "Mother: the nature of your work and key responsibilities at your organisation", "textarea", { r: true }),
          field("consent_programs", "We will support and consent to the school's programmes, internal and external", "toggle", { r: true, help: "Such as camps, MUNs, college bridge programme visits and others the school feels will enrich your child's education" }),
          field("confirm_workshops", "We will attend the parent and school workshops", "toggle", { help: "The school expects at least 80% attendance" }),
          field("standardized_test", "Has your child completed a standardised test? (for example SAT, Subject Aptitude Test)", "seg", { r: true, options: ["Yes", "No"] }),
          field("disciplinary_action", "Has any disciplinary action been taken on your child at a previous school?", "seg", { r: true, options: ["Yes", "No"] }),
        ]),
        sec("Documents", [
          field("birth_certificate", "Birth certificate", "file", { r: true }),
          field("dob_proof", "Date of birth proof", "file", { r: true, help: "Passport or Aadhaar page with the date of birth" }),
          field("parent_photos", "Parent photographs", "file", { r: true, help: "Used by the gate for verification on visit day" }),
          field("address_proof", "Address proof", "file", { r: true }),
          field("prev_report_card", "Previous report card", "file"),
          field("transfer_certificate", "Transfer certificate", "file", { help: "Needed only before joining, not now" }),
        ]),
        sec("Declarations", [
          field("declared_true", "The information given is true and complete", "toggle", { r: true }),
          field("consent_data", `${school} may hold and process this information for admissions`, "toggle", { r: true, help: "Kept per the school policy; you can ask what we hold at any time" }),
          field("consent_photo", "Photographs may be used inside the school for identification", "toggle", { r: true }),
          field("signature_name", "Type your full name as a signature", "text", { r: true }),
        ]),
      ] }),
    step({ id: "regfee", stage: "visit", title: "Application fee", owner: "family", requires: ["form"],
      desc: "Pay the application fee set by your admission counsellor", action: "Pay the application fee", cta: "Send receipt",
      details: ["Pay by UPI or bank transfer and upload the receipt.", "This step completes once admissions approves the receipt."],
      ready: ["UPI, a debit or credit card, or net banking"],
      sections: [sec("Payment", fee("Application fee", ["Registration fee (non-refundable) | 1500"]))] }),
    step({ id: "slot", stage: "visit", title: "Slot booking", owner: "family", requires: ["form"],
      desc: "Pick a visit slot with an admission counsellor and get your gate pass", action: "Book your campus visit", cta: "Book visit",
      details: ["Pick a visit slot on your campus.", "Your gate pass is issued as soon as you book."], ready: ["A few dates that suit your family"],
      sections: [sec("Campus visit", [
        field("visit_slot", "Pick a day and time", "slot", { r: true, options: ["09:30", "10:30", "11:30", "14:00", "15:00"], help: "Visits take about 45 minutes" }),
        field("visitors", "Who is coming?", "chips", { options: ["Mother", "Father", "Guardian", "Child"] }),
        field("visit_note", "Anything the counsellor should know before the visit", "textarea"),
      ])] }),
    step({ id: "visit", stage: "visit", title: "Visit day", owner: "family", requires: ["slot"],
      desc: "Show your gate pass at the gate on the day", action: "Get ready for visit day", cta: "Download gate pass",
      details: ["Show your gate pass at the gate.", "The admissions team checks you in and meets you on campus."], ready: ["Your gate pass, on your phone or printed"],
      sections: [sec("On the day", [
        field("pass_note", "Show this pass at the gate", "note", { help: "Arrive 10 minutes early and bring a photo ID for each visiting adult." }),
        field("attended", "Gate check-in", "toggle", { help: "Marked by the gate guard when you arrive" }),
      ])] }),
    step({ id: "test", stage: "visit", title: "Aptitude test", owner: "admissions", enabled: false, skippable: true, requires: ["form"],
      desc: "Your counsellor sets a time for your child's test, at the school or on a video call", action: "Your child's aptitude test", cta: "Save test details",
      details: ["Your admission counsellor picks the date and time.", "The counsellor gives the test, then the application moves to review."],
      ready: ["For an online test, a laptop or tablet with a camera"],
      sections: [sec("Test schedule", [
        field("test_mode", "Where the test happens", "seg", { r: true, options: ["At the school", "On a video call"] }),
        field("test_date", "Date", "date", { r: true }),
        field("test_link", "Video call link", "text", { when: { field: "test_mode", op: "is", value: "On a video call" } }),
        field("test_covers", "What it covers", "chips", { options: ["English", "Mathematics", "Reasoning"] }),
      ])] }),
    step({ id: "review", stage: "offer", title: "Under review", owner: "admissions", lock: true, requires: ["form"],
      desc: "The admissions team reviews the visit and the test, and shares the outcome", action: "Your application is under review", cta: "Save decision",
      details: ["Nothing is needed from the family at this step."], ready: ["Nothing. We will let you know here."],
      sections: [sec("Panel decision", [
        field("decision", "Decision", "seg", { r: true, options: ["Offer", "Waitlist", "Not offered"], width: "full" }),
        field("panel_notes", "Panel notes", "textarea", { help: "Seen by the admissions team only" }),
        field("decline_note", "Message to the family", "textarea", { when: { field: "decision", op: "is", value: "Not offered" } }),
      ])] }),
    step({ id: "offer", stage: "offer", title: "Parent accepted offer", owner: "family", requires: ["review"],
      desc: "Accept within 7 days, with one 7-day extension if you need it", action: "You have an offer", cta: "Accept offer",
      details: ["Read your offer and its fees.", "Accept within 7 days, or ask once for 7 more days."], ready: ["Time to read the offer and its fees"],
      sections: [sec("Your offer", [
        field("offer_letter", "We are delighted to offer your child a place", "note", { help: "Please accept within 7 days. Your counsellor can answer any questions." }),
        field("read_offer", "I have read the offer and its fees", "toggle", { r: true, width: "full" }),
        field("agree_terms", "I agree to the terms and conditions", "toggle", { r: true, width: "full" }),
      ])] }),
    step({ id: "admfee", stage: "offer", title: "Admission fee", owner: "family", requires: ["offer"],
      desc: "Pay the admission fee and download your invoice", action: "Pay the admission fee", cta: "Send receipt",
      details: ["Pay by UPI or bank transfer and upload the receipt.", "Your place is confirmed once the payment clears."], ready: ["UPI, a debit or credit card, or net banking"],
      sections: [sec("Payment", fee("Admission fee", ["Admission fee (one time) | 25000", "Refundable caution deposit | 10000"]))] }),
  ]);
}

/**
 * The fields whose choices come from Your school: which step holds each, under which answer key (what keyed-backend
 * reads), how it starts out, and where in Your school its choices are set.
 */
export const LINKS: Record<Source, { step: string; key: string; label: string; type: FieldType; from: string; to: Selection; help?: string }> = {
  campus: { step: "form", key: "campus", label: "Campus", type: "select", from: "Campuses and gates", to: { kind: "campuses" } },
  academic_year: { step: "form", key: "academic_year", label: "Academic year", type: "select", from: "Academic years", to: { kind: "years" }, help: "Choose the campus first" },
  grade: { step: "form", key: "grade", label: "Applying for", type: "select", from: "Grades", to: { kind: "grades" }, help: "Choose the campus first" },
  visit_slot: { step: "slot", key: "visit_slot", label: "Pick a day and time", type: "slot", from: "Visit slots", to: { kind: "slots" } },
  registration_fee: { step: "regfee", key: "fee", label: "Application fee", type: "payment", from: "Fees (registration fee plans)", to: { kind: "fees" } },
  admission_fee: { step: "admfee", key: "fee", label: "Admission fee", type: "payment", from: "Fees (admission fee plans)", to: { kind: "fees" } },
};
export const SOURCES = Object.keys(LINKS) as Source[];

/** Marks each step's linked fields (found by answer key), for journeys saved or exported before fields could be linked */
export function linkFields(steps: Step[]): Step[] {
  const out = structuredClone(steps);
  SOURCES.forEach((source) => {
    const spec = LINKS[source];
    const st = out.find((x) => x.id === spec.step);
    const f = st?.sections.flatMap((x) => x.fields).find((x) => x.source === source || (!x.source && x.key === spec.key));
    if (!f) return;
    Object.assign(f, { source, type: spec.type, required: true, key: spec.key, keyLocked: true, when: null });
  });
  return out;
}

/** A linked field as it starts out, for putting one back */
export const linkedField = (source: Source): Field => {
  const spec = LINKS[source];
  return { ...field(spec.key, spec.label, spec.type, { r: true, help: spec.help ?? "" }), source };
};

/** The first linked field in a section, which stops the section being deleted */
export const linkedIn = (sec: Section) => sec.fields.find((f) => f.source);

/** Upcoming slots a family could still book */
export const openSlots = (c: Campus) => (c.slots ?? []).filter((x) => x.date >= new Date().toLocaleDateString("en-CA") && x.booked < x.capacity);
/** Years families can apply for */
export const openYears = (c: Campus) => (c.years ?? []).filter((y) => y.active && !y.admissionClosed);
export const openGrades = (c: Campus) => (c.grades ?? []).filter((g) => g.active);

/** The plan a family pays for a fee: their grade's own plan, or else the plan for every grade */
export function planFor(plans: FeePlan[], kind: FeePlan["kind"], campusId: string, yearId: string, gradeId: string) {
  const here = plans.filter((p) => p.kind === kind && p.campusId === campusId && p.yearId === yearId);
  return here.find((p) => p.gradeIds.includes(gradeId)) ?? here.find((p) => !p.gradeIds.length);
}

/** Something Your school still lacks for a step's linked fields, and where to fix it */
export type Gap = { text: string; to?: Selection; restore?: Source };

/** What stops families getting through a step because of its linked fields. `plans` undefined: fees not loaded yet, not checked. */
export function linkGaps(st: Step, campuses: Campus[], plans?: FeePlan[]): Gap[] {
  if (!st.enabled) return [];
  const gaps: Gap[] = [];
  const fields = st.sections.flatMap((x) => x.fields);
  const mine = SOURCES.filter((source) => LINKS[source].step === st.id);
  mine.forEach((source) => {
    if (!fields.some((f) => f.source === source)) gaps.push({ text: `The ${LINKS[source].label} field is missing. Families can't finish this step without it.`, restore: source });
  });
  const at = (source: Source) => fields.findIndex((f) => f.source === source);
  if (mine.includes("campus") && at("campus") >= 0) {
    const late = (["academic_year", "grade"] as const).filter((x) => at(x) >= 0 && at(x) < at("campus"));
    if (late.length) gaps.push({ text: `Move Campus above ${list(late.map((x) => LINKS[x].label))}. Their choices depend on the campus the family picks.` });
    campuses.forEach((c) => {
      const name = c.name || "Unnamed campus";
      if (!openYears(c).length) gaps.push({ text: `${name} has no academic year open for admission.`, to: { kind: "years" } });
      if (!openGrades(c).length) gaps.push({ text: `${name} has no grades.`, to: { kind: "grades" } });
    });
  }
  if (mine.includes("visit_slot")) {
    campuses.forEach((c) => { if (!openSlots(c).length) gaps.push({ text: `${c.name || "Unnamed campus"} has no upcoming visit slots with places left.`, to: { kind: "slots" } }); });
  }
  const kind = mine.includes("registration_fee") ? "registration" : mine.includes("admission_fee") ? "admission" : undefined;
  if (kind && plans) {
    campuses.forEach((c) => openYears(c).forEach((y) => {
      const unpaid = openGrades(c).filter((g) => !planFor(plans, kind, c.id, y.id, g.id));
      if (unpaid.length) gaps.push({ text: `${c.name || "Unnamed campus"}, ${y.name}: no ${kind} fee plan for ${list(unpaid.map((g) => g.name))}.`, to: { kind: "fees" } });
    }));
  }
  return gaps;
}

export type Data = {
  /** The emails sent when an enquiry is captured, before any child is added (Emails page) */
  leadEmails?: EmailTemplate[];
  /** The template the journey started from (lib/journey-templates.ts). Missing: the standard journey */
  template?: string;
  /** How every family email looks. Missing (older set-ups): DEFAULT_BRAND */
  brand?: Brand;
  school: { name: string; city: string } | null;
  me: { name: string; role: string } | null;
  name: string;
  campuses: Campus[];
  team: Member[];
  stages: Stage[];
  steps: Step[];
};
const DATA_KEYS = ["template", "brand", "leadEmails", "school", "me", "name", "campuses", "team", "stages", "steps"] as const;
const pick = (s: Data): Data => Object.fromEntries(DATA_KEYS.map((k) => [k, s[k]])) as Data;

export type Selection =
  | { kind: "step"; id: string }
  | { kind: "section"; stepId: string; id: string }
  | { kind: "field"; stepId: string; id: string }
  | { kind: "campuses" }
  | { kind: "campus"; id: string }
  | { kind: "people"; role: Role }
  | { kind: "payments" }
  | { kind: "payment"; id: string }
  | { kind: "years" }
  | { kind: "year"; campusId: string; id: string }
  | { kind: "grades" }
  | { kind: "grade"; campusId: string; id: string }
  | { kind: "slots" }
  | { kind: "slot"; campusId: string; id: string }
  | { kind: "fees" }
  | { kind: "branding" }
  | { kind: "campusBrand"; id: string }
  /** id "new" adds one */
  | { kind: "feePlan"; id: string }
  | { kind: "emails" }
  | { kind: "email"; stepId: string; id: string }
  | { kind: "brand" };

export type Toast = { id: number; message: string; undo: boolean };

type Store = Data & {
  sel: Selection;
  mode: "build" | "preview";
  past: Data[];
  future: Data[];
  lastKey?: string;
  lastAt: number;
  toast: Toast | null;
  /** Mutate a copy of the data. Edits with the same `key` within a moment share one undo step (typing). */
  edit: (recipe: (d: Data) => void, key?: string) => void;
  /** Change data the server owns (campuses, team) without an undo step: the server is the record, not the history */
  sync: (recipe: (d: Data) => void) => void;
  /** The school, campuses and team from the server. A journey built here for the same school is kept. */
  load: (school: { name: string }, campuses: Campus[], team: Member[]) => void;
  undo: () => void;
  redo: () => void;
  select: (sel: Selection) => void;
  setMode: (mode: "build" | "preview") => void;
  /** A short message at the bottom of the screen, with Undo when the change can be undone */
  notify: (message: string, undo?: boolean) => void;
};

/** An undo/redo snapshot with the server's campuses and team left as they are now; only the browser-only photo rolls back */
function keepServerData(snapshot: Data, now: Data): Data {
  const campuses = now.campuses.map((c) => {
    const then = snapshot.campuses.find((x) => x.id === c.id);
    return then ? { ...c, image: then.image } : c;
  });
  return { ...snapshot, campuses, team: now.team };
}

export const useSetup = create<Store>()(
  persist(
    (set) => ({
      school: null,
      me: null,
      name: "",
      campuses: [],
      team: [],
      stages: [],
      steps: [],
      sel: { kind: "step", id: "form" },
      mode: "build",
      past: [],
      future: [],
      lastAt: 0,
      toast: null,

      load: (school, campuses, team) =>
        set((s) => {
          const local = (c: Campus) => s.campuses.find((x) => x.id === c.id);
          // The browser-only campus photo survives a reload from the server
          const merged = campuses.map((c) => ({ ...c, image: local(c)?.image }));
          if (s.school?.name === school.name) return { campuses: merged, team, steps: linkFields(s.steps) };
          return {
            template: "standard",
            school: { name: school.name, city: "" },
            name: `${school.name} admissions`,
            campuses: merged,
            team,
            stages: defaultStages(),
            steps: defaultSteps(school.name, merged.map((c) => c.name)),
            // A whole page (Fees, Payments…) stays picked, so a page opened fresh stays where it is; a picked row
            // belonged to the last school, so the journey's first step takes its place
            sel: "id" in s.sel ? { kind: "step", id: "form" } : s.sel,
            past: [],
            future: [],
          };
        }),
      sync: (recipe) =>
        set((s) => {
          const draft = structuredClone(pick(s));
          recipe(draft);
          return draft;
        }),
      edit: (recipe, key) =>
        set((s) => {
          const before = pick(s);
          const draft = structuredClone(before);
          recipe(draft);
          const now = Date.now();
          const merge = !!key && key === s.lastKey && now - s.lastAt < 1000;
          return { ...draft, past: merge ? s.past : [...s.past.slice(-79), before], future: [], lastKey: key, lastAt: now };
        }),
      undo: () =>
        set((s) => (s.past.length ? { ...keepServerData(s.past.at(-1)!, s), past: s.past.slice(0, -1), future: [pick(s), ...s.future], lastKey: undefined } : s)),
      redo: () =>
        set((s) => (s.future.length ? { ...keepServerData(s.future[0]!, s), future: s.future.slice(1), past: [...s.past, pick(s)], lastKey: undefined } : s)),
      select: (sel) => set({ sel }),
      setMode: (mode) => set({ mode }),
      notify: (message, undo = false) => set({ toast: { id: Date.now(), message, undo } }),
    }),
    { name: "arrivee-setup-v3", partialize: (s) => pick(s) },
  ),
);

/* ---------- helpers used inside edit() recipes and by the UI ---------- */

export const ordered = (d: Pick<Data, "stages" | "steps">) => d.stages.flatMap((g) => d.steps.filter((s) => s.stage === g.id));
export const allFields = (st: Step) => st.sections.flatMap((s) => s.fields);

/** Turns a step on or off together with what it needs or what needs it. Returns the other steps changed. */
export function setStepOn(d: Data, id: string, enabled: boolean): string[] {
  const by = (x: string) => d.steps.find((s) => s.id === x);
  const changed: string[] = [];
  const flip = (s: Step) => {
    if (s.id !== id) changed.push(s.title);
    s.enabled = enabled;
  };
  const target = by(id);
  if (!target) return changed;
  flip(target);
  if (enabled) {
    const up = (s: Step) => s.requires.map(by).forEach((n) => n && !n.enabled && (flip(n), up(n)));
    up(target);
  } else {
    const down = (x: string) => d.steps.forEach((s) => s.enabled && s.requires.includes(x) && (flip(s), down(s.id)));
    down(id);
  }
  return changed;
}

export const findStep = (d: Pick<Data, "steps">, id: string) => d.steps.find((s) => s.id === id);
export function findSection(d: Pick<Data, "steps">, stepId: string, id: string) {
  const st = findStep(d, stepId);
  const section = st?.sections.find((s) => s.id === id);
  return st && section ? { step: st, section } : undefined;
}
export function findField(d: Pick<Data, "steps">, stepId: string, id: string) {
  const st = findStep(d, stepId);
  for (const s of st?.sections ?? []) {
    const f = s.fields.find((x) => x.id === id);
    if (f) return { step: st!, section: s, field: f };
  }
}

/** An answer key not used by another field in the step */
export function uniqueKey(st: Step, base: string, skip?: Field) {
  const keys = new Set(allFields(st).filter((f) => f.id !== skip?.id).map((f) => f.key));
  let k = slug(base);
  for (let i = 2; keys.has(k); i++) k = `${slug(base)}_${i}`;
  return k;
}

/** Moves an item one place up (-1) or down (+1) in its list */
export function move<T>(list: T[], item: T, dir: -1 | 1) {
  const i = list.indexOf(item);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j]!, list[i]!];
}

/** Takes the item out of `from` and puts it into `to` at `index` (an index counted before the removal) */
export function relocate<T>(from: T[], to: T[], item: T, index: number) {
  const i = from.indexOf(item);
  if (i < 0) return;
  from.splice(i, 1);
  to.splice(from === to && i < index ? index - 1 : index, 0, item);
}

/** Copies a step, section or field with fresh ids */
/** A copy, without its linked fields: each of those is in the journey once */
export function cloneSection(s: Section): Section {
  return { ...structuredClone(s), id: uid(), fields: s.fields.filter((f) => !f.source).map((f) => ({ ...structuredClone(f), id: uid() })) };
}

export const list = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

