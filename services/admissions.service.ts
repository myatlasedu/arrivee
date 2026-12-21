import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  addChild, addNote, assignLeads, createLead, getAdmissionsAnalytics, getFamilyCards, getLeadOptions, getLeadReport, getLeadSettings, leadStep, saveLeadSettings, type LeadStep, deleteApplication, deleteFamily, deleteNote, deskPayment, getDailyReport, getFamily, getLeadSummary, getNavCounts,
  getOverview, getStages, listVisits, reviewDocument, reviewPayment, saveStep, updateApplication, updateLead, visitAction,
  type ChildInput, type LeadInput, type VisitAction,
} from "@/api/admissions.api";
import { listYears } from "@/api/academic-year.api";
import { useCampusNames } from "@/services/campus.service";
import { listGrades } from "@/services/grade.service";

// React Query hooks for the admissions pages. The calls themselves are in api/admissions.api.ts.
// The campus picked in the header lives in the URL (?campus=<id>), so links, reloads and every page follow it.

export const admissionKeys = {
  all: ["admissions"] as const,
  counts: ["admissions", "counts"] as const,
  overview: (campus: string) => ["admissions", "overview", campus] as const,
  dailyReport: (campus: string) => ["admissions", "daily-report", campus] as const,
  leads: ["admissions", "leads"] as const,
  leadSummary: (campus: string) => ["admissions", "lead-summary", campus] as const,
  leadOptions: ["admissions", "lead-options"] as const,
  leadSettings: ["admissions", "lead-settings"] as const,
  leadReport: (campus: string) => ["admissions", "lead-report", campus] as const,
  analytics: (campus: string) => ["admissions", "analytics", campus] as const,
  familyCards: (campus: string, q: string, page: number) => ["admissions", "family-cards", campus, q, page] as const,
  family: (id: number) => ["admissions", "family", id] as const,
  applications: ["admissions", "applications"] as const,
  stages: (campus: string) => ["admissions", "stages", campus] as const,
  visits: (date: string, campus: string) => ["admissions", "visits", date, campus] as const,
};

/** Any change can move Home, the lists and the family file, so every admissions query asks again */
function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: admissionKeys.all });
}

/** The campus picked in the header ("" = every campus). A school with one campus is always on it. */
export function useCampus(enabled = true) {
  const picked = useSearchParams().get("campus") ?? "";
  const { data: campuses } = useCampusNames(enabled);
  return campuses?.length === 1 ? campuses[0].id : picked;
}

/** Switches the header's campus; the page starts afresh, since its filters belong to the old campus */
export function usePickCampus() {
  const router = useRouter();
  const pathname = usePathname();
  return (id: string) => router.replace(id ? `${pathname}?campus=${id}` : pathname);
}

/** A page link that keeps the picked campus */
export const campusHref = (path: string, campus: string, query = "") => {
  const qs = new URLSearchParams(query);
  if (campus) qs.set("campus", campus);
  return qs.size ? `${path}?${qs}` : path;
};

/** The side menu's numbers. `enabled`: only in the admissions area (the gate and reception can't read them).
 *  AdminShell asks again after every saved change; coming back to the tab does too. */
export function useNavCounts(enabled: boolean) {
  const campus = useCampus(enabled);
  // Waits for the campuses: a school with one campus is always on it
  const { isFetched } = useCampusNames(enabled);
  return useQuery({
    queryKey: [...admissionKeys.counts, campus], queryFn: () => getNavCounts(campus), enabled: enabled && isFetched,
    staleTime: 60_000, refetchOnWindowFocus: true, placeholderData: keepPreviousData,
  });
}

export function useOverview() {
  const campus = useCampus();
  return useQuery({ queryKey: admissionKeys.overview(campus), queryFn: () => getOverview(campus), staleTime: 60_000, placeholderData: keepPreviousData });
}

export function useDailyReport() {
  const campus = useCampus();
  return useQuery({ queryKey: admissionKeys.dailyReport(campus), queryFn: () => getDailyReport(campus), staleTime: 60_000, placeholderData: keepPreviousData });
}

export function useLeadSummary() {
  const campus = useCampus();
  return useQuery({ queryKey: admissionKeys.leadSummary(campus), queryFn: () => getLeadSummary(campus), staleTime: 60_000, placeholderData: keepPreviousData });
}

/** Choices for working leads, and the counsellors with how many open leads each has */
export const useLeadOptions = () => useQuery({ queryKey: admissionKeys.leadOptions, queryFn: getLeadOptions, staleTime: 5 * 60_000 });
export const useLeadSettings = () => useQuery({ queryKey: admissionKeys.leadSettings, queryFn: getLeadSettings, staleTime: 5 * 60_000 });

export function useLeadReport() {
  const campus = useCampus();
  return useQuery({ queryKey: admissionKeys.leadReport(campus), queryFn: () => getLeadReport(campus), staleTime: 60_000, placeholderData: keepPreviousData });
}

export function useLeadStep() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ id, step }: { id: number; step: LeadStep }) => leadStep(id, step), onSuccess });
}

export function useAssignLeads() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ ids, counsellor }: { ids: number[]; counsellor: number | null }) => assignLeads(ids, counsellor), onSuccess });
}

/** Points change every lead's total */
export function useSaveLeadSettings() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: saveLeadSettings, onSuccess });
}

export function useAdmissionsAnalytics() {
  const campus = useCampus();
  return useQuery({ queryKey: admissionKeys.analytics(campus), queryFn: () => getAdmissionsAnalytics(campus), staleTime: 60_000, placeholderData: keepPreviousData });
}

export function useFamilyCards(campus: string, q: string, page: number, pageSize: number) {
  return useQuery({ queryKey: admissionKeys.familyCards(campus, q, page), queryFn: () => getFamilyCards(campus, q, page, pageSize), staleTime: 30_000, placeholderData: keepPreviousData });
}

export function useStages() {
  const campus = useCampus();
  return useQuery({ queryKey: admissionKeys.stages(campus), queryFn: () => getStages(campus), staleTime: 60_000, placeholderData: keepPreviousData });
}

export function useFamily(id: number) {
  return useQuery({ queryKey: admissionKeys.family(id), queryFn: () => getFamily(id), staleTime: 30_000 });
}

export function useVisits(date: string) {
  const campus = useCampus();
  return useQuery({ queryKey: admissionKeys.visits(date, campus), queryFn: () => listVisits(date, campus), staleTime: 30_000, placeholderData: keepPreviousData });
}

export function useCreateLead() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: (body: LeadInput) => createLead(body), onSuccess });
}

export function useUpdateLead() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ id, body }: { id: number; body: Partial<LeadInput> }) => updateLead(id, body), onSuccess });
}

export function useDeleteFamilies() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: async (ids: number[]) => { for (const id of ids) await deleteFamily(id); }, onSuccess });
}

export function useAddChild() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ familyId, body }: { familyId: number; body: ChildInput }) => addChild(familyId, body), onSuccess });
}

export function useAddNote() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ familyId, body, application }: { familyId: number; body: string; application: number | null }) => addNote(familyId, body, application), onSuccess });
}

export function useDeleteNote() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ familyId, noteId }: { familyId: number; noteId: number }) => deleteNote(familyId, noteId), onSuccess });
}

export function useUpdateApplication() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ id, body }: { id: number; body: { status?: string; counsellor?: number | null } }) => updateApplication(id, body), onSuccess });
}

export function useDeleteApplications() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: async (ids: number[]) => { for (const id of ids) await deleteApplication(id); }, onSuccess });
}

export function useSaveStep() {
  const onSuccess = useRefresh();
  return useMutation({
    mutationFn: ({ id, stepId, body }: { id: number; stepId: string; body: { answers?: Record<string, unknown>; submit?: boolean; skip?: boolean } }) => saveStep(id, stepId, body),
    onSuccess,
  });
}

export function useReviewDocument() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ id, docId, decision, note }: { id: number; docId: number; decision: "approve" | "reupload"; note?: string }) => reviewDocument(id, docId, decision, note), onSuccess });
}

export function useReviewPayment() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ id, payId, decision, note }: { id: number; payId: number; decision: "approve" | "reject"; note?: string }) => reviewPayment(id, payId, decision, note), onSuccess });
}

export function useDeskPayment() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ id, body }: { id: number; body: { step_id: string; method: string; reference: string } }) => deskPayment(id, body), onSuccess });
}

export function useVisitAction() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ id, action, note }: { id: number; action: VisitAction; note?: string }) => visitAction(id, action, note), onSuccess });
}

/** Every campus's academic years and grades, for the Add child form (loads when it opens, then cached) */
export function useYearsAndGrades() {
  return useQuery({
    queryKey: ["admissions", "year-grade-options"],
    queryFn: async () => {
      const [years, grades] = await Promise.all([listYears(), listGrades()]);
      return { years, grades };
    },
    staleTime: 5 * 60_000,
  });
}
