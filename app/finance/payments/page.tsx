import type { Metadata } from "next";
import { Suspense } from "react";
import { PaymentsPage } from "@/components/finance/payments";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Payments" };

export default function Page() {
  return (
    <PageBody>
      {/* It reads ?status= from the address */}
      <Suspense><PaymentsPage /></Suspense>
    </PageBody>
  );
}
