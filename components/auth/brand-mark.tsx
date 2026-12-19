import { cn } from "@/lib/utils";

/** Arrivee mark: navy disc, red half ring, open "A" */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("shrink-0", className)}>
      <circle cx="24" cy="24" r="24" className="fill-brand" />
      <path d="M24 0a24 24 0 0 1 0 48v-7a17 17 0 0 0 0-34z" className="fill-brand-accent" />
      <path d="M24 13 33.5 35h-5.2L24 24.6 19.7 35h-5.2z" className="fill-on-brand" />
    </svg>
  );
}
