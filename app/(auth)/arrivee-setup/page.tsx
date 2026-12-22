import type { Metadata } from "next";
import { SetupVerify } from "@/components/auth/setup-verify";

export const metadata: Metadata = { title: "Set up your account" };

export default function ArriveeSetupPage() {
  // The set-up screens act in orange, as the design
  return <div className="theme-login-setup contents"><SetupVerify /></div>;
}
