import { getPage, http, type PageQuery } from "@/lib/http";

// The gate (keyed-backend /api/arrivee/visits/...): guards, reception and the school admin, after myaisee's visitor app

export type Visit = {
  id: number; campus: number; campus_name: string; gate: number | null; gate_name: string; slot: number | null;
  purpose: string; purpose_label: string; source: string; source_label: string; status: string; status_label: string;
  name: string; phone_number: string; email: string; company: string; party_size: number; host: number | null; host_name: string;
  id_type: string; id_type_label: string; id_last4: string; vehicle_number: string; notes: string; expected_at: string; pass_code: string;
  decision_note: string; checked_in_at: string | null; checked_out_at: string | null; created_at: string;
  application: number | null; family: number | null; child_name: string;
};
export type VisitPass = Visit & { qr: string };
export type Desk = {
  role: "admin" | "guard" | "reception"; name: string; email: string;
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
  expected_at?: string; application?: number;
};
export type GateAction = "approve" | "reject" | "check_in" | "check_out" | "cancel" | "no_show";

/** Who is at the desk; a 403 means this login isn't a gate or reception login */
export async function getDesk() {
  const { data } = await http.get<Desk>("/arrivee/visits/desk/");
  return data;
}

export async function getToday() {
  const { data } = await http.get<GateToday>("/arrivee/visits/today/");
  return data;
}

export async function getGateOptions() {
  const { data } = await http.get<GateOptions>("/arrivee/visits/options/");
  return data;
}

/** Families with this mobile number, and their children */
export async function findFamilies(phone: string) {
  const { data } = await http.get<FamilyMatch[]>("/arrivee/visits/parents/", { params: { phone } });
  return data;
}

/** One page of visitors; filters: when (all, upcoming, past; none = today), status, purpose */
export const pageVisits = (query: PageQuery) => getPage<Visit, Visit>("/arrivee/visits/", query, (v) => v);

/** Today's visitors (the home screen's search and arriving list) */
export async function searchVisits(q: string) {
  const { data } = await http.get<Visit[]>("/arrivee/visits/", { params: { when: "all", q } });
  return data;
}

/** A pass code typed or scanned at the gate */
export async function findByCode(code: string) {
  const { data } = await http.get<Visit[]>("/arrivee/visits/", { params: { code } });
  return data[0] ?? null;
}

export async function getPass(id: number) {
  const { data } = await http.get<VisitPass>(`/arrivee/visits/${id}/pass/`);
  return data;
}

export async function createVisit(body: VisitInput) {
  const { data } = await http.post<Visit>("/arrivee/visits/", body);
  return data;
}

export async function gateAction(id: number, action: GateAction, note = "") {
  const { data } = await http.post<Visit>(`/arrivee/visits/${id}/${action}/`, { note });
  return data;
}
