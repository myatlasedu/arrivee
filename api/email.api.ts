import { getPage, http, type PageQuery } from "@/lib/http";
import type { Brand, EmailTemplate } from "@/lib/email";

// Emails to families (keyed-backend arrivee): the school's templates and email branding (email-setup/), and every email
// that was sent, failed, is waiting or wasn't sent (emails/). The backend sends them; this app edits and reads.

type TemplateDto = Omit<EmailTemplate, "id"> & { id: number | string; step_id: string; order: number };
type BrandDto = { portal: string; accent: string; button: string; phone: string; website: string; tagline: string; from_name: string; reply_to: string };

/** A template as the store holds it: the server's id as text, and the step it belongs to ("lead": the enquiry) */
export type StepTemplate = EmailTemplate & { stepId: string };

const toTemplate = ({ step_id, ...t }: TemplateDto): StepTemplate => {
  const { order, ...rest } = t;
  void order; // the list comes in order already
  return { ...rest, id: String(t.id), stepId: step_id };
};
const toBrand = (b: BrandDto): Brand => ({
  portal: b.portal, accent: b.accent, button: b.button, phone: b.phone, website: b.website, tagline: b.tagline, fromName: b.from_name, replyTo: b.reply_to,
});

export async function getEmailSetup() {
  const { data } = await http.get<{ templates: TemplateDto[]; brand: BrandDto }>("/arrivee/email-setup/");
  return { templates: data.templates.map(toTemplate), brand: toBrand(data.brand) };
}

/** Saves every template (ones not sent are taken off) and the branding; answers with what the server now has */
export async function saveEmailSetup(templates: StepTemplate[], brand: Brand) {
  const body = {
    // A new template's id is made up here: the server gives it a real one
    templates: templates.map(({ id, stepId, ...t }, order) => ({ ...t, id: /^\d+$/.test(id) ? Number(id) : undefined, step_id: stepId, order })),
    brand: { portal: brand.portal, accent: brand.accent, button: brand.button, phone: brand.phone, website: brand.website, tagline: brand.tagline, from_name: brand.fromName, reply_to: brand.replyTo },
  };
  const { data } = await http.put<{ templates: TemplateDto[]; brand: BrandDto }>("/arrivee/email-setup/", body);
  return { templates: data.templates.map(toTemplate), brand: toBrand(data.brand) };
}

export type EmailStatus = "queued" | "sent" | "failed" | "cancelled";
export type SentEmail = {
  id: number; family: number; family_name: string; application: number | null; child_name: string; step: string; template: number | null;
  trigger: string; trigger_label: string; to: string; subject: string; status: EmailStatus; status_label: string; error: string; attempts: number;
  send_at: string; sent_at: string | null; updated_at: string; sent_by: string; html?: string;
};

/** One page of the email log; filters: status, family, application */
export const pageEmails = (query: PageQuery) => getPage<SentEmail, SentEmail>("/arrivee/emails/", query, (e) => e);

export async function listFamilyEmails(family: number) {
  const { data } = await http.get<SentEmail[]>("/arrivee/emails/", { params: { family } });
  return data;
}

/** The email as it went, with its html */
export async function getEmail(id: number) {
  const { data } = await http.get<SentEmail>(`/arrivee/emails/${id}/`);
  return data;
}

/** The team sends one template now (to the family, about one child) */
export async function sendEmail(family: number, template: string, application?: number) {
  const { data } = await http.post<SentEmail>("/arrivee/emails/", { family, template: Number(template), application });
  return data;
}

export async function resendEmail(id: number) {
  const { data } = await http.post<SentEmail>(`/arrivee/emails/${id}/resend/`);
  return data;
}
