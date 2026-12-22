import { BrandMark } from "@/components/auth/brand-mark";

// Shared by the setup screens

export const primary =
  "mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-action text-body font-semibold text-on-action shadow-raised transition-colors duration-150 hover:bg-action-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-action-pressed disabled:cursor-wait";

export const secondary =
  "inline-flex h-12 items-center justify-center gap-2 rounded-pill border border-line bg-surface px-6 text-body font-semibold text-fg transition-colors duration-150 hover:border-fg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-hover disabled:cursor-not-allowed disabled:text-fg-muted";

export const textButton =
  "inline-flex h-11 items-center rounded-pill px-2 font-semibold text-fg transition-colors duration-150 hover:text-action-hover focus-visible:outline-2 focus-visible:outline-focus active:text-action-pressed disabled:cursor-not-allowed disabled:font-normal disabled:text-fg-muted";

/** Borderless field that sits inside a grouped box (`fieldGroup`) */
export const fieldInput =
  "h-14 w-full bg-transparent px-4 text-body text-fg outline-none transition-colors duration-150 placeholder:text-fg-muted hover:bg-hover focus:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:text-fg-muted";

export const fieldGroup =
  "overflow-hidden rounded-container border border-line bg-surface divide-y divide-line";

export function Heading({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <BrandMark className="h-16 w-auto sm:h-20" />
      <h1 className="mt-4 text-center text-h1 font-bold tracking-tight text-balance text-fg sm:mt-6 md:text-display">
        {title}
      </h1>
      <p className="mt-2 max-w-100 text-center text-body text-fg-muted">{children}</p>
    </>
  );
}
