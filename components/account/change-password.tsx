"use client";

import { useEffect, useRef, useState } from "react";
import { OTPInput, REGEXP_ONLY_DIGITS } from "input-otp";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, CheckmarkCircle02Icon, Key01Icon, ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";
import { btn, btnSolid, control, iconBtn } from "@/components/setup/ui";
import { cn } from "@/lib/utils";
import { requestPasswordCode, setNewPassword, verifyPasswordCode } from "@/services/account.service";

type Stage = { at: "start" } | { at: "code"; sentTo: string } | { at: "password"; token: string } | { at: "done" };

// keyed-backend common ChangePasswordConfirmAPIView's rules, checked here first so the message comes at once
const RULES: [RegExp, string][] = [[/.{8,}/, "At least 8 characters"], [/[A-Z]/, "One capital letter"], [/\d/, "One number"]];

/** Change password, for every role: email a code, enter it, then the new password twice */
export function ChangePassword({ onClose }: { onClose: () => void }) {
  const [stage, setStage] = useState<Stage>({ at: "start" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [code, setCode] = useState("");
  const [pw, setPw] = useState({ next: "", again: "" });
  const [show, setShow] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    box.current?.querySelector<HTMLElement>("button, input")?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, stage.at]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(undefined);
    try {
      await work();
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const send = () => run(async () => setStage({ at: "code", sentTo: await requestPasswordCode() }));
  const check = (otp = code) => otp.length === 6 && run(async () => setStage({ at: "password", token: await verifyPasswordCode(otp) }));
  const unmet = RULES.filter(([re]) => !re.test(pw.next)).map(([, text]) => text);
  const save = (token: string) => {
    if (unmet.length) return setProblem(`The password needs: ${unmet.join(", ").toLowerCase()}.`);
    if (pw.next !== pw.again) return setProblem("The two passwords don't match. Type the new one again.");
    void run(async () => {
      await setNewPassword(token, pw.next, pw.again);
      setStage({ at: "done" });
    });
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-canvas/70 backdrop-blur-xs" />
      <div ref={box} role="dialog" aria-modal aria-labelledby="pw-title" className="relative w-full max-w-md rounded-container border border-line bg-surface p-6 shadow-float sm:p-8">
        <button type="button" onClick={onClose} aria-label="Close" className={cn(iconBtn, "absolute top-2 right-2")}>
          <HugeiconsIcon icon={Cancel01Icon} className="size-5" aria-hidden />
        </button>
        <span aria-hidden className="grid size-12 place-items-center rounded-container bg-accent-soft text-accent">
          {stage.at === "done" ? <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-6" /> : <HugeiconsIcon icon={Key01Icon} className="size-6" />}
        </span>
        <h2 id="pw-title" className="mt-4 text-h2 font-bold tracking-tight text-fg">{stage.at === "done" ? "Password changed" : "Change password"}</h2>

        {stage.at === "start" && (
          <>
            <p className="mt-2 text-body text-fg-muted">We&apos;ll email a 6-digit code to the address you sign in with, to check it&apos;s you.</p>
            <button type="button" onClick={() => void send()} disabled={busy} className={cn(btnSolid, "mt-6 w-full disabled:cursor-wait")}>
              {busy ? "Sending the code…" : "Email me a code"}
            </button>
          </>
        )}

        {stage.at === "code" && (
          <form onSubmit={(e) => { e.preventDefault(); void check(); }}>
            <p className="mt-2 text-body text-fg-muted">We sent a code to {stage.sentTo}. It works for 10 minutes.</p>
            <label htmlFor="pw-code" className="mt-6 block text-small font-semibold text-fg">Code</label>
            <OTPInput id="pw-code" maxLength={6} pattern={REGEXP_ONLY_DIGITS} value={code} disabled={busy} pushPasswordManagerStrategy="none"
              onChange={(v) => { setCode(v); setProblem(undefined); }} onComplete={(v) => void check(v)} aria-invalid={!!problem} aria-describedby="pw-problem"
              containerClassName="mt-2 flex justify-between gap-2 has-disabled:opacity-60"
              render={({ slots }) => (
                <>
                  {slots.map((slot, i) => (
                    <div key={i} className={cn("relative flex aspect-square min-w-11 flex-1 items-center justify-center rounded-container border bg-surface text-h2 font-semibold text-fg",
                      problem ? "border-error" : "border-line", slot.isActive && "outline-2 outline-focus")}>
                      {slot.char}
                      {slot.hasFakeCaret && <span aria-hidden className="h-6 w-0.5 animate-pulse bg-fg motion-reduce:animate-none" />}
                    </div>
                  ))}
                </>
              )} />
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="submit" disabled={busy || code.length !== 6} className={cn(btnSolid, "flex-1 disabled:cursor-wait")}>{busy ? "Checking…" : "Continue"}</button>
              <button type="button" onClick={() => { setCode(""); void send(); }} disabled={busy} className={btn}>Send a new code</button>
            </div>
          </form>
        )}

        {stage.at === "password" && (
          <form onSubmit={(e) => { e.preventDefault(); save(stage.token); }} noValidate>
            <p className="mt-2 text-body text-fg-muted">Choose a new password. You&apos;ll use it the next time you sign in.</p>
            {(["next", "again"] as const).map((k) => (
              <div key={k} className="mt-4">
                <label htmlFor={`pw-${k}`} className="block text-small font-semibold text-fg">{k === "next" ? "New password" : "Type it again"}</label>
                <div className="relative mt-2">
                  <input id={`pw-${k}`} type={show ? "text" : "password"} autoComplete="new-password" value={pw[k]}
                    onChange={(e) => { setPw({ ...pw, [k]: e.target.value }); setProblem(undefined); }} className={cn(control, "pr-12")} aria-describedby="pw-rules pw-problem" />
                  {k === "next" && (
                    <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide the password" : "Show the password"} className={cn(iconBtn, "absolute top-0 right-0")}>
                      {show ? <HugeiconsIcon icon={ViewOffSlashIcon} className="size-4" aria-hidden /> : <HugeiconsIcon icon={ViewIcon} className="size-4" aria-hidden />}
                    </button>
                  )}
                </div>
              </div>
            ))}
            <ul id="pw-rules" className="mt-3 flex flex-wrap gap-2">
              {RULES.map(([re, text]) => {
                const ok = re.test(pw.next);
                return <li key={text} className={cn("rounded-pill px-2.5 py-0.5 text-caption font-semibold", ok ? "bg-success-soft text-success" : "bg-sunken text-fg-muted")}>{text}</li>;
              })}
            </ul>
            <button type="submit" disabled={busy} className={cn(btnSolid, "mt-6 w-full disabled:cursor-wait")}>{busy ? "Saving…" : "Change password"}</button>
          </form>
        )}

        {stage.at === "done" && (
          <>
            <p className="mt-2 text-body text-fg-muted">Use your new password the next time you sign in.</p>
            <button type="button" onClick={onClose} className={cn(btnSolid, "mt-6 w-full")}>Done</button>
          </>
        )}

        <p id="pw-problem" role="alert" className="mt-3 min-h-5 text-small text-error">{problem}</p>
      </div>
    </div>
  );
}
