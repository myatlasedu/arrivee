import { getPage, http, type PageQuery } from "@/lib/http";
import type { Stage, Step } from "@/store/setup.store";

// Admissions (keyed-backend /api/arrivee/admissions/...): the admissions team's pages, after Keyed's Admissions v2

export type Score = { value: number | null; calibrating: boolean; pending: number; of: number; owners: { label: string; n: number }[] };
export type ClassRow = { grade: string; applied: number; offered: number; accepted: number; enrolled: number };
export type Metrics = {
  score: Score;
  leads: { total: number; applied: number; not_started: number; no_campus: number; today: number; last7: number };
  applications: number; offered: number; accepted: number; enrolled: number; visits_booked: number; visited: number;
  fees: { received: string; payments: number };
  synopsis: { visits_tomorrow: number; offers_open: number; quiet: number };
  /** The published journey's steps in order: how many are on each now, and how many have finished it */
  pipeline: { step: string; label: string; here: number; moved: number }[];
  week: { date: string; visits: number }[];
  classes: { year: string; grades: ClassRow[] }[];
};
export type CampusMetrics = Metrics & { campus_id: number; name: string };
export type Overview = { now: string; scope: Metrics; campuses: CampusMetrics[] };

/** Home: one scope (every campus, or the one picked) and each campus's own numbers */
export async function getOverview(campus: string) {
  const { data } = await http.get<Overview>("/arrivee/admissions/overview/", { params: { campus_id: campus || undefined } });
  return data;
}

/** The side menu's numbers: how many rows each page lists (visits: today's; steps: the journey draft's enabled steps) */
export type NavCounts = Record<
  "leads" | "applications" | "visits" | "joining" | "steps" | "campuses" | "academic_years" | "grades" | "counsellor" | "guard" | "reception" | "finance" | "visit_slots" | "fees",
  number
>;

export async function getNavCounts(campus: string) {
  const { data } = await http.get<NavCounts>("/arrivee/admissions/counts/", { params: { campus_id: campus || undefined } });
  return data;
}

/* ---------- Daily report ---------- */

export type DailyReport = {
  campus_id: number; name: string; new_admissions: number;
  enquiry: { today: number; total: number }; form_sold: { today: number; total: number };
  tour: { today: number; done: number; booked: number; booked_dates: string[] };
  offers_open: number; admission: { done: number; fee_pending: number }; withdrawn_today: number;
  pending: { label: string; n: number }[]; fees_received: string;
};

export async function getDailyReport(campus: string) {
  const { data } = await http.get<{ date: string; campuses: DailyReport[] }>("/arrivee/admissions/daily-report/", { params: { campus_id: campus || undefined } });
  return data;
}

/* ---------- Analytics ---------- */

export type Bar = { label: string; value: number };
export type AdmissionsAnalytics = {
  applications: number; enrolled: number;
  /** The published journey's steps: how many children have finished each, and how many are on it now */
  steps: { step: string; stage: string; label: string; reached: number; here: number }[];
  classes: Bar[]; programmes: Bar[]; heard: Bar[]; sources: Bar[];
  fees: { amount: string; approved: number; to_check: number; not_accepted: number; methods: Bar[] };
  /** null when one campus is picked */
  campuses: { campus_id: number; name: string; leads: number; applications: number; submitted: number; fee: number; visit: number; enrolled: number; dropped: number }[] | null;
};

export async function getAdmissionsAnalytics(campus: string) {
  const { data } = await http.get<AdmissionsAnalytics>("/arrivee/admissions/analytics/", { params: { campus_id: campus || undefined } });
  return data;
}

/* ---------- Families: the cards (People) ---------- */

export type FamilyCard = {
  id: number; parent: string; locality: string; last_activity: string;
  children: { id: number; child: string; grade: string; campus_name: string; label: string; status: string; step: number; steps_total: number }[];
};

/** Families with a child applying or joined, furthest along first */
export async function getFamilyCards(campus: string, q: string, page: number, pageSize: number) {
  const { data } = await http.get<{ count: number; children_total: number; results: FamilyCard[] }>("/arrivee/admissions/families/profiles/", {
    params: { campus: campus || undefined, q: q || undefined, page, page_size: pageSize },
  });
  return data;
}

/* ---------- Families: leads, the family file, children, notes ---------- */

export type LeadRow = {
  id: number; name: string; email: string; phone: string; channel: string; created_at: string; campus: number | null; campus_name: string;
  children: { id: number; child_name: string; status: string; status_label: string; step: string }[];
  lead: Lead & { can_work: boolean };
};
export type LeadStatus = "new" | "trying" | "interested" | "applying" | "joined" | "later" | "dropped";
/** Where a lead stands. Points and status are worked out by the server from what happened; can_work: this person may change it */
export type Lead = {
  source: string; status: LeadStatus; status_label: string; points: number; heat: "hot" | "warm" | "cool"; counsellor: number | null; counsellor_name: string;
  next_call_at: string | null; overdue: boolean; missed_calls: number; drop_type_label: string; drop_reason: string;
};
export type LeadFile = Lead & {
  can_work: boolean; breakdown: { label: string; points: number }[]; same_phone: { id: number; name: string }[];
  calls: { id: number; outcome: string; label: string; note: string; by: string; at: string }[];
};
export type LeadSummary = { to_call: number; overdue: number; hot: number; unassigned: number; total: number; today: number; started: number; not_started: number; no_campus: number; channels: string[] };
export type LeadInput = { name: string; email: string; phone: string; campus: number | null; grade: number | null; channel: string; note?: string };
export type ChildInput = { child_name: string; campus: number; academic_year: number | null; grade: number | null };

export const pageFamilies = (query: PageQuery) => getPage<LeadRow, LeadRow>("/arrivee/admissions/families/", query, (r) => r);

export async function getLeadSummary(campus: string) {
  const { data } = await http.get<LeadSummary>("/arrivee/admissions/families/summary/", { params: { campus: campus || undefined } });
  return data;
}

type Choice = { value: string; label: string };
export type LeadOptions = {
  outcomes: Choice[]; /** "later" is among them, but the lead is kept: it goes to the later step */
  drop_types: (Choice & { hint: string; reasons: string[] })[]; statuses: Choice[]; sources: Choice[];
  counsellors: { id: number; name: string; campus: number; campus_name: string; open_leads: number }[];
};
export async function getLeadOptions() {
  const { data } = await http.get<LeadOptions>("/arrivee/admissions/families/lead-options/");
  return data;
}

export type LeadSettings = { rules: { key: string; group: "source" | "recent" | "action" | "call"; label: string; points: number; start: number }[]; away: number[] };
export async function getLeadSettings() {
  const { data } = await http.get<LeadSettings>("/arrivee/admissions/families/lead-settings/");
  return data;
}
export async function saveLeadSettings(body: { points?: Record<string, number>; away?: number[] }) {
  const { data } = await http.patch<LeadSettings>("/arrivee/admissions/families/lead-settings/", body);
  return data;
}

export type LeadNumbers = { leads: number; open: number; interested: number; joined: number; later: number; dropped: number; invalid: number; overdue: number; first_call_minutes: number | null };
export type LeadReport = {
  sources: (LeadNumbers & { source: string; label: string })[]; counsellors: (LeadNumbers & { id: number; name: string; campus_name: string })[];
  reasons: { type: string; reason: string; n: number }[];
};
export async function getLeadReport(campus: string) {
  const { data } = await http.get<LeadReport>("/arrivee/admissions/families/report/", { params: { campus: campus || undefined } });
  return data;
}

/** One step in working a lead: what a call came to, look again later, drop, reopen, or take an unassigned one */
export type LeadStep =
  | { action: "call"; body: { outcome: string; note: string; next_call_at: string | null } }
  | { action: "later"; body: { review_on: string; note: string } }
  | { action: "drop"; body: { type: string; reason: string; note: string } }
  | { action: "reopen" | "take"; body?: undefined };
export async function leadStep(id: number, { action, body }: LeadStep) {
  await http.post(`/arrivee/admissions/families/${id}/${action}/`, body);
}

/** counsellor null: the server shares them out by campus and open leads */
export async function assignLeads(ids: number[], counsellor: number | null) {
  const { data } = await http.post<{ moved: number; skipped: string[] }>("/arrivee/admissions/families/assign/", { ids, counsellor });
  return data;
}

export async function createLead(body: LeadInput) {
  const { data } = await http.post<{ id: number }>("/arrivee/admissions/families/", body);
  return data;
}

export async function updateLead(id: number, body: Partial<LeadInput>) {
  await http.patch(`/arrivee/admissions/families/${id}/`, body);
}

/** The family and its applications are kept for the record, but leave every list */
export async function deleteFamily(id: number) {
  await http.delete(`/arrivee/admissions/families/${id}/`);
}

export async function addChild(familyId: number, body: ChildInput) {
  const { data } = await http.post<{ id: number }>(`/arrivee/admissions/families/${familyId}/children/`, body);
  return data;
}

export type StepRow = { step_id: string; status: "in_progress" | "submitted" | "done" | "skipped"; answers: Record<string, unknown>; submitted_at: string | null; completed_at: string | null; note: string };
export type DocumentRow = { id: number; step_id: string; field_key: string; row: number | null; original_name: string; status: "submitted" | "approved" | "reupload_requested"; reupload_note: string; url: string; created_at: string };
export type PaymentRow = { id: number; kind: string; kind_label: string; step_id: string; amount: string; status: string; gateway: string; gateway_payment_mode: string; gateway_transaction_id: string; failure_reason: string; receipt_url: string; paid_at: string | null; created_at: string };
export type Application = {
  id: number; reference: string; child_name: string; campus: number | null; campus_name: string; academic_year: number | null; academic_year_name: string;
  grade: number | null; grade_name: string; current_step: string; status: string; status_label: string; counsellor: number | null;
  submitted_at: string | null; decided_at: string | null; created_at: string; journey_version: number;
  journey: { stages: Stage[]; steps: Step[] }; steps: StepRow[]; documents: DocumentRow[]; payments: PaymentRow[];
  visits: { id: number; slot: number | null; expected_at: string; status: string; pass_code: string; gate: string }[];
  fees: Record<string, { amount: string; lines: { label: string; amount: string }[] }>;
};
export type Note = { id: number; body: string; application: number | null; author: string; created_at: string };
export type Activity = { id: number; text: string; application: number | null; by: string; at: string };
export type FamilyFile = {
  family: LeadInput & { id: number; created_at: string; campus_name: string; grade_name: string };
  lead: LeadFile; applications: Application[]; notes: Note[]; activity: Activity[];
};

export async function getFamily(id: number) {
  const { data } = await http.get<FamilyFile>(`/arrivee/admissions/families/${id}/`);
  return data;
}

export async function addNote(familyId: number, body: string, application: number | null) {
  const { data } = await http.post<Note>(`/arrivee/admissions/families/${familyId}/notes/`, { body, application });
  return data;
}

export async function deleteNote(familyId: number, noteId: number) {
  await http.delete(`/arrivee/admissions/families/${familyId}/notes/${noteId}/`);
}

/* ---------- Applications ---------- */

export type ApplicationRow = {
  id: number; reference: string; child_name: string; family_name: string; family_email: string; family_phone: string;
  campus: number | null; campus_name: string; academic_year_name: string; grade: number | null; grade_name: string;
  current_step: string; status: string; status_label: string; submitted_at: string | null; created_at: string; family: number;
};
export type JourneyStage = { id: string; label: string; steps: { id: string; title: string; owner: string; n: number }[] };

export const pageApplications = (query: PageQuery) => getPage<ApplicationRow, ApplicationRow>("/arrivee/applications/", query, (r) => r);

/** The published journey's stages and steps, with how many children are on each step now */
export async function getStages(campus: string) {
  const { data } = await http.get<JourneyStage[]>("/arrivee/applications/stages/", { params: { campus: campus || undefined } });
  return data;
}

export async function updateApplication(id: number, body: { status?: string; counsellor?: number | null }) {
  await http.patch(`/arrivee/applications/${id}/`, body);
}

export async function deleteApplication(id: number) {
  await http.delete(`/arrivee/applications/${id}/`);
}

/** The school saves a step's answers, completes it (submit) or skips it */
export async function saveStep(id: number, stepId: string, body: { answers?: Record<string, unknown>; submit?: boolean; skip?: boolean }) {
  await http.post(`/arrivee/applications/${id}/steps/${stepId}/`, body);
}

export async function reviewDocument(id: number, docId: number, decision: "approve" | "reupload", note = "") {
  await http.post(`/arrivee/applications/${id}/documents/${docId}/${decision}/`, { note });
}

export async function reviewPayment(id: number, payId: number, decision: "approve" | "reject", note = "") {
  await http.post(`/arrivee/applications/${id}/payments/${payId}/${decision}/`, { note });
}

export const DESK_METHODS = [["cash", "Cash"], ["cheque", "Cheque"], ["bank_transfer", "Bank transfer"], ["upi", "UPI"], ["card", "Card (at the desk)"]] as const;

export async function deskPayment(id: number, body: { step_id: string; method: string; reference: string }) {
  await http.post(`/arrivee/applications/${id}/desk-payment/`, body);
}

/* ---------- Visit day ---------- */

export type VisitRow = {
  id: number; campus: number; gate_name: string; purpose: string; purpose_label: string; status: string; status_label: string;
  name: string; phone_number: string; email: string; party_size: number; host_name: string; expected_at: string; pass_code: string;
  checked_in_at: string | null; checked_out_at: string | null; application: number | null; family: number | null; child_name: string;
};
export type VisitAction = "approve" | "check_in" | "check_out" | "cancel" | "no_show";

export async function listVisits(date: string, campus: string) {
  const { data } = await http.get<VisitRow[]>("/arrivee/visits/", { params: { date, campus: campus || undefined, purpose: "admission" } });
  return data;
}

export async function visitAction(id: number, action: VisitAction, note = "") {
  await http.post(`/arrivee/visits/${id}/${action}/`, { note });
}
