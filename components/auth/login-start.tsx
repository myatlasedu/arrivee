"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { ArrowRight02Icon, Building03Icon, UserIcon } from "@hugeicons/core-free-icons";
import { LoginForm } from "@/components/auth/login-form";
import { Back, Heading } from "@/components/auth/ui";
import { cn } from "@/lib/utils";

/*
 * The sign-in page, after Downloads/Arrivee-Login.html: "Welcome to Arrivee" with two ways in, then the sign-in form.
 * Which one shows lives in the address (#sign-in), so Back and a shared link land on the same screen.
 */

const onHash = (cb: () => void) => { window.addEventListener("hashchange", cb); return () => window.removeEventListener("hashchange", cb); };
const useSignInShown = () => useSyncExternalStore(onHash, () => window.location.hash === "#sign-in", () => false);
/** Shows a screen and keeps it in the address (pushState fires no hashchange, so tell the page) */
const go = (hash: string) => {
  history.pushState(null, "", hash || window.location.pathname);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
};

/** One of the two ways in: a coloured tile, a small line and the big one, and an arrow */
function Door({ tone, icon, small, big, ...to }: { tone: "orange" | "blue"; icon: IconSvgElement; small: string; big: string } & ({ href: string } | { onClick: () => void })) {
  const cls = cn(
    "group flex w-full items-center gap-4 rounded-[1.5rem] border-[1.5px] border-line bg-surface py-4 pr-4 pl-4 text-left transition-[border-color,box-shadow,translate] duration-150 hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:gap-5 sm:py-5 sm:pr-5 sm:pl-6 motion-reduce:hover:translate-y-0",
    tone === "orange" ? "hover:border-login-orange hover:shadow-[0_14px_34px_-6px_color-mix(in_oklab,var(--login-orange)_30%,transparent)]" : "hover:border-login-blue hover:shadow-[0_14px_34px_-6px_color-mix(in_oklab,var(--login-blue)_30%,transparent)]",
  );
  const tile = tone === "orange" ? "bg-login-orange shadow-[0_10px_22px_-4px_color-mix(in_oklab,var(--login-orange)_45%,transparent)]" : "bg-login-blue shadow-[0_10px_22px_-4px_color-mix(in_oklab,var(--login-blue)_45%,transparent)]";
  const body = (
    <>
      <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-[1.125rem] text-on-brand sm:size-14", tile)}><HugeiconsIcon icon={icon} strokeWidth={2} className="size-7" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-small font-medium text-fg-muted">{small}</span>
        <span className="block text-h3 leading-tight font-bold tracking-tight text-fg sm:text-[1.4375rem]">{big}</span>
      </span>
      <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-login-soft text-fg transition-colors duration-150 group-hover:text-on-brand", tone === "orange" ? "group-hover:bg-login-orange" : "group-hover:bg-login-blue")}>
        <HugeiconsIcon icon={ArrowRight02Icon} strokeWidth={2} className="size-5" />
      </span>
    </>
  );
  return "href" in to ? <Link href={to.href} className={cls}>{body}</Link> : <button type="button" onClick={to.onClick} className={cls}>{body}</button>;
}

export function LoginStart() {
  const signIn = useSignInShown();
  useEffect(() => { document.title = signIn ? "Sign in · Arrivee" : "Welcome · Arrivee"; }, [signIn]);

  if (signIn)
    return (
      <div className="flex flex-col motion-safe:animate-arrive">
        <Back onClick={() => go("")} />
        <Heading title="Sign in to Arrivee" />
        <LoginForm />
      </div>
    );

  return (
    <div className="flex flex-col motion-safe:animate-arrive">
      <Heading title="Welcome to Arrivee">Choose where to begin.</Heading>
      <div className="mt-8 grid gap-3.5">
        <Door tone="orange" icon={Building03Icon} small="New here?" big="Set up your school" href="/arrivee-setup" />
        <Door tone="blue" icon={UserIcon} small="Already with Arrivee?" big="Sign in" onClick={() => go("#sign-in")} />
      </div>
    </div>
  );
}
