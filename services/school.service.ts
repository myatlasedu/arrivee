import type { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/http";
import { meQuery } from "@/services/auth.service";
import { listYears } from "@/api/academic-year.api";
import { listCampuses } from "@/api/campus.api";
import { listGrades } from "@/services/grade.service";
import { getPayment } from "@/services/payment.service";
import { listStaff } from "@/api/staff.api";
import { listSlots } from "@/services/visit-slot.service";
import { useSetup } from "@/store/setup.store";

/*
 * Each set-up page loads only what it shows, when it opens: the school and its campuses (every page), then its
 * own part (years, grades, slots, payment set-up or the team), merged into the builder's store.
 */

/** The admin's school and its campuses with their gates; what other pages loaded onto a campus stays until they reload it */
export async function loadBase(qc: QueryClient) {
  const [me, campuses] = await Promise.all([qc.fetchQuery(meQuery), listCampuses()]);
  if (!me.school) throw new ApiError("Your login isn't linked to a school.", 403);
  const { campuses: had, team } = useSetup.getState();
  const kept = (id: string) => {
    const c = had.find((x) => x.id === id);
    return c ? { pay: c.pay, years: c.years, grades: c.grades, slots: c.slots } : { years: [], grades: [], slots: [] };
  };
  useSetup.getState().load(me.school, campuses.map((c) => ({ ...kept(c.id), ...c })), team);
}

export async function loadYears() {
  const rows = await listYears();
  useSetup.getState().sync((d) => d.campuses.forEach((c) => { c.years = rows.filter((r) => r.campusId === c.id).map((r) => r.year); }));
}

export async function loadGrades() {
  const rows = await listGrades();
  useSetup.getState().sync((d) => d.campuses.forEach((c) => { c.grades = rows.filter((r) => r.campusId === c.id).map((r) => r.grade); }));
}

export async function loadSlots() {
  const rows = await listSlots();
  useSetup.getState().sync((d) => d.campuses.forEach((c) => { c.slots = rows.filter((r) => r.campusId === c.id).map((r) => r.slot); }));
}

/** One call per campus; a school has a handful */
export async function loadPayments() {
  const ids = useSetup.getState().campuses.map((c) => c.id);
  const pays = await Promise.all(ids.map((id) => getPayment(id)));
  useSetup.getState().sync((d) => d.campuses.forEach((c) => { const i = ids.indexOf(c.id); if (i >= 0) c.pay = pays[i]; }));
}

export async function loadTeam() {
  const team = await listStaff();
  useSetup.getState().sync((d) => { d.team = team; });
}

/** Everything, for the journey builder: its linked fields and publish checks read every part of the school */
export async function loadSchool(qc: QueryClient) {
  await loadBase(qc);
  await Promise.all([loadYears(), loadGrades(), loadSlots(), loadPayments(), loadTeam()]);
}
