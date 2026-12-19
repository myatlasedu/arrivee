import Link from "next/link";
import { BrandMark } from "@/components/auth/brand-mark";

const link =
  "inline-flex h-11 items-center rounded-pill px-3 text-small text-fg-muted transition-colors duration-150 hover:text-fg focus-visible:outline-2 focus-visible:outline-focus active:text-action-pressed";

/** Shared chrome for sign in and account setup */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-wash">
      <header className="flex items-center justify-between px-4 pt-4 sm:px-6 sm:pt-6 md:px-12">
        <Link href="/login" className="flex h-11 items-center gap-2 rounded-pill focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus">
          <BrandMark className="size-8" />
          <span className="text-h3 font-bold tracking-tight text-fg">Arrivee</span>
        </Link>
        <Link href="/support" className={link}>
          Support
        </Link>
      </header>

      <main className="flex flex-1 flex-col items-center px-4 pt-8 pb-12 sm:px-6 sm:pt-16">{children}</main>

      <footer className="flex flex-wrap items-center justify-center gap-1 pb-4 sm:pb-6 text-small text-fg-muted">
        <Link href="/privacy" className={link}>Privacy</Link>
        <span aria-hidden>·</span>
        <Link href="/terms" className={link}>Terms</Link>
        <span aria-hidden>·</span>
        <Link href="/help" className={link}>Help</Link>
      </footer>
    </div>
  );
}
