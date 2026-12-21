import { usePathname } from "next/navigation";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createVisit, editVisit, gateAction, getDesk, getGateOptions, getPass, getToday, pageVisits, searchVisits, todayVisits,
  type GateAction, type VisitEdit, type VisitInput,
} from "@/api/gate.api";
import { DESK_PATH, deskAreaOf, type DeskArea } from "@/lib/setup-sections";

// React Query hooks for the visitor desks (the gate and reception). The calls themselves are in api/gate.api.ts.
// Every hook works out its desk from the page it's on, so the same screens serve /gate and /reception.

/** Which desk this page belongs to, and its pages' root */
export function useDeskArea(): DeskArea {
  return deskAreaOf(usePathname());
}
export const useDeskPath = () => DESK_PATH[useDeskArea()];

export const gateKeys = {
  all: (a: DeskArea) => [a] as const,
  desk: (a: DeskArea) => [a, "desk"] as const,
  today: (a: DeskArea) => [a, "today"] as const,
  todayList: (a: DeskArea, status = "") => [a, "today-list", status] as const,
  options: (a: DeskArea) => [a, "options"] as const,
  list: (a: DeskArea) => [a, "visitors"] as const,
  search: (a: DeskArea, q: string, when: string) => [a, "search", q, when] as const,
  pass: (a: DeskArea, id: number) => [a, "pass", id] as const,
};

/** Who is at the desk: loaded once a session */
export function useDesk() {
  const a = useDeskArea();
  return useQuery({ queryKey: gateKeys.desk(a), queryFn: () => getDesk(a), staleTime: Infinity });
}

export function useToday() {
  const a = useDeskArea();
  return useQuery({ queryKey: gateKeys.today(a), queryFn: () => getToday(a), staleTime: 30_000, refetchInterval: 60_000 });
}

/** Today's visitors, unpaged; one shared call per status for every board on the page */
export function useTodayVisits(status = "") {
  const a = useDeskArea();
  return useQuery({ queryKey: gateKeys.todayList(a, status), queryFn: () => todayVisits(a, status), staleTime: 30_000, refetchInterval: 60_000 });
}

/** Up to 100 visitors for the given filters (when, status, purpose, date_from, date_to): the desk's short boards */
export function useVisitList(filters: Record<string, string>) {
  const a = useDeskArea();
  return useQuery({
    queryKey: [...gateKeys.list(a), "board", filters], queryFn: () => pageVisits(a)({ page: 1, pageSize: 100, q: "", filters }),
    staleTime: 30_000, refetchInterval: 60_000, placeholderData: keepPreviousData,
  });
}

/** The add-a-visitor form's choices: loaded when the form opens, then kept */
export function useGateOptions() {
  const a = useDeskArea();
  return useQuery({ queryKey: gateKeys.options(a), queryFn: () => getGateOptions(a), staleTime: 5 * 60_000 });
}

/** Searching while typing (debounced by the caller; nothing is asked for under 2 characters) */
export function useSearchVisits(q: string, when = "all") {
  const a = useDeskArea();
  return useQuery({ queryKey: gateKeys.search(a, q, when), queryFn: () => searchVisits(a, q, when), enabled: q.length >= 2, staleTime: 30_000, placeholderData: keepPreviousData });
}

export function usePass(id: number) {
  const a = useDeskArea();
  return useQuery({ queryKey: gateKeys.pass(a, id), queryFn: () => getPass(a, id), staleTime: 30_000 });
}

/** Any change at a desk moves today's numbers, the lists and the pass, at both desks and on the admissions pages */
export function useDeskRefresh() {
  const qc = useQueryClient();
  return () => Promise.all([
    qc.invalidateQueries({ queryKey: gateKeys.all("gate") }), qc.invalidateQueries({ queryKey: gateKeys.all("reception") }),
    qc.invalidateQueries({ queryKey: ["admissions"] }),
  ]);
}

export function useCreateVisit() {
  const a = useDeskArea();
  const onSuccess = useDeskRefresh();
  return useMutation({ mutationFn: (body: VisitInput) => createVisit(a, body), onSuccess });
}

export function useEditVisit() {
  const a = useDeskArea();
  const onSuccess = useDeskRefresh();
  return useMutation({ mutationFn: ({ id, body }: { id: number; body: VisitEdit }) => editVisit(a, id, body), onSuccess });
}

export function useGateAction() {
  const a = useDeskArea();
  const onSuccess = useDeskRefresh();
  return useMutation({ mutationFn: ({ id, action, note }: { id: number; action: GateAction; note?: string }) => gateAction(a, id, action, note), onSuccess });
}
