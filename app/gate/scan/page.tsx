import type { Metadata } from "next";
import { ScanPass } from "@/components/gate/scan";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Scan a pass" };

export default function Page() {
  return (
    <PageBody>
      <ScanPass />
    </PageBody>
  );
}
