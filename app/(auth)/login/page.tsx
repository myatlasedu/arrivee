import type { Metadata } from "next";
import { BrandMark } from "@/components/auth/brand-mark";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <BrandMark className="h-16 w-auto sm:h-20" />
      <h1 className="mt-4 text-center text-h1 font-bold text-balance sm:mt-6 tracking-tight text-fg md:text-display">
        Sign in to Arrivee
      </h1>
      <LoginForm />
    </>
  );
}
