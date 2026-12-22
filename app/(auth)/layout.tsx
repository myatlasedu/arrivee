import Link from "next/link";
import { BrandMark, Logo } from "@/components/auth/brand-mark";

const link =
  "inline-flex h-11 items-center rounded-pill px-3 text-small text-fg-muted transition-colors duration-150 hover:text-fg focus-visible:outline-2 focus-visible:outline-focus active:text-action-pressed";

/** Sign in and account set-up, after Downloads/Arrivee-Login.html: the brand panel, then the form side */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="theme-login grid min-h-dvh bg-surface text-fg lg:grid-cols-[minmax(24rem,46fr)_54fr]">
      <section aria-label="Arrivee" className="bg-login-brand relative flex flex-col overflow-hidden px-6 pt-6 pb-8 text-on-brand lg:px-12 lg:py-10">
        <Link href="/login" aria-label="Arrivee, sign in" className="relative z-10 self-start rounded-pill focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-on-brand">
          <Logo className="h-8 text-on-brand lg:h-10" />
        </Link>
        <div className="relative z-10 mt-8 lg:mt-[15vh]">
          <h2 className="text-display leading-none font-bold tracking-tight lg:text-[clamp(3.5rem,6.2vw,5.75rem)]">The way in.</h2>
          <p className="mt-3 max-w-[17em] text-body font-medium text-on-brand/90 lg:mt-5 lg:text-h3">Admissions, visitors and fees for schools, in one place.</p>
        </div>
        {/* The pin, large and faint */}
        <BrandMark className="pointer-events-none absolute -right-12 -bottom-[70%] h-[150%] w-auto text-on-brand opacity-15 lg:-right-16 lg:-bottom-24 lg:h-3/4" />
      </section>

      <main className="flex min-w-0 flex-col px-6 pt-2 pb-5 lg:px-12 lg:pt-7">
        <div className="flex h-11 items-center justify-end">
          <Link href="/support" className={link}>Support</Link>
        </div>
        <div className="mx-auto flex w-full max-w-117 flex-1 flex-col justify-start py-3 lg:justify-center lg:py-7">{children}</div>
        <footer className="flex flex-wrap items-center justify-center gap-1 text-small text-fg-muted">
          <Link href="/privacy" className={link}>Privacy</Link>
          <span aria-hidden>·</span>
          <Link href="/terms" className={link}>Terms</Link>
          <span aria-hidden>·</span>
          <Link href="/help" className={link}>Help</Link>
        </footer>
      </main>
    </div>
  );
}
