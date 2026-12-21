import { getPage, http, type PageQuery } from "@/lib/http";
import type { DeskArea } from "@/lib/setup-sections";

// The visitor desks: keyed-backend /api/arrivee/gate/... for guards, /api/arrivee/reception/... for reception (the admin
// can work either). Same visits and actions; each call names its desk so the backend knows who is asking.

export type Visit = {
  id: number; campus: number; campus_name: string; gate: number | null; gate_name: string; slot: number | null;
  purpose: string; purpose_label: string; source: string; source_label: string; status: string; status_label: string;
  name: string; phone_number: string; email: string; company: string; party_size: number; host: number | null; host_name: string;
  id_type: string; id_type_label: string; id_last4: string; vehicle_number: string; notes: string; expected_at: string; pass_code: string;
  decision_note: string; checked_in_at: string | null; checked_out_at: string | null; created_at: string;
  application: number | null; family: number | null; child_name: string;
  host_alerted_at: string | null; met_at: string | null; badge_number: string;
  photo: string; photo_key: string; id_document: string; id_document_key: string;
  /** Reception only: why the watch list says to check this person, or "" */
  watch: string;
};
export type VisitPass = Visit & { qr: string };
export type Desk = {
  role: "admin" | "guard" | "reception" | "counsellor"; name: string; email: string;
  campuses: { id: number; name: string }[]; gate: number | null; gate_name: string; gates: { id: number; name: string; campus: number }[];
};
export type GateToday = { expected: number; pending: number; on_site: number; checked_out: number; turned_away: number; admissions: number; total: number };
export type GateOptions = {
  purposes: { value: string; label: string }[]; id_types: { value: string; label: string }[];
  hosts: { id: number; name: string; campus: number | null }[];
};
export type FamilyMatch = { id: number; name: string; email: string; phone: string; children: { id: number; name: string; grade: string; campus: number | null; status: string }[] };
export type VisitInput = {
  campus: number; gate: number | null; purpose: string; name: string; phone_number: string; email?: string; company?: string;
  party_size?: number; host?: number | null; id_type?: string; id_last4?: string; vehicle_number?: string; notes?: string;
  expected_at?: string; application?: number; badge_number?: string; photo_key?: string; id_document_key?: string;
};
export type VisitEdit = Partial<Pick<VisitInput, "host" | "party_size" | "notes" | "badge_number" | "vehicle_number" | "company" | "email" | "photo_key" | "id_document_key">>;
export type GateAction = "approve" | "reject" | "check_in" | "check_out" | "cancel" | "no_show";

const base = (area: DeskArea) => `/arrivee/${area}/`;

/** Who is signed in at a desk, from any desk endpoint. Sign-in uses visits/desk/ (every role) to know where to send them. */
export async function getDesk(area: DeskArea | "visits" = "visits") {
  const { data } = await http.get<Desk>(`/arrivee/${area}/desk/`);
  return data;
}

export async function getToday(area: DeskArea) {
  const { data } = await http.get<GateToday>(`${base(area)}today/`);
  return data;
}

export async function getGateOptions(area: DeskArea) {
  const { data } = await http.get<GateOptions>(`${base(area)}options/`);
  return data;
}

/** Families with this mobile number, and their children */
export async function findFamilies(area: DeskArea, phone: string) {
  const { data } = await http.get<FamilyMatch[]>(`${base(area)}parents/`, { params: { phone } });
  return data;
}

/** One page of visitors; filters: when (all, upcoming, past; none = today), status, purpose, date_from, date_to */
export const pageVisits = (area: DeskArea) => (query: PageQuery) => getPage<Visit, Visit>(base(area), query, (v) => v);

/** Visitors matching a name, mobile, company or pass code, any day */
export async function searchVisits(area: DeskArea, q: string, when = "all") {
  const { data } = await http.get<Visit[]>(base(area), { params: { when, q } });
  return data;
}

/** Today's visitors, unpaged (the home boards); status narrows it */
export async function todayVisits(area: DeskArea, status = "") {
  const { data } = await http.get<Visit[]>(base(area), { params: { status: status || undefined } });
  return data;
}

/** A pass code typed or scanned */
export async function findByCode(area: DeskArea, code: string) {
  const { data } = await http.get<Visit[]>(base(area), { params: { code } });
  return data[0] ?? null;
}

export async function getPass(area: DeskArea, id: number) {
  const { data } = await http.get<VisitPass>(`${base(area)}${id}/pass/`);
  return data;
}

export async function createVisit(area: DeskArea, body: VisitInput) {
  const { data } = await http.post<Visit>(base(area), body);
  return data;
}

export async function editVisit(area: DeskArea, id: number, body: VisitEdit) {
  const { data } = await http.patch<Visit>(`${base(area)}${id}/`, body);
  return data;
}

export async function gateAction(area: DeskArea, id: number, action: GateAction, note = "") {
  const { data } = await http.post<Visit>(`${base(area)}${id}/${action}/`, { note });
  return data;
}
