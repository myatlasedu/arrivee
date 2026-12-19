import { getPage, http, type PageQuery } from "@/lib/http";

// Registration and admission fee plans (arrivee_fee_plan + arrivee_fee_item), the same shape as Keyed's
// finance/admissions: a campus, academic year and grades (none = every grade without its own plan), and lines.

export type PlanKind = "registration" | "admission";
type Choice = { value: string; label: string };

export type FeeItem = { feeType: string; label: string; amount: string; frequency: string; optional: boolean; refundable: boolean };

export type FeePlan = {
  id: string; kind: PlanKind; campusId: string; campusName: string; yearId: string; yearName: string;
  /** Empty = every grade without its own plan */
  gradeIds: string[]; gradeNames: string[]; terms: number; notes: string; items: FeeItem[]; updatedAt: string;
};

/** onlyIn: the one kind of plan a fee type belongs to, null when it fits either */
export type FeeOptions = { feeTypes: (Choice & { onlyIn: PlanKind | null })[]; kinds: Choice[]; frequencies: Choice[] };

type ItemDto = { fee_type: string; label: string; amount: string; frequency: string; is_optional: boolean; is_refundable: boolean; sequence?: number };
type PlanDto = {
  id: number; kind: PlanKind; campus: number; campus_name: string; academic_year: number; academic_year_name: string | null;
  grades: number[]; grade_names: string[]; terms_per_year: number; notes: string; items: ItemDto[]; updated_at: string;
};

const toPlan = (d: PlanDto): FeePlan => ({
  id: String(d.id), kind: d.kind, campusId: String(d.campus), campusName: d.campus_name.trim(), yearId: String(d.academic_year),
  yearName: d.academic_year_name ?? "", gradeIds: d.grades.map(String), gradeNames: d.grade_names, terms: d.terms_per_year, notes: d.notes,
  items: d.items.map((i) => ({ feeType: i.fee_type, label: i.label, amount: i.amount, frequency: i.frequency, optional: i.is_optional, refundable: i.is_refundable })),
  updatedAt: d.updated_at,
});

export async function listPlans() {
  const { data } = await http.get<PlanDto[]>("/arrivee/fee-plans/");
  return data.map(toPlan);
}

/** One page of fee plans; filters: kind, campus */
export const pagePlans = (query: PageQuery) => getPage<PlanDto, FeePlan>("/arrivee/fee-plans/", query, toPlan);

export async function feeOptions(): Promise<FeeOptions> {
  const { data } = await http.get<{ fee_types: (Choice & { only_in: PlanKind | null })[]; fee_plan_kinds: Choice[]; frequencies: Choice[] }>("/arrivee/fee-plans/options/");
  return { feeTypes: data.fee_types.map(({ only_in, ...t }) => ({ ...t, onlyIn: only_in })), kinds: data.fee_plan_kinds, frequencies: data.frequencies };
}

/** Adds the plan when it has no id; its lines replace the saved ones */
export async function savePlan(plan: Omit<FeePlan, "id" | "campusName" | "yearName" | "gradeNames" | "updatedAt"> & { id?: string }) {
  const body = {
    kind: plan.kind, campus: Number(plan.campusId), academic_year: Number(plan.yearId), grades: plan.gradeIds.map(Number),
    terms_per_year: plan.terms, notes: plan.notes,
    items: plan.items.map((i, sequence): ItemDto => ({
      fee_type: i.feeType, label: i.label, amount: i.amount, frequency: i.frequency, is_optional: i.optional, is_refundable: i.refundable, sequence,
    })),
  };
  const { data } = plan.id ? await http.patch<PlanDto>(`/arrivee/fee-plans/${plan.id}/`, body) : await http.post<PlanDto>("/arrivee/fee-plans/", body);
  return toPlan(data);
}

export async function deletePlan(id: string) {
  await http.delete(`/arrivee/fee-plans/${id}/`);
}

const PER_YEAR: Record<string, number> = { one_time: 1, annual: 1, monthly: 12 };

/** What a line comes to in a year; per-term lines times the plan's terms */
export const yearly = (i: FeeItem, terms: number) => Number(i.amount || 0) * (i.frequency === "term" ? terms : (PER_YEAR[i.frequency] ?? 1));

/** What the family pays: every line that isn't optional, for a whole year */
export const planTotal = (p: Pick<FeePlan, "items" | "terms">) => p.items.reduce((n, i) => n + (i.optional ? 0 : yearly(i, p.terms)), 0);

export const rupees = (n: number) => n.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
