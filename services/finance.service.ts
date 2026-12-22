import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getFinanceSummary, getPayment, reviewPayment } from "@/api/finance.api";

// React Query hooks for finance. The calls are in api/finance.api.ts.

export const financeKeys = {
  all: ["finance"] as const,
  payments: ["finance", "payments"] as const,
  payment: (id: number) => ["finance", "payment", id] as const,
  summary: (filters: Record<string, string>) => ["finance", "summary", filters] as const,
};

/** Home's figures and the menu's "to check" count (the same cached call) */
export function useFinanceSummary(filters: Record<string, string> = {}, enabled = true) {
  return useQuery({ queryKey: financeKeys.summary(filters), queryFn: () => getFinanceSummary(filters), enabled, staleTime: 60_000 });
}

/** One payment, with every payment for the same child: loaded when its drawer opens */
export function usePayment(id: number | null) {
  return useQuery({ queryKey: financeKeys.payment(id ?? 0), queryFn: () => getPayment(id!), enabled: id !== null });
}

export function useReviewPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision, note }: { id: number; decision: "approve" | "reject"; note: string }) => reviewPayment(id, decision, note),
    // The list, the figures and the menu count all change
    onSuccess: () => qc.invalidateQueries({ queryKey: financeKeys.all }),
  });
}
