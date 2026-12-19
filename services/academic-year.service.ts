import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createYear, deleteYear, updateYear, type YearFields } from "@/api/academic-year.api";

// React Query hooks for academic years. The calls themselves are in api/academic-year.api.ts.

export const yearKeys = {
  all: ["academic-years"] as const,
};

/** After any change every year list asks again */
function useInvalidateYears() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: yearKeys.all });
}

export function useCreateYear() {
  const onSuccess = useInvalidateYears();
  return useMutation({ mutationFn: ({ campusId, year }: { campusId: string; year: YearFields }) => createYear(campusId, year), onSuccess });
}

/** Also moves the year to another campus when campusId changes */
export function useUpdateYear() {
  const onSuccess = useInvalidateYears();
  return useMutation({ mutationFn: ({ id, campusId, year }: { id: string; campusId: string; year: YearFields }) => updateYear(id, campusId, year), onSuccess });
}

/** One at a time: the first the server refuses stops it, and its message says why */
export function useDeleteYears() {
  const onSuccess = useInvalidateYears();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) await deleteYear(id);
    },
    onSuccess,
  });
}
