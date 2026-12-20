import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createVisit, gateAction, getDesk, getGateOptions, getPass, getToday, searchVisits, type GateAction, type VisitInput } from "@/api/gate.api";

// React Query hooks for the gate. The calls themselves are in api/gate.api.ts.

export const gateKeys = {
  all: ["gate"] as const,
  desk: ["gate", "desk"] as const,
  today: ["gate", "today"] as const,
  options: ["gate", "options"] as const,
  list: ["gate", "visitors"] as const,
  search: (q: string) => ["gate", "search", q] as const,
  pass: (id: number) => ["gate", "pass", id] as const,
};

/** Who is at the desk: loaded once a session */
export function useDesk() {
  return useQuery({ queryKey: gateKeys.desk, queryFn: getDesk, staleTime: Infinity });
}

export function useToday() {
  return useQuery({ queryKey: gateKeys.today, queryFn: getToday, staleTime: 30_000, refetchInterval: 60_000 });
}

/** The add-a-visitor form's choices: loaded when the form opens, then kept */
export function useGateOptions() {
  return useQuery({ queryKey: gateKeys.options, queryFn: getGateOptions, staleTime: 5 * 60_000 });
}

/** Searching while typing (debounced by the caller; nothing is asked for under 2 characters) */
export function useSearchVisits(q: string) {
  return useQuery({ queryKey: gateKeys.search(q), queryFn: () => searchVisits(q), enabled: q.length >= 2, staleTime: 30_000, placeholderData: keepPreviousData });
}

export function usePass(id: number) {
  return useQuery({ queryKey: gateKeys.pass(id), queryFn: () => getPass(id), staleTime: 30_000 });
}

/** Any change at the gate moves today's numbers, the list and the pass */
function useRefresh() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: gateKeys.all }), qc.invalidateQueries({ queryKey: ["admissions"] })]);
}

export function useCreateVisit() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: (body: VisitInput) => createVisit(body), onSuccess });
}

export function useGateAction() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ id, action, note }: { id: number; action: GateAction; note?: string }) => gateAction(id, action, note), onSuccess });
}
