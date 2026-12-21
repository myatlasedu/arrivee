import { getPage, http, type PageQuery } from "@/lib/http";
import type { Visit } from "@/api/gate.api";

// What only the reception desk does (keyed-backend /api/arrivee/reception/...): the host came, alert the host, move a
// booked visit, a walk-in enquiry, the day's export, the desk's figures, the watch list and parcels at the desk.

const R = "/arrivee/reception/";

export type OpenSlot = { id: number; date: string; start_time: string; gate: string; left: number };
export type EnquiryInput = { name: string; phone: string; email: string; campus: number | null; note?: string };
export type DeskAnalytics = {
  date_from: string; date_to: string; total: number; came: number; no_show: number; turned_away: number; host_alerts: number;
  avg_wait: number | null; avg_stay: number | null;
  by_purpose: { label: string; count: number }[]; by_gate: { label: string; count: number }[];
  by_hour: { hour: number; count: number }[]; by_day: { day: string; count: number }[];
};
export type Watch = { id: number; name: string; phone: string; reason: string; added_by_name: string; created_at: string };
export type WatchInput = Pick<Watch, "name" | "phone" | "reason">;
export type Delivery = {
  id: number; campus: number; courier: string; tracking_number: string; parcels: number; recipient: number | null; recipient_name: string;
  recipient_label: string; notes: string; received_by_name: string; created_at: string; collected_at: string | null; collected_by: string;
};
export type DeliveryInput = Pick<Delivery, "campus" | "courier" | "tracking_number" | "parcels" | "recipient" | "recipient_name" | "notes">;

export async function markMet(id: number) {
  const { data } = await http.post<Visit>(`${R}${id}/met/`);
  return data;
}

export async function alertHost(id: number) {
  const { data } = await http.post<Visit>(`${R}${id}/alert_host/`);
  return data;
}

export async function openSlots(campus: number) {
  const { data } = await http.get<OpenSlot[]>(`${R}slots/`, { params: { campus } });
  return data;
}

export async function reschedule(id: number, slot: number) {
  const { data } = await http.post<Visit>(`${R}${id}/reschedule/`, { slot });
  return data;
}

/** A walk-in family, captured as a lead for the admissions team; returns the new family's id */
export async function createEnquiry(body: EnquiryInput) {
  const { data } = await http.post<{ id: number; name: string }>(`${R}enquiry/`, body);
  return data;
}

/** The visitor log as CSV, with the same filters as the list; the browser saves it */
export async function exportVisits(filters: Record<string, string>) {
  const { data } = await http.get<Blob>(`${R}export/`, { params: Object.fromEntries(Object.entries(filters).filter(([, v]) => v)), responseType: "blob" });
  const url = URL.createObjectURL(data);
  const a = Object.assign(document.createElement("a"), { href: url, download: `visitors-${new Date().toLocaleDateString("en-CA")}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

export async function getAnalytics(dateFrom: string, dateTo: string) {
  const { data } = await http.get<DeskAnalytics>(`${R}analytics/`, { params: { date_from: dateFrom, date_to: dateTo } });
  return data;
}

export const pageWatch = (query: PageQuery) => getPage<Watch, Watch>(`${R}watchlist/`, query, (w) => w);
export async function saveWatch(body: WatchInput, id?: number) {
  const { data } = id ? await http.patch<Watch>(`${R}watchlist/${id}/`, body) : await http.post<Watch>(`${R}watchlist/`, body);
  return data;
}
export async function removeWatch(id: number) {
  await http.delete(`${R}watchlist/${id}/`);
}

export const pageDeliveries = (query: PageQuery) => getPage<Delivery, Delivery>(`${R}deliveries/`, query, (d) => d);
export async function saveDelivery(body: DeliveryInput, id?: number) {
  const { data } = id ? await http.patch<Delivery>(`${R}deliveries/${id}/`, body) : await http.post<Delivery>(`${R}deliveries/`, body);
  return data;
}
export async function collectDelivery(id: number, collectedBy: string) {
  const { data } = await http.post<Delivery>(`${R}deliveries/${id}/collect/`, { collected_by: collectedBy });
  return data;
}
export async function removeDelivery(id: number) {
  await http.delete(`${R}deliveries/${id}/`);
}
