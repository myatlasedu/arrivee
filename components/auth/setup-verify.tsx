"use client";

import { JOURNEY_PATH } from "@/lib/setup-sections";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { OTPInput, REGEXP_ONLY_DIGITS } from "input-otp";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";
import { SchoolSetup } from "@/components/auth/school-setup";
import { Back, fieldInput, Heading, primary, textButton } from "@/components/auth/ui";
import { zodRule } from "@/lib/form";
import { cn } from "@/lib/utils";
import { loginSchema } from "@/schemas/auth.schema";
import { sendCode, verifyCode } from "@/services/auth.service";

const CODE_LENGTH = 6;
// The backend allows one code a minute per email
const RESEND_AFTER = 60;

export function SetupVerify() {
  const [contact, setContact] = useState<string>();
  // Proof from the backend that the email is verified; the school step sends it back
  const [setupToken, setSetupToken] = useState<string>();
  if (setupToken) return <SchoolSetup setupToken={setupToken} />;
  return contact ? (
    <CodeStep contact={contact} onChange={() => setContact(undefined)} onVerified={setSetupToken} />
  ) : (
    <ContactStep onSent={setContact} />
  );
}

function ContactStep({ onSent }: { onSent: (contact: string) => void }) {
  const [serverError, setServerError] = useState<string>();
  const { register, handleSubmit, formState } = useForm<{ contact: string }>({
    defaultValues: { contact: "" },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async ({ contact }) => {
    const value = contact.trim().toLowerCase();
    try {
      await sendCode(value);
      onSent(value);
    } catch (e) {
      setServerError((e as Error).message);
    }
  });

  return (
    <>
      <Back href="/login" />
      <Heading title="Set up your school">
        Enter your work email. We&apos;ll send a code to confirm it&apos;s you.
      </Heading>

      <form onSubmit={onSubmit} noValidate className="mt-7 flex w-full flex-col">
        <div className="overflow-hidden rounded-container border border-line bg-surface">
          <label htmlFor="contact" className="sr-only">Work email</label>
          <input
            id="contact"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoFocus
            placeholder="Work email"
            disabled={isSubmitting}
            aria-invalid={!!errors.contact}
            aria-describedby="contact-problem"
            className={fieldInput}
            {...register("contact", {
              validate: zodRule(loginSchema.email),
              onChange: () => setServerError(undefined),
            })}
          />
        </div>

        <p id="contact-problem" role="alert" className="mt-2 min-h-5 text-small text-error">
          {errors.contact?.message ?? serverError}
        </p>

        <button type="submit" disabled={isSubmitting} className={cn(primary, "mt-4")}>
          {isSubmitting && <HugeiconsIcon icon={Loading03Icon} className="size-5 animate-spin" aria-hidden />}
          {isSubmitting ? "Sending code…" : "Send code"}
        </button>

        <p className="mt-4 flex flex-wrap items-center justify-center text-small text-fg-muted">
          Already set up?
          <Link href="/login" className={textButton}>Sign in</Link>
        </p>
      </form>
    </>
  );
}

function CodeStep({
  contact,
  onChange,
  onVerified,
}: {
  contact: string;
  onChange: () => void;
  onVerified: (setupToken: string) => void;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useState(RESEND_AFTER);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (value = code) => {
    if (value.length < CODE_LENGTH) {
      setError(`Enter all ${CODE_LENGTH} digits of the code`);
      return;
    }
    setVerifying(true);
    try {
      const result = await verifyCode(contact, value);
      if (result.status === "verified") return onVerified(result.setup_token);
      // School already set up: the backend signed them in, and the set-up page loads the school
      router.push(JOURNEY_PATH);
    } catch (e) {
      setError((e as Error).message);
      setVerifying(false);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      await sendCode(contact);
      setError(undefined);
      setWait(RESEND_AFTER);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setResending(false);
    }
  };

  return (
    <>
      <Heading title="Enter your code">
        We sent a {CODE_LENGTH}-digit code to{" "}
        <span className="font-semibold text-fg">{contact}</span>.
      </Heading>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          verify();
        }}
        noValidate
        className="mt-7 flex w-full flex-col"
      >
        <label htmlFor="code" className="sr-only">{CODE_LENGTH}-digit code</label>
        <OTPInput
          id="code"
          maxLength={CODE_LENGTH}
          pattern={REGEXP_ONLY_DIGITS}
          value={code}
          onChange={(v) => {
            setCode(v);
            setError(undefined);
          }}
          onComplete={verify}
          autoFocus
          disabled={verifying}
          aria-invalid={!!error}
          aria-describedby="code-problem"
          containerClassName="flex justify-between gap-1 sm:gap-2 has-disabled:opacity-60"
          // The extra 40px it adds for password-manager badges overflows small phones
          pushPasswordManagerStrategy="none"
          render={({ slots }) => (
            <>
              {slots.map((slot, i) => (
                <div
                  key={i}
                  className={cn(
                    "relative flex aspect-square max-w-14 min-w-11 flex-1 items-center justify-center rounded-container border bg-surface text-h2 font-semibold text-fg transition-colors duration-150",
                    error ? "border-error" : "border-line",
                    slot.isActive && "outline-2 outline-focus",
                  )}
                >
                  {slot.char}
                  {slot.hasFakeCaret && (
                    <span aria-hidden className="h-6 w-0.5 animate-pulse bg-fg motion-reduce:animate-none" />
                  )}
                </div>
              ))}
            </>
          )}
        />

        <p id="code-problem" role="alert" className="mt-2 min-h-5 text-small text-error">
          {error}
        </p>

        <button type="submit" disabled={verifying} className={cn(primary, "mt-4")}>
          {verifying && <HugeiconsIcon icon={Loading03Icon} className="size-5 animate-spin" aria-hidden />}
          {verifying ? "Verifying…" : "Verify"}
        </button>

        <div className="mt-4 flex flex-col items-center text-small text-fg-muted">
          <p className="flex flex-wrap items-center justify-center">
            Didn&apos;t get it?
            <button type="button" onClick={resend} disabled={wait > 0 || resending} className={textButton}>
              {resending ? "Sending…" : wait > 0 ? `Resend in 0:${String(wait).padStart(2, "0")}` : "Resend code"}
            </button>
          </p>
          <button type="button" onClick={onChange} className={textButton}>
            Use a different email
          </button>
        </div>
      </form>
    </>
  );
}
