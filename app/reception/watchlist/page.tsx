import type { Metadata } from "next";
import { WatchList } from "@/components/reception/lists";
import { PageBody } from "@/components/setup/section-page";

export const metadata: Metadata = { title: "Watch list" };

export default function Page() {
  return (
    <PageBody>
      <WatchList />
    </PageBody>
  );
}
