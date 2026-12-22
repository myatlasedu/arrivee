import { getPage, http, type PageQuery } from "@/lib/http";

// Finance: keyed-backend /api/arrivee/finance/payments/ (FinancePaymentViewSet), after Keyed-frontend finance/admissions
// "Fee Submissions". Fee plans and payment accounts reuse the set-up's own APIs (fee-plans/, campuses/<id>/payment/).

export type PaymentStatus = "pending" | "success" | "failed" | "cancelled";

export type FeePayment = {
  id: number; kind: "registration" | "admission"; kind_label: string; step_id: string; step_title: string;
  amount: string; status: PaymentStatus; status_label: string; breakdown: { label: string; annual_amount: string }[];
  /** receipt (UPI or bank transfer, with the family's receipt), offline (at the desk), else online */
  gateway: string; gateway_payment_mode: string; gateway_transaction_id: string; failure_reason: string;
  receipt_url: string | null; paid_at: string | null; created_at: string;
  application: number; reference: string; child_name: string; family: number; family_name: string; family_phone: string; family_email: string;
  campus: number | null; campus_name: string; grade_name: string; academic_year_name: string; received_by_name: string;
  /** Only on one payment (GET <id>/): every payment for the same child, newest first */
  history: Pick<FeePayment, "id" | "kind_label" | "amount" | "status" | "gateway" | "gateway_payment_mode" | "gateway_transaction_id" | "created_at" | "paid_at">[] | null;
};

type Money = { count: number; amount: string };
type Split = { label: string; count: number; amount: string };
export type FinanceSummary = {
  received: Money; to_check: Money; rejected: Money; today: Money;
  days: { date: string; count: number; amount: string }[];
  campuses: Split[]; kinds: Split[]; methods: Split[];
};

export const pagePayments = (q: PageQuery) => getPage<FeePayment, FeePayment>("/arrivee/finance/payments/", q, (p) => p);

export async function getPayment(id: number) {
  const { data } = await http.get<FeePayment>(`/arrivee/finance/payments/${id}/`);
  return data;
}

export async function getFinanceSummary(filters: Record<string, string>) {
  const { data } = await http.get<FinanceSummary>("/arrivee/finance/payments/summary/", { params: filters });
  return data;
}

/** Approve a receipt (the fee is paid, the family moves on) or reject it with a note the family sees */
export async function reviewPayment(id: number, decision: "approve" | "reject", note: string) {
  const { data } = await http.post<FeePayment>(`/arrivee/finance/payments/${id}/${decision}/`, { note });
  return data;
}
