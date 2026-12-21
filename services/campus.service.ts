import { useQuery } from "@tanstack/react-query";
import { listCampusNames, listCampuses } from "@/api/campus.api";

// React Query hooks for campuses. The calls themselves are in api/campus.api.ts.

export const campusKeys = {
  all: ["campuses"] as const,
  options: ["campuses", "options"] as const,
  names: ["campuses", "names"] as const,
};

/** Every campus with its gates, for the campus and gate pickers. Only forms call it, so it loads when one opens. */
export function useCampusOptions() {
  return useQuery({ queryKey: campusKeys.options, queryFn: listCampuses, staleTime: 60_000 });
}

/** Each campus's id and name, for filters and pickers that don't need gates (one call, shared by the page and its drawer) */
export function useCampusNames(enabled = true) {
  // The header's campus bar reads it on every admissions page: load it once, not on every campus switch
  return useQuery({ queryKey: campusKeys.names, queryFn: listCampusNames, staleTime: 5 * 60_000, enabled });
}
