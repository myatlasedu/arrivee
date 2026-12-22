import type { Metadata } from "next";
import { EmailLogPage } from "@/components/admissions/emails-log";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Emails to families" };

export default function Page() {
  return (
    <PageBody>
      <EmailLogPage />
    </PageBody>
  );
}
