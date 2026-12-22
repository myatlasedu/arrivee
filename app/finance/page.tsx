import type { Metadata } from "next";
import { FinanceHome } from "@/components/finance/home";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Finance" };

export default function Page() {
  return (
    <PageBody>
      <FinanceHome />
    </PageBody>
  );
}
