"use client";

import Link from "next/link";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { ArrowRight01Icon, LockIcon } from "@hugeicons/core-free-icons";
import { cn } from "@/lib/utils";

/*
 * Settings, Profile and Preferences: one person's own account, the same for every role (school admin,
 * counsellor, finance, guard, reception). After Keyed-frontend's staff-profile pages, on this app's tokens.
 */

/** The scrolling page under the shell's header */
export function AccountPage({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="relative min-w-0 flex-1 overflow-y-auto bg-canvas [scrollbar-width:thin]">
      <div className={cn("mx-auto flex flex-col gap-8 px-4 py-6 sm:px-8 lg:py-10", wide ? "max-w-6xl" : "max-w-4xl")}>{children}</div>
    </main>
  );
}

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <header>
      <h1 className="text-h1 font-bold tracking-tight text-fg">{title}</h1>
      {sub && <p className="mt-1 max-w-prose text-body text-fg-muted">{sub}</p>}
    </header>
  );
}

export const panel = "rounded-container border border-line bg-surface shadow-raised";

export type Row = {
  title: string;
  description?: string;
  icon: IconSvgElement;
  /** A page to open */
  href?: string;
  /** Something that opens in place, such as a dialog */
  onClick?: () => void;
  /** Not here yet: shown with a lock and the reason */
  soon?: string;
  badge?: string;
};

/** Settings rows: an icon tile, the title and a line under it, then a chevron, a badge or the lock of a row that's coming */
export function Rows({ rows, label }: { rows: Row[]; label: string }) {
  return (
    <ul aria-label={label} className={cn(panel, "overflow-hidden")}>
      {rows.map((r) => {
        const Icon = r.icon;
        const body = (
          <>
            <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-container", r.soon ? "bg-sunken text-fg-muted" : "bg-accent text-on-accent")}>
              <HugeiconsIcon icon={Icon} className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className={cn("text-body", r.soon ? "text-fg-muted" : "text-fg")}>{r.title}</span>
              {(r.soon || r.description) && <span className="truncate text-small text-fg-muted">{r.soon ?? r.description}</span>}
            </span>
            {r.soon ? (
              <HugeiconsIcon icon={LockIcon} className="size-4 shrink-0 text-fg-muted" aria-hidden />
            ) : (
              <span className="flex shrink-0 items-center gap-2">
                {r.badge && <span className="rounded-pill bg-accent-soft px-2 py-0.5 text-caption font-semibold text-accent">{r.badge}</span>}
                <HugeiconsIcon icon={ArrowRight01Icon} className="size-5 text-fg-muted transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
              </span>
            )}
          </>
        );
        const cls = "group flex min-h-16 w-full items-center gap-4 px-4 py-2 text-left sm:px-5";
        const live = "transition-colors duration-150 hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus active:bg-sunken";
        return (
          <li key={r.title} className="border-b border-line last:border-0">
            {r.soon ? (
              <div className={cn(cls, "cursor-not-allowed")} aria-disabled>{body}</div>
            ) : r.href ? (
              <Link href={r.href} className={cn(cls, live)}>{body}</Link>
            ) : (
              <button type="button" onClick={r.onClick} className={cn(cls, live)}>{body}</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export const initialsOf = (name: string) => name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

/** The person's photo, or their initials */
export function Face({ name, src, size = "md" }: { name: string; src?: string | null; size?: "md" | "lg" }) {
  const box = cn("grid shrink-0 place-items-center overflow-hidden rounded-pill bg-accent-soft font-bold text-accent ring-4 ring-accent-soft", size === "lg" ? "size-20 text-h2" : "size-16 text-h3");
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- a signed storage link
    <img src={src} alt="" className={cn(box, "object-cover")} />
  ) : (
    <span aria-hidden className={box}>{initialsOf(name)}</span>
  );
}
