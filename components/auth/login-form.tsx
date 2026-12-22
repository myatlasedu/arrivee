"use client";

import { FINANCE_PATH, GATE_PATH, JOURNEY_PATH, ADMISSION_PATH, RECEPTION_PATH } from "@/lib/setup-sections";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";
import { zodRule } from "@/lib/form";
import { loginSchema, type LoginInput } from "@/schemas/auth.schema";
import { getMe, signIn } from "@/services/auth.service";

const input =
  "h-14 w-full bg-transparent px-4 text-body text-fg outline-none transition-colors duration-150 placeholder:text-fg-muted hover:bg-hover focus:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:text-fg-muted";

export function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string>();
  const { register, handleSubmit, formState } = useForm<LoginInput>({
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = formState;

  const field = (name: keyof LoginInput) =>
    register(name, { validate: zodRule(loginSchema[name]), onChange: () => setServerError(undefined) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await signIn(values.email.trim().toLowerCase(), values.password);
      // Counsellors work the admissions pages, guards the gate, reception its desk, finance its fees; the admin starts at the journey builder
      const me = await getMe().catch(() => null);
      const home = { admin: JOURNEY_PATH, counsellor: ADMISSION_PATH, guard: GATE_PATH, reception: RECEPTION_PATH, finance: FINANCE_PATH }[me?.user.desk ?? "admin"];
      router.push(home);
    } catch (e) {
      setServerError((e as Error).message);
    }
  });

  // One line, whatever is missing
  const problem =
    errors.email && errors.password
      ? "Enter your email address and password"
      : (errors.email?.message ?? errors.password?.message ?? serverError);

  return (
    <form onSubmit={onSubmit} noValidate className="mt-7 flex w-full flex-col">
      <div className="overflow-hidden rounded-[1.25rem] border-[1.5px] border-line bg-surface focus-within:border-focus">
        <label htmlFor="email" className="sr-only">Email address</label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          autoFocus
          placeholder="Email address"
          disabled={isSubmitting}
          aria-invalid={!!errors.email}
          aria-describedby="login-problems"
          className={input}
          {...field("email")}
        />
        <div className="relative border-t-[1.5px] border-line">
          <label htmlFor="password" className="sr-only">Password</label>
          <input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Password"
            disabled={isSubmitting}
            aria-invalid={!!errors.password}
            aria-describedby="login-problems"
            className={`${input} pr-16`}
            {...field("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-pressed={showPassword}
            aria-controls="password"
            className="absolute top-1/2 right-2 inline-flex h-11 -translate-y-1/2 items-center rounded-pill px-3 text-small text-fg-muted transition-colors duration-150 hover:text-fg focus-visible:outline-2 focus-visible:outline-focus active:text-action-pressed"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      <p id="login-problems" role="alert" className="mt-2 min-h-5 text-small text-error">
        {problem}
      </p>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-2 inline-flex h-14 items-center justify-center gap-2 rounded-pill bg-action text-body font-semibold text-on-action shadow-raised transition-colors duration-150 hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-action-pressed disabled:cursor-wait"
      >
        {isSubmitting && <HugeiconsIcon icon={Loading03Icon} className="size-5 animate-spin" aria-hidden />}
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>

      <Link
        href="/forgot-password"
        className="mt-4 inline-flex h-11 items-center self-center rounded-pill px-3 text-small font-semibold text-fg transition-colors duration-150 hover:text-action-hover focus-visible:outline-2 focus-visible:outline-focus active:text-action-pressed"
      >
        Forgot password?
      </Link>

      <p className="mt-2 flex flex-wrap items-center justify-center text-center text-small text-fg-muted">
        New to Arrivee?
        <Link
          href="/arrivee-setup"
          className="inline-flex h-11 items-center rounded-pill px-2 font-semibold text-fg transition-colors duration-150 hover:text-action-hover focus-visible:outline-2 focus-visible:outline-focus active:text-action-pressed"
        >
          Set up your school
        </Link>
      </p>
    </form>
  );
}
