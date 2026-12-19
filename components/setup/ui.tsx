"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Image01Icon } from "@hugeicons/core-free-icons";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const noop = () => () => {};
/** False on the server and first client render, so stored set-up never mismatches the HTML */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);

export function Bone({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-container bg-hover motion-reduce:animate-none", className)} />;
}

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Buttons by intent. One `solid` per view. */
export const btn = cn(
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-pill border border-line bg-surface px-4 text-small font-semibold whitespace-nowrap text-fg transition-colors duration-150 hover:border-fg-muted hover:bg-hover active:bg-sunken disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-line disabled:hover:bg-surface",
  focus,
);
export const btnSolid = cn(
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-pill bg-action px-4 text-small font-semibold whitespace-nowrap text-on-action transition-colors duration-150 hover:bg-action-hover active:bg-action-pressed disabled:cursor-not-allowed disabled:opacity-60",
  focus,
);
export const btnDanger = cn(
  "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-pill border border-line px-4 text-small font-semibold whitespace-nowrap text-error transition-colors duration-150 hover:border-error active:bg-hover",
  focus,
);
export const btnGhost = cn(
  "inline-flex h-11 shrink-0 items-center gap-2 rounded-pill px-3 text-small text-fg-muted transition-colors duration-150 hover:bg-hover hover:text-fg active:bg-sunken disabled:cursor-not-allowed disabled:opacity-60",
  focus,
);
export const iconBtn = cn(
  "grid size-11 shrink-0 place-items-center rounded-pill text-fg-muted transition-colors duration-150 hover:bg-hover hover:text-fg active:bg-sunken disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent",
  focus,
);

/** Inputs in the drawers, native ones too (date, select): the same look as components/ui/input (a border; focus colours it, no ring) */
export const control =
  "h-9 w-full min-w-0 rounded-3xl border border-input bg-background px-3 text-sm text-foreground outline-none transition-[color,border-color,background-color] duration-150 placeholder:text-muted-foreground focus-visible:border-ring aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-50";

/** Text that edits in place and looks like the text it edits */
export const inline =
  "w-full rounded-thumb border border-transparent bg-transparent outline-none transition-colors duration-150 hover:border-line focus-visible:border-accent";

const tagTones = {
  neutral: "border-line text-fg-muted",
  accent: "border-accent text-accent",
  warn: "border-warn text-warn",
  success: "border-success text-success",
};
export function Tag({ tone = "neutral", children, className }: { tone?: keyof typeof tagTones; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 shrink-0 items-center gap-1 rounded-pill border px-2 text-caption whitespace-nowrap", tagTones[tone], className)}>
      {children}
    </span>
  );
}

/** Two to four choices side by side */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: React.ReactNode; disabled?: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-pill border border-line p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={!!o.disabled}
          title={o.disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            "inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-pill px-3 text-small whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60",
            value === o.value ? "bg-hover text-fg ring-1 ring-line" : "text-fg-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, src, size = "md" }: { name: string; src?: string; size?: "md" | "lg" }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const box = cn("grid shrink-0 place-items-center overflow-hidden rounded-pill bg-hover font-semibold text-fg", size === "lg" ? "size-16 text-h3" : "size-10 text-small");
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- a local data URL
    <img src={src} alt="" className={cn(box, "object-cover")} />
  ) : (
    <span aria-hidden className={box}>{initials || "?"}</span>
  );
}

/** Accessible on/off switch: a real checkbox with role="switch", 44px tap area */
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className={cn("group inline-flex h-11 shrink-0 items-center px-1", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
      <span className="sr-only">{label}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className={cn(
          "relative h-6 w-11 rounded-pill transition-colors duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus",
          checked ? "bg-accent" : "bg-line",
          disabled ? "opacity-60" : checked ? "group-active:opacity-80" : "group-hover:bg-fg-muted",
        )}
      >
        <span className={cn("absolute top-0.5 left-0.5 size-5 rounded-pill transition-transform duration-200", checked ? "translate-x-5 bg-on-accent" : "bg-fg")} />
      </span>
    </label>
  );
}

/** A labelled switch row: title, a line saying what it does, and the switch */
export function SwitchRow({
  title,
  sub,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  sub?: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border px-4 py-3">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-medium text-foreground">{title}</span>
        {sub && <span className="block text-xs text-muted-foreground">{sub}</span>}
      </label>
      <Switch id={id} checked={checked} onCheckedChange={(on) => onChange(!!on)} disabled={disabled} />
    </div>
  );
}

export const MAX_IMAGE_MB = 1;

/**
 * A logo or photo, picked from the computer and previewed here.
 * With `upload`, the file goes to storage and onChange gets its link and key; without, onChange gets a data URL
 * (for images kept only in this browser). Removing calls onChange("").
 */
export function ImagePick({ id, label, hint, value, wide, round, upload, onChange }: {
  id: string; label: string; hint: string; value?: string; wide?: boolean; round?: boolean;
  upload?: (file: File, onProgress: (percent: number) => void) => Promise<{ url: string; key: string }>;
  onChange: (url: string, key?: string) => void;
}) {
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number>();
  const uploading = progress !== undefined;

  const pick = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose a PNG, JPG or SVG image.");
    setError("");
    if (upload) {
      setProgress(0);
      try {
        const { url, key } = await upload(file, setProgress);
        onChange(url, key);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setProgress(undefined);
      }
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return setError(`This image is larger than ${MAX_IMAGE_MB} MB. Choose a smaller one.`);
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col">
      <p className="mb-1 text-small text-fg" id={`${id}-label`}>{label}</p>
      <div className="flex items-center gap-3">
        <span className={cn("grid shrink-0 place-items-center overflow-hidden border border-line bg-sunken text-fg-muted", round ? "rounded-pill" : "rounded-thumb", wide ? "aspect-video w-32" : "size-16")}>
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- a signed storage link or a local data URL, nothing for next/image to optimise
            <img src={value} alt={`${label} preview`} className={cn("size-full", wide || round ? "object-cover" : "object-contain p-1")} />
          ) : (
            <HugeiconsIcon icon={Image01Icon} className="size-5" aria-hidden />
          )}
        </span>
        <div className="flex flex-wrap gap-1">
          <label className={cn(btn, "cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-focus", uploading && "pointer-events-none opacity-60")}>
            {uploading ? `Uploading… ${progress}%` : value ? "Replace" : "Upload"}
            <input id={id} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" aria-labelledby={`${id}-label`} className="sr-only" disabled={uploading}
              onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {value && !uploading && <button type="button" className={btnGhost} onClick={() => onChange("")}>Remove</button>}
        </div>
      </div>
      <p className={cn("mt-1 text-caption", error ? "text-error" : "text-fg-muted")} role={error ? "alert" : undefined} aria-live="polite">{error || hint}</p>
    </div>
  );
}
