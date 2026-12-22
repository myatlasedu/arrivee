"use client";

import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/**
 * The inside of every add and edit drawer, like Keyed's Admissions v2 sheet: a big title with a muted line under
 * it, the fields scrolling in the middle, and a footer that stays put with Cancel and Save. Nothing is sent until Save.
 */
export function SheetForm({
  title, description, onSubmit, submitLabel = "Save changes", saving, canSave = true, why, error, danger, children,
}: {
  title: string;
  description?: string;
  onSubmit: () => void;
  submitLabel?: string;
  saving?: boolean;
  /** false: Save is off; `why` says what's needed */
  canSave?: boolean;
  why?: string;
  error?: string;
  /** A destructive action, on the footer's left */
  danger?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (canSave && !saving) onSubmit(); }} noValidate className="flex h-full min-h-0 flex-col">
      <SheetHeader className="gap-1 px-6 pt-6 pr-14 pb-2">
        <SheetTitle className="text-h2 font-bold tracking-tight">{title}</SheetTitle>
        {description && <SheetDescription>{description}</SheetDescription>}
      </SheetHeader>

      <FieldGroup className="min-h-0 flex-1 gap-0 overflow-y-auto px-6 pb-6 [scrollbar-width:thin]">{children}</FieldGroup>

      <SheetFooter className="mt-0 flex-row flex-wrap items-center gap-2 border-t px-6 py-4">
        {danger}
        {/* With actions on the left too, the message takes its own line above the buttons */}
        <p role={error ? "alert" : "status"} className={cn("min-w-0 flex-1 text-small empty:hidden", error ? "text-destructive" : "text-muted-foreground", danger && "order-first basis-full")}>
          {error ?? (!canSave ? why : "")}
        </p>
        <SheetClose render={<Button type="button" variant="outline" />}>Cancel</SheetClose>
        <Button type="submit" disabled={!canSave || saving}>
          {saving && <Spinner data-icon="inline-start" />}
          {saving ? "Saving…" : submitLabel}
        </Button>
      </SheetFooter>
    </form>
  );
}

/**
 * The drawer itself: a shadcn Sheet from the right, 480px wide like Keyed's sheet, full width on a phone.
 * `beside`: no backdrop, and clicking the page doesn't close it, so what the page shows (a live preview) stays in view.
 */
export function Drawer({ open, onClose, beside, children }: { open: boolean; onClose: () => void; beside?: boolean; children: React.ReactNode }) {
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }} modal={!beside} disablePointerDismissal={beside}>
      <SheetContent side="right" overlay={!beside} className="w-full gap-0 p-0 data-[side=right]:sm:max-w-120">{children}</SheetContent>
    </Sheet>
  );
}
