import type { Metadata } from "next";
import { Builder } from "@/components/setup/builder";

export const metadata: Metadata = { title: "Journey builder" };

export default function JourneyPage() {
  return <Builder />;
}
