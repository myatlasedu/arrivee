"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { ArrowLeftDoubleIcon, ArrowRight01Icon, Building03Icon, CheckmarkCircle02Icon, DashboardSquare01Icon, Files01Icon, QrCodeIcon, UserAdd01Icon, Note01Icon, UserGroupIcon, Calendar01Icon, Calendar03Icon, Cancel01Icon, Door01Icon, Invoice01Icon, Logout01Icon, Mail01Icon, Menu01Icon, MortarboardIcon, Notification01Icon, PaintBoardIcon, Route01Icon, Search01Icon, UserMultipleIcon, Wallet01Icon } from "@hugeicons/core-free-icons";
import { initialsOf } from "@/components/account/ui";
import { BrandMark } from "@/components/auth/brand-mark";
import { btnSolid, useMounted } from "@/components/setup/ui";
import { emailsOf } from "@/lib/email";
import { applyPrefs, clearPrefs, rememberedPrefs, rememberPrefs } from "@/lib/preferences";
import { ACCOUNT_PATHS, ADMISSION_PATH, GATE_PATH, isAdmissionsPage, JOURNEY_PATH, pathOf, sectionPath, SECTIONS, type SectionSlug } from "@/lib/setup-sections";
import { cn } from "@/lib/utils";
import { getPrefs, getProfile, PREFS_QUERY_KEY, PROFILE_KEY } from "@/services/account.service";
import { useCampus, usePickCampus } from "@/services/admissions.service";
import { useCampusNames } from "@/services/campus.service";
import { signOut } from "@/services/auth.service";
import { paymentGaps, useSetup, type Data } from "@/store/setup.store";

const ICONS: Record<SectionSlug, IconSvgElement> = {
  campuses: Building03Icon,
  "academic-years": Calendar01Icon,
  grades: MortarboardIcon,
  counsellors: UserMultipleIcon,
  "gate-guards": Door01Icon,
  reception: Notification01Icon,
  "visit-slots": Calendar03Icon,
  payments: Wallet01Icon,
  fees: Invoice01Icon,
  branding: PaintBoardIcon,
  emails: Mail01Icon,
};

/** What a side menu item says at its right: a count, or that it still needs setting up. From what the pages last loaded. */
function hintOf(slug: SectionSlug, d: Data): { count?: number; todo?: boolean } {
  const people = (role: string) => d.team.filter((m) => m.role === role).length;
  switch (slug) {
    case "campuses": return { count: d.campuses.length };
    case "academic-years": return { todo: d.campuses.some((c) => c.years && !c.years.some((y) => y.active && !y.admissionClosed)) };
    case "grades": return { todo: d.campuses.some((c) => c.grades && !c.grades.some((g) => g.active)) };
    case "counsellors": return people("counsellor") ? { count: people("counsellor") } : { todo: true };
    case "gate-guards": return people("guard") ? { count: people("guard") } : { todo: true };
    case "reception": return { count: people("reception") || undefined };
    case "visit-slots": {
      const n = d.campuses.reduce((t, c) => t + (c.slots?.length ?? 0), 0);
      return n ? { count: n } : { todo: true };
    }
    case "payments": return { todo: d.campuses.some((c) => c.pay && paymentGaps(c).length) };
    case "emails": return { count: d.steps.filter((s) => s.enabled).reduce((n, s) => n + emailsOf(s).filter((t) => t.on).length, 0) || undefined };
    default: return {};
  }
}

/** The menu, as Keyed-frontend's admission menu: groups of pages, each a white pill when it's the one you're on */
type NavGroup = { group: string; items: { href: string; label: string; icon: IconSvgElement; slug?: SectionSlug; step?: number }[] };

const NAV: NavGroup[] = [
  {
    group: "Overview",
    items: [
      { href: ADMISSION_PATH, label: "Home", icon: DashboardSquare01Icon },
      { href: `${ADMISSION_PATH}/daily-report`, label: "Daily report", icon: Note01Icon },
    ],
  },
  {
    // As Keyed's Admissions v2: the pages a family moves through, numbered in order
    group: "The journey, in order",
    items: [
      { href: `${ADMISSION_PATH}/leads`, label: "Leads", icon: UserGroupIcon, step: 1 },
      { href: `${ADMISSION_PATH}/applications`, label: "Applications", icon: Files01Icon, step: 2 },
      { href: `${ADMISSION_PATH}/visits`, label: "Visit day", icon: Calendar03Icon, step: 3 },
      { href: `${ADMISSION_PATH}/joining`, label: "Joining", icon: CheckmarkCircle02Icon, step: 4 },
    ],
  },
  { group: "Journey", items: [{ href: JOURNEY_PATH, label: "Journey builder", icon: Route01Icon }] },
  { group: "Your school", items: SECTIONS.map((s) => ({ href: sectionPath(s.slug), label: s.title, icon: ICONS[s.slug], slug: s.slug })) },
];

/** The gate's menu: guards, reception and the admin at the desk, after myaisee's visitor app */
const GATE_NAV: NavGroup[] = [
  {
    group: "Gate",
    items: [
      { href: GATE_PATH, label: "Today", icon: DashboardSquare01Icon },
      { href: `${GATE_PATH}/scan`, label: "Scan a pass", icon: QrCodeIcon },
      { href: `${GATE_PATH}/add`, label: "Add a visitor", icon: UserAdd01Icon },
      { href: `${GATE_PATH}/visitors`, label: "Visitors", icon: UserGroupIcon },
    ],
  },
];

/** Each area of the app: its menu, its home, and where the signed-in person's card opens */
export type Area = "admission" | "gate";
const AREAS: Record<Area, { nav: NavGroup[]; home: string; account: string; label: string }> = {
  admission: { nav: NAV, home: JOURNEY_PATH, account: ACCOUNT_PATHS.settings, label: "School admin" },
  gate: { nav: GATE_NAV, home: GATE_PATH, account: `${GATE_PATH}/profile`, label: "Gate" },
};

/** Folded to the icon rail or not; kept for next time on this device */
const FOLD = "arrivee-menu-folded";
const onFold = (cb: () => void) => {
  window.addEventListener(FOLD, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(FOLD, cb); window.removeEventListener("storage", cb); };
};
function useFolded() {
  const folded = useSyncExternalStore(onFold, () => localStorage.getItem(FOLD) === "1", () => false);
  const setFolded = (v: boolean) => { localStorage.setItem(FOLD, v ? "1" : "0"); window.dispatchEvent(new Event(FOLD)); };
  return [folded, setFolded] as const;
}

const pill = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-side-on";

function NavItem({ href, icon: Icon, label, step, on, count, todo, folded, onGo }: { href: string; icon: IconSvgElement; label: string; step?: number; on: boolean; count?: number; todo?: boolean; folded: boolean; onGo: () => void }) {
  const badge = on ? "bg-accent-soft text-side-on-fg" : "bg-side-line text-side-fg";
  return (
    <Link href={href} onClick={onGo} aria-current={on ? "page" : undefined} title={folded ? label : undefined} aria-label={folded ? label : undefined}
      className={cn(
        "relative flex h-11 shrink-0 items-center gap-3 rounded-pill text-small whitespace-nowrap transition-colors duration-150", pill,
        folded ? "justify-center px-0" : "px-3",
        on ? "bg-side-on font-semibold text-side-on-fg" : "text-side-fg hover:bg-side-hover active:bg-side-line",
      )}>
      {step ? (
        // A journey page: its number in the order families move through them
        <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full text-caption font-bold tabular-nums", on ? "bg-side-on-fg text-side-on" : "border border-side-muted text-side-fg")}>{step}</span>
      ) : <HugeiconsIcon icon={Icon} className="size-5 shrink-0" aria-hidden />}
      {!folded && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {folded ? (
        todo && <span aria-hidden className="absolute top-2 right-3 size-2 rounded-pill bg-brand-accent" />
      ) : todo ? (
        <span className={cn("rounded-pill px-2 text-caption font-semibold", badge)}>To do</span>
      ) : count ? (
        <span className={cn("min-w-6 rounded-pill px-2 text-center text-caption font-semibold tabular-nums", badge)}>{count}</span>
      ) : null}
    </Link>
  );
}

/** Sign out: the server clears the login cookies, then the sign-in screen */
export function useSignOut() {
  const router = useRouter();
  const notify = useSetup((s) => s.notify);
  const [leaving, setLeaving] = useState(false);
  const leave = async () => {
    setLeaving(true);
    try {
      await signOut();
      router.replace("/login");
    } catch (error) {
      notify(`Not signed out: ${(error as Error).message}`);
      setLeaving(false);
    }
  };
  return { leave, leaving };
}

/** The dark side menu: the logo and the fold button, who's signed in, a menu search, then Journey and every part of Your school */
function SideMenu({ area, folded, onFold: fold, onGo, onClose }: { area: Area; folded: boolean; onFold: () => void; onGo: () => void; onClose: () => void }) {
  const A = AREAS[area];
  const pathname = usePathname();
  const mounted = useMounted();
  const d = useSetup();
  const { leave, leaving } = useSignOut();
  const [find, setFind] = useState("");
  const live = d.steps.filter((s) => s.enabled).length;
  const school = d.school?.name ?? "Your school";
  const { data: profile } = useQuery({ queryKey: PROFILE_KEY, queryFn: getProfile, staleTime: 5 * 60_000 });
  // A school admin has no staff name: their email stands in
  const who = profile?.name || profile?.email || school;
  const needle = find.trim().toLowerCase();

  const groups = A.nav.map((g) => ({ ...g, items: g.items.filter((i) => !needle || i.label.toLowerCase().includes(needle)) })).filter((g) => g.items.length);

  return (
    <div className="flex h-full flex-col bg-side text-side-fg">
      <div className={cn("relative flex h-20 shrink-0 items-center gap-3", folded ? "justify-center px-4" : "px-5")}>
        <Link href={A.home} onClick={onGo} aria-label="Arrivee, home" className={cn("flex min-w-0 items-center gap-3 rounded-pill", pill)}>
          <BrandMark className="size-10" />
          {!folded && <span className="text-h3 font-bold tracking-tight">Arrivee</span>}
        </Link>
        {/* Wide screens: the round button on the menu's edge folds it to icons. Phones: close the menu */}
        <button type="button" onClick={fold} aria-label={folded ? "Expand the menu" : "Collapse the menu"} aria-expanded={!folded}
          className="absolute top-5 -right-5 z-10 grid size-11 place-items-center rounded-pill border-4 border-canvas bg-side text-side-fg transition-colors duration-150 hover:bg-side-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus max-lg:hidden">
          <HugeiconsIcon icon={ArrowLeftDoubleIcon} className={cn("size-4 transition-transform duration-200", folded && "rotate-180")} aria-hidden />
        </button>
        <button type="button" onClick={onClose} aria-label="Close the menu"
          className={cn("ml-auto grid size-11 place-items-center rounded-pill text-side-fg hover:bg-side-hover lg:hidden", pill)}>
          <HugeiconsIcon icon={Cancel01Icon} className="size-5" aria-hidden />
        </button>
      </div>

      {/* Who's signed in: opens their Settings, as Keyed's */}
      <Link href={A.account} onClick={onGo} title={folded ? who : "Your settings and profile"} aria-label={folded ? `${who}, settings` : undefined}
        aria-current={pathname === A.account ? "page" : undefined}
        className={cn("group mx-3 mb-3 flex shrink-0 items-center gap-3 rounded-pill bg-side-hover py-2 transition-colors duration-150 hover:bg-side-line", pill, folded ? "justify-center px-2" : "px-3")}>
        <span aria-hidden className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-pill bg-side-on text-caption font-bold text-side-on-fg">
          {profile?.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- a signed storage link
            <img src={profile.photo_url} alt="" className="size-full object-cover" />
          ) : mounted ? initialsOf(who) : ""}
        </span>
        {!folded && (
          <>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-small font-semibold">{mounted ? who : ""}</span>
              <span className="truncate text-caption text-side-muted">{profile?.role || A.label}</span>
            </span>
            <HugeiconsIcon icon={ArrowRight01Icon} className="size-4 shrink-0 text-side-muted transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
          </>
        )}
      </Link>

      {!folded && (
        <label className="relative mx-3 mb-2 block shrink-0">
          <span className="sr-only">Search the menu</span>
          <HugeiconsIcon icon={Search01Icon} className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-side-muted" aria-hidden />
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search menu" autoComplete="off"
            className="h-11 w-full rounded-container border border-side-line bg-transparent pr-3 pl-9 text-small text-side-fg outline-none placeholder:text-side-muted focus-visible:border-side-on [&::-webkit-search-cancel-button]:hidden" />
        </label>
      )}

      <nav aria-label="Set-up" className="scrollbar-side flex-1 overflow-x-hidden overflow-y-auto px-3 pb-4">
        {groups.length ? groups.map((g) => (
          <div key={g.group}>
            {folded ? <hr className="mx-2 my-3 border-side-line" /> : <h2 className="px-3 pt-4 pb-2 text-caption font-semibold text-side-muted uppercase select-none">{g.group}</h2>}
            <div className="flex flex-col gap-1">
              {g.items.map((i) => {
                const hint = mounted ? (i.slug ? hintOf(i.slug, d) : { count: live }) : {};
                return <NavItem key={i.href} {...i} on={pathname === i.href} {...hint} folded={folded} onGo={onGo} />;
              })}
            </div>
          </div>
        )) : <p className="px-3 pt-4 text-small text-side-muted">No menu item matches “{find.trim()}”</p>}
      </nav>

      <div className="shrink-0 bg-side-foot px-3 py-2">
        <button type="button" onClick={() => void leave()} disabled={leaving} title={folded ? "Sign out" : undefined} aria-label={folded ? "Sign out" : undefined}
          className={cn("flex h-11 w-full items-center justify-center gap-2 rounded-pill text-small font-semibold text-side-fg transition-colors duration-150 hover:bg-side-hover disabled:opacity-60", pill)}>
          <HugeiconsIcon icon={Logout01Icon} className="size-4" aria-hidden />
          {!folded && (leaving ? "Signing out…" : "Sign out")}
        </button>
      </div>
    </div>
  );
}

function Toaster() {
  const { toast, undo } = useSetup();
  const [hidden, setHidden] = useState<number>();
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setHidden(toast.id), toast.undo ? 5000 : 2500);
    return () => clearTimeout(t);
  }, [toast]);
  const show = toast && hidden !== toast.id;
  return (
    <div role="status" aria-live="polite"
      className={cn("fixed bottom-6 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-container bg-action py-2 pr-2 pl-4 text-small font-semibold text-on-action shadow-float transition-[opacity,translate] duration-200",
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0")}>
      {toast?.message}
      {toast?.undo && (
        <button type="button" onClick={() => { undo(); setHidden(toast.id); }}
          className="h-9 rounded-pill px-3 underline underline-offset-4 hover:bg-action-pressed focus-visible:outline-2 focus-visible:outline-focus">
          Undo
        </button>
      )}
    </div>
  );
}

/** Where you are, for the header: the menu group and the page */
const ACCOUNT: Record<string, string> = { [ACCOUNT_PATHS.settings]: "Settings", [ACCOUNT_PATHS.profile]: "Profile", [ACCOUNT_PATHS.preferences]: "Preferences" };

function placeOf(pathname: string) {
  if (ACCOUNT[pathname] || pathname === `${GATE_PATH}/profile`) return { group: "Account", title: ACCOUNT[pathname] ?? "Profile" };
  for (const g of [...NAV, ...GATE_NAV]) {
    const item = g.items.find((i) => i.href === pathname);
    if (item) return { group: g.group, title: item.label };
  }
  if (pathname.startsWith(`${GATE_PATH}/visitors/`)) return { group: "Gate", title: "Visitor pass" };
  if (pathname.startsWith(`${GATE_PATH}/add/`)) return { group: "Gate", title: "Add a visitor" };
  return { group: "Set-up", title: "Set-up" };
}

/** The campus bar on the admissions pages, as Keyed's Admissions v2 header: All campuses, then each campus */
function CampusBar() {
  const { data: campuses } = useCampusNames();
  const campus = useCampus();
  const pick = usePickCampus();
  if (!campuses || campuses.length < 2) return null;
  return (
    <div role="tablist" aria-label="Campus" className="flex min-w-0 gap-0.5 overflow-x-auto rounded-pill bg-secondary p-0.5 [scrollbar-width:none]">
      {[{ id: "", name: "All campuses" }, ...campuses].map((c) => (
        <button key={c.id || "all"} type="button" role="tab" aria-selected={campus === c.id} onClick={() => pick(c.id)} title={c.name}
          className={cn("h-8 shrink-0 rounded-pill px-3 text-small font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
            campus === c.id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}>
          {c.name || "Unnamed campus"}
        </button>
      ))}
    </div>
  );
}

/** The header on every page, as Keyed-frontend's: the menu button on phones, where you are, and who's signed in */
function TopBar({ area, onMenu, menuOpen }: { area: Area; onMenu: () => void; menuOpen: boolean }) {
  const pathname = usePathname();
  const mounted = useMounted();
  const school = useSetup((s) => s.school?.name);
  const { group, title } = placeOf(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 print:hidden items-center gap-3 border-b border-line bg-canvas/85 px-4 backdrop-blur-lg backdrop-saturate-150 sm:px-8">
      <button type="button" onClick={onMenu} aria-label="Open the menu" aria-expanded={menuOpen}
        className="grid size-11 shrink-0 place-items-center rounded-container border border-line text-fg transition-colors duration-150 hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:hidden">
        <HugeiconsIcon icon={Menu01Icon} className="size-5" aria-hidden />
      </button>
      {isAdmissionsPage(pathname) ? (
        // Admissions pages follow one campus, or all of them; a school with one campus has nothing to pick
        <Suspense fallback={null}><CampusBar /></Suspense>
      ) : (
      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex min-w-0 items-center gap-2 text-small">
          <li className="text-fg-muted max-sm:hidden">{group}</li>
          <li aria-hidden className="text-fg-muted max-sm:hidden"><HugeiconsIcon icon={ArrowRight01Icon} className="size-4" /></li>
          <li aria-current="page" className="truncate font-semibold text-fg">{title}</li>
        </ol>
      </nav>
      )}
      <span className="flex-1" />
      {mounted && school && (
        <span className="hidden max-w-60 items-center gap-2 truncate rounded-pill bg-accent-soft px-3 py-1 text-caption font-semibold text-accent md:inline-flex">
          <HugeiconsIcon icon={Building03Icon} className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{school}</span>
        </span>
      )}
      <span className="rounded-pill bg-sunken px-3 py-1 text-caption font-semibold text-fg-muted">{AREAS[area].label}</span>
    </header>
  );
}

/**
 * Every set-up page: Keyed-frontend's admission shell. The side menu folds to an icon rail on wide screens and
 * slides over the page on phones; the header sits on top of every page. Selecting something that lives on
 * another page (a "Set this up under Fees" link, a gap to fix) goes there.
 */
/**
 * The saved look (Preferences) on every signed-in page: this device's copy at once, then the server's.
 * "System" follows the device as it changes. The sign-in screens keep the default look.
 */
function PrefsSync() {
  const { data } = useQuery({ queryKey: PREFS_QUERY_KEY, queryFn: getPrefs, staleTime: 5 * 60_000 });
  useEffect(() => {
    const prefs = data ?? rememberedPrefs();
    applyPrefs(prefs);
    if (data) rememberPrefs(data);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => applyPrefs(prefs);
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [data]);
  useEffect(() => clearPrefs, []);
  return null;
}

/** The app's frame: the side menu, the header and the page. area picks the menu (the admissions team, or the gate). */
export function AdminShell({ area = "admission", children }: { area?: Area; children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [folded, setFolded] = useFolded();
  // One per browser tab: the set-up lists cache their pages here
  const [queries] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }));

  useEffect(
    () =>
      useSetup.subscribe((st, prev) => {
        if (st.sel === prev.sel) return;
        const to = pathOf(st.sel);
        if (to !== window.location.pathname) router.push(to);
      }),
    [router],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <QueryClientProvider client={queries}>
      <PrefsSync />
      {/* Printing (a family file's PDF) shows the page alone, at full length */}
      <div className="flex h-dvh overflow-hidden bg-canvas text-fg print:block print:h-auto print:overflow-visible">
        {open && <button type="button" aria-label="Close the menu" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-canvas/60 backdrop-blur-xs lg:hidden" />}
        <aside aria-label="Menu"
          className={cn("z-50 print:hidden shrink-0 transition-[width,translate] duration-200 lg:relative",
            folded ? "lg:w-19" : "lg:w-68",
            "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:w-[min(19rem,88vw)] max-lg:shadow-float",
            open ? "max-lg:translate-x-0" : "max-lg:invisible max-lg:-translate-x-full")}>
          {/* Phones never get the icon rail */}
          {/* The menu and header read the URL, which a page like /admission/families/<id> only knows at request time */}
          <Suspense fallback={<div className="h-full bg-side" />}>
            <div className="contents lg:hidden"><SideMenu area={area} folded={false} onFold={() => setFolded(!folded)} onGo={() => setOpen(false)} onClose={() => setOpen(false)} /></div>
            <div className="contents max-lg:hidden"><SideMenu area={area} folded={folded} onFold={() => setFolded(!folded)} onGo={() => setOpen(false)} onClose={() => setOpen(false)} /></div>
          </Suspense>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col print:block">
          <Suspense fallback={<div className="h-16 shrink-0 border-b border-line print:hidden" />}><TopBar area={area} onMenu={() => setOpen(true)} menuOpen={open} /></Suspense>
          <div className="flex min-h-0 flex-1 flex-col print:block">{children}</div>
        </div>
        <Toaster />
      </div>
    </QueryClientProvider>
  );
}

/** A page that couldn't load: signed out, or the school didn't come back */
export function LoadProblem({ status, message, retry }: { status?: number; message: string; retry: () => void }) {
  const signedOut = status === 401 || status === 403;
  return (
    <div role="alert" className="mx-auto flex max-w-100 flex-1 flex-col items-center justify-center px-4 py-12 text-center">
      <h1 className="text-h2 font-semibold tracking-tight">{signedOut ? "Sign in to continue" : "This page didn't load"}</h1>
      <p className="mt-2 mb-6 text-body text-fg-muted">
        {signedOut ? `${message} Sign in with your school admin account to open your school's set-up.` : message}
      </p>
      {signedOut ? (
        <Link href="/login" className={btnSolid}>Sign in</Link>
      ) : (
        <button type="button" onClick={retry} className={btnSolid}>Try again</button>
      )}
    </div>
  );
}
