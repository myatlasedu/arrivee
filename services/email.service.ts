import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getEmail, getEmailSetup, listFamilyEmails, resendEmail, sendEmail } from "@/api/email.api";

// React Query hooks for the email log and sending. The Emails set-up page loads templates into the builder's store instead.

export const emailKeys = {
  all: ["emails"] as const,
  family: (id: number) => ["emails", "family", id] as const,
  one: (id: number) => ["emails", "one", id] as const,
  templates: ["emails", "templates"] as const,
};

export const useFamilyEmails = (family: number) =>
  useQuery({ queryKey: emailKeys.family(family), queryFn: () => listFamilyEmails(family), staleTime: 15_000, refetchInterval: 30_000, placeholderData: keepPreviousData });

export const useEmail = (id: number | null) => useQuery({ queryKey: emailKeys.one(id ?? 0), queryFn: () => getEmail(id!), enabled: id !== null, staleTime: 60_000 });

/** The templates the team can send from the family file (loads when the picker opens) */
export const useEmailTemplates = (enabled: boolean) =>
  useQuery({ queryKey: emailKeys.templates, queryFn: async () => (await getEmailSetup()).templates, enabled, staleTime: 5 * 60_000 });

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: emailKeys.all });
}

export function useSendEmail() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: ({ family, template, application }: { family: number; template: string; application?: number }) => sendEmail(family, template, application), onSuccess });
}

export function useResendEmail() {
  const onSuccess = useRefresh();
  return useMutation({ mutationFn: resendEmail, onSuccess });
}
