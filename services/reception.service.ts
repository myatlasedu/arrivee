import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  alertHost, collectDelivery, createEnquiry, getAnalytics, markMet, openSlots, removeDelivery, removeWatch, reschedule, saveDelivery, saveWatch,
  type DeliveryInput, type EnquiryInput, type WatchInput,
} from "@/api/reception.api";
import { useDeskRefresh } from "@/services/gate.service";

// React Query hooks for what only reception does. The calls are in api/reception.api.ts.

export const receptionKeys = {
  slots: (campus: number) => ["reception", "slots", campus] as const,
  analytics: (from: string, to: string) => ["reception", "analytics", from, to] as const,
  watch: ["reception", "watchlist"] as const,
  deliveries: ["reception", "deliveries"] as const,
};

export function useMarkMet() {
  const onSuccess = useDeskRefresh();
  return useMutation({ mutationFn: (id: number) => markMet(id), onSuccess });
}

export function useAlertHost() {
  const onSuccess = useDeskRefresh();
  return useMutation({ mutationFn: (id: number) => alertHost(id), onSuccess });
}

/** Open slots to move a booked visit to: loaded only while the move drawer is open */
export function useOpenSlots(campus: number, enabled: boolean) {
  return useQuery({ queryKey: receptionKeys.slots(campus), queryFn: () => openSlots(campus), enabled, staleTime: 30_000 });
}

export function useReschedule() {
  const onSuccess = useDeskRefresh();
  return useMutation({ mutationFn: ({ id, slot }: { id: number; slot: number }) => reschedule(id, slot), onSuccess });
}

export function useCreateEnquiry() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: (body: EnquiryInput) => createEnquiry(body), onSuccess: () => qc.invalidateQueries({ queryKey: ["admissions"] }) });
}

export function useAnalytics(from: string, to: string) {
  return useQuery({ queryKey: receptionKeys.analytics(from, to), queryFn: () => getAnalytics(from, to), staleTime: 60_000, enabled: !!from && !!to && from <= to });
}

function useInvalidate(key: readonly string[]) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: key });
}

export function useSaveWatch() {
  const onSuccess = useInvalidate(receptionKeys.watch);
  const refresh = useDeskRefresh();
  return useMutation({ mutationFn: ({ body, id }: { body: WatchInput; id?: number }) => saveWatch(body, id), onSuccess: () => Promise.all([onSuccess(), refresh()]) });
}

export function useRemoveWatch() {
  const onSuccess = useInvalidate(receptionKeys.watch);
  return useMutation({ mutationFn: (id: number) => removeWatch(id), onSuccess });
}

export function useSaveDelivery() {
  const onSuccess = useInvalidate(receptionKeys.deliveries);
  return useMutation({ mutationFn: ({ body, id }: { body: DeliveryInput; id?: number }) => saveDelivery(body, id), onSuccess });
}

export function useCollectDelivery() {
  const onSuccess = useInvalidate(receptionKeys.deliveries);
  return useMutation({ mutationFn: ({ id, by }: { id: number; by: string }) => collectDelivery(id, by), onSuccess });
}

export function useRemoveDelivery() {
  const onSuccess = useInvalidate(receptionKeys.deliveries);
  return useMutation({ mutationFn: (id: number) => removeDelivery(id), onSuccess });
}
