import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";

// Shared by the setup screens

export const primary =
  "mt-6 inline-flex h-14 w-full items-center justify-center gap-2 rounded-pill bg-action text-body font-semibold text-on-action shadow-raised transition-colors duration-150 hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-action-pressed disabled:cursor-wait";

export const secondary =
  "inline-flex h-12 items-center justify-center gap-2 rounded-pill border border-line bg-surface px-6 text-body font-semibold text-fg transition-colors duration-150 hover:border-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-hover disabled:cursor-not-allowed disabled:text-fg-muted";

export const textButton =
  "inline-flex h-11 items-center rounded-pill px-2 font-semibold text-fg transition-colors duration-150 hover:text-action-hover focus-visible:outline-2 focus-visible:outline-focus active:text-action-pressed disabled:cursor-not-allowed disabled:font-normal disabled:text-fg-muted";

/** Borderless field that sits inside a grouped box (`fieldGroup`) */
export const fieldInput =
  "h-14 w-full bg-transparent px-4 text-body text-fg outline-none transition-colors duration-150 placeholder:text-fg-muted hover:bg-hover focus:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:text-fg-muted";

export const fieldGroup =
  "overflow-hidden rounded-container border border-line bg-surface divide-y divide-line";

/** A screen's title and the line under it, left-aligned as the sign-in design */
export function Heading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <>
      <h1 className="text-h1 font-bold tracking-tight text-balance text-fg md:text-[2.875rem] md:leading-tight">{title}</h1>
      {children && <p className="mt-3 max-w-[26em] text-body text-fg-muted">{children}</p>}
    </>
  );
}

const backClass = "mb-4 -ml-1 inline-flex h-9 items-center gap-1.5 self-start rounded-container pr-2.5 pl-1 text-small font-semibold text-fg-muted transition-colors duration-150 hover:text-fg focus-visible:outline-2 focus-visible:outline-focus";

/** Back to the screen before: a link, or a step back within the screen */
export function Back({ href, onClick }: { href?: string; onClick?: () => void }) {
  const body = <><HugeiconsIcon icon={ArrowLeft01Icon} className="size-4.5" aria-hidden />Back</>;
  return href ? <Link href={href} className={backClass}>{body}</Link> : <button type="button" onClick={onClick} className={backClass}>{body}</button>;
}
