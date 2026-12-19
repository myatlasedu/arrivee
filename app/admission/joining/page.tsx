import type { Metadata } from "next";
import { JoiningPage } from "@/components/admissions/joining";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Joining" };

export default function Page() {
  return (
    <PageBody>
      <JoiningPage />
    </PageBody>
  );
}
