import type { Metadata } from "next";
import { LoginStart } from "@/components/auth/login-start";

export const metadata: Metadata = { title: "Welcome" };

export default function LoginPage() {
  return <LoginStart />;
}
