import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createStaff, deleteStaff, updateStaff, type StaffBody } from "@/api/staff.api";
import type { Role } from "@/store/setup.store";

// React Query hooks for counsellors, gate guards and reception. The calls themselves are in api/staff.api.ts.

export const staffKeys = {
  all: ["staff"] as const,
  list: (role: Role) => ["staff", role] as const,
};

/** After any change every staff list asks again */
function useInvalidateStaff() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: staffKeys.all });
}

export function useCreateStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({ mutationFn: (body: StaffBody) => createStaff(body), onSuccess });
}

export function useUpdateStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({ mutationFn: ({ id, body }: { id: string; body: StaffBody }) => updateStaff(id, body), onSuccess });
}

/** One at a time: the first the server refuses stops it, and its message says why */
export function useDeleteStaff() {
  const onSuccess = useInvalidateStaff();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) await deleteStaff(id);
    },
    onSuccess,
  });
}
