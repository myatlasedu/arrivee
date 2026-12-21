"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight01Icon, Building03Icon, HelpCircleIcon, Invoice01Icon, Key01Icon, Logout01Icon, Notification01Icon, PaintBoardIcon, Route01Icon, SlidersHorizontalIcon, UserIcon } from "@hugeicons/core-free-icons";
import { AccountPage, Face, PageTitle, panel, Rows, type Row } from "@/components/account/ui";
import { ChangePassword } from "@/components/account/change-password";
import { useSignOut } from "@/components/setup/shell";
import { Bone, btn } from "@/components/setup/ui";
import { accountPaths, JOURNEY_PATH, sectionPath } from "@/lib/setup-sections";
import { cn } from "@/lib/utils";
import { getProfile, PROFILE_KEY } from "@/services/account.service";

/** Settings, the same for every role: who you are (opens Profile), what you run, your account, and sign out */
export function Settings() {
  const pathname = usePathname();
  const paths = accountPaths(pathname);
  const { data: me, isLoading, error, refetch } = useQuery({ queryKey: PROFILE_KEY, queryFn: getProfile, staleTime: 5 * 60_000 });
  const { leave, leaving } = useSignOut();
  const [password, setPassword] = useState(false);
  const name = me?.name || me?.email || "";
  const salutation = me?.personal.salutation;
  // The school's set-up is the admin's; other roles see their account only
  const admin = !!me?.role.toLowerCase().includes("admin");
  const chips = [me?.work.employee_id && `Staff ID ${me.work.employee_id}`, me?.school].filter((c): c is string => !!c);

  const setup: Row[] = [
    { title: "Journey builder", description: "The steps every family goes through.", icon: Route01Icon, href: JOURNEY_PATH },
    { title: "Campuses and gates", description: "Where families visit and apply.", icon: Building03Icon, href: sectionPath("campuses") },
    { title: "Fees", description: "Registration and admission fee plans.", icon: Invoice01Icon, href: sectionPath("fees") },
    { title: "Branding and portal", description: "Logo, colours and the families' portal link.", icon: PaintBoardIcon, href: sectionPath("branding") },
  ];
  const account: Row[] = [
    { title: "Notifications", icon: Notification01Icon, soon: "Arrivals, receipts and decisions. Coming soon." },
    { title: "Profile", description: "Your name, phone number and other personal details.", icon: UserIcon, href: paths.profile },
    { title: "Preferences", description: "Light or dark, and your accent colour.", icon: SlidersHorizontalIcon, href: paths.preferences },
    { title: "Change password", description: "We email you a code first.", icon: Key01Icon, onClick: () => setPassword(true) },
    { title: "Support", icon: HelpCircleIcon, soon: "Help with Arrivee. Coming soon." },
  ];

  return (
    <AccountPage>
      <PageTitle title="Settings" />

      {/* Who you are: opens Profile */}
      <Link href={paths.profile} aria-label="Open your profile"
        className={cn(panel, "group flex items-center gap-6 p-6 transition-colors duration-150 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:gap-8")}>
        <Face name={name} src={me?.photo_url} size="lg" />
        <div className="min-w-0 flex-1">
          {isLoading ? (
            <div className="flex flex-col gap-2" aria-busy aria-label="Loading your profile">
              <Bone className="h-5 w-48" />
              <Bone className="h-4 w-64" />
            </div>
          ) : me ? (
            <>
              <h2 className="truncate text-h2 font-bold tracking-tight text-fg">{salutation ? `${salutation} ` : ""}{name}</h2>
              <p className="mt-1 truncate text-body text-fg-muted">{[me.work.designation || me.role, me.campus?.trim()].filter(Boolean).join(", ")}</p>
              {me.name && <p className="truncate text-small text-fg-muted">{me.email}</p>}
              {chips.length > 0 && (
                <span className="mt-4 flex flex-wrap gap-2">
                  {chips.map((c) => <span key={c} className="rounded-pill bg-accent-soft px-3 py-1 text-small font-semibold text-accent">{c}</span>)}
                </span>
              )}
            </>
          ) : (
            <p className="text-body text-fg-muted">
              {error ? `Your profile didn't load: ${error.message.replace(/\.$/, "")}.` : "Your profile didn't load."}{" "}
              <button type="button" className="font-semibold text-accent underline underline-offset-4" onClick={(e) => { e.preventDefault(); void refetch(); }}>Try again</button>
            </p>
          )}
        </div>
        <HugeiconsIcon icon={ArrowRight01Icon} className="size-6 shrink-0 text-fg-muted transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
      </Link>

      {admin && (
        <section className="flex flex-col gap-3">
          <h2 className="text-h2 font-bold tracking-tight text-fg">Your school&apos;s set-up</h2>
          <Rows rows={setup} label="Your school's set-up" />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-h2 font-bold tracking-tight text-fg">Account</h2>
        <Rows rows={account} label="Account" />
      </section>

      <div>
        <button type="button" onClick={() => void leave()} disabled={leaving} className={cn(btn, "h-12 px-6 text-error hover:border-error")}>
          <HugeiconsIcon icon={Logout01Icon} className="size-5" aria-hidden />
          {leaving ? "Signing out…" : "Sign out"}
        </button>
      </div>

      {password && <ChangePassword onClose={() => setPassword(false)} />}
    </AccountPage>
  );
}
