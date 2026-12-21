import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPage, http, type PageQuery } from "@/lib/http";
import { stageKey, stageLabel } from "@/services/grade.service";
import type { VisitSlot } from "@/store/setup.store";

// Times families can book to visit a campus (arrivee_visit_slot)

type SlotDto = {
  id: number; campus: number; gate: number; date: string; start_time: string; duration_minutes: number;
  capacity: number; stage: string; hosts: number[]; booked: number;
};

/** Every slot of a campus's dates at every time, with the same gate, length, places, stage and hosts */
export type SlotBatch = {
  campusId: string; gateId: string; dates: string[]; times: string[];
  minutes: number; capacity: number; stage: VisitSlot["stage"]; hostIds: string[];
};

const toSlot = (dto: SlotDto): VisitSlot => ({
  id: String(dto.id), gateId: String(dto.gate), date: dto.date, start: dto.start_time.slice(0, 5), minutes: dto.duration_minutes,
  capacity: dto.capacity, stage: dto.stage ? stageLabel(dto.stage) : "", hostIds: dto.hosts.map(String), booked: dto.booked,
});

const stageBody = (stage: VisitSlot["stage"]) => (stage ? stageKey(stage) : "");

/** From today on, each with the id of its campus */
export async function listSlots(campus?: string) {
  const { data } = await http.get<SlotDto[]>("/arrivee/visit-slots/", { params: { campus: campus || undefined } });
  return data.map((dto) => ({ campusId: String(dto.campus), slot: toSlot(dto) }));
}

/** One page of slots from today on, searched by gate or campus */
export const pageSlots = (query: PageQuery) =>
  getPage<SlotDto, { campusId: string; slot: VisitSlot }>("/arrivee/visit-slots/", query, (dto) => ({ campusId: String(dto.campus), slot: toSlot(dto) }));

/** Adds the batch; times already taken at that gate are skipped and counted */
export async function createSlots(batch: SlotBatch) {
  const { data } = await http.post<{ created: SlotDto[]; skipped: number }>("/arrivee/visit-slots/bulk/", {
    campus: Number(batch.campusId), gate: Number(batch.gateId), dates: batch.dates, times: batch.times,
    duration_minutes: batch.minutes, capacity: batch.capacity, stage: stageBody(batch.stage), hosts: batch.hostIds.map(Number),
  });
  return { created: data.created.map(toSlot), skipped: data.skipped };
}

export async function updateSlot(campusId: string, slot: VisitSlot) {
  await http.patch(`/arrivee/visit-slots/${slot.id}/`, {
    campus: Number(campusId), gate: Number(slot.gateId), date: slot.date, start_time: slot.start, duration_minutes: slot.minutes,
    capacity: slot.capacity, stage: stageBody(slot.stage), hosts: slot.hostIds.map(Number),
  });
}

/** Refused while a family is booked on it */
export async function deleteSlot(id: string) {
  await http.delete(`/arrivee/visit-slots/${id}/`);
}

/* React Query, for the counsellor's Calendar and slots. The key is the admin's list's too, so a change in one reloads the other. */

const slotsKey = ["visit-slots"] as const;

/** Every slot from today on, at one campus or all of the person's campuses */
export const useSlots = (campus: string) =>
  useQuery({ queryKey: [...slotsKey, "calendar", campus], queryFn: () => listSlots(campus), staleTime: 60_000, placeholderData: keepPreviousData });

/** Adds a slot (no id) or saves one */
export function useSaveSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ campusId, slot }: { campusId: string; slot: VisitSlot }) => {
      if (slot.id) return updateSlot(campusId, slot);
      const { skipped } = await createSlots({ ...slot, campusId, dates: [slot.date], times: [slot.start] });
      if (skipped) throw new Error("There's already a slot at this gate at that time.");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: slotsKey }),
  });
}

export function useRemoveSlot() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: deleteSlot, onSuccess: () => qc.invalidateQueries({ queryKey: slotsKey }) });
}
