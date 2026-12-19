import type { Metadata } from "next";
import { SetupVerify } from "@/components/auth/setup-verify";

export const metadata: Metadata = { title: "Set up your account" };

export default function ArriveeSetupPage() {
  return <SetupVerify />;
}
