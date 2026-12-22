import type { Selection } from "@/store/setup.store";

/**
 * The set-up pages under "Your school", one route each (/setup/<slug>), in the side menu's order.
 * `sel` is what the page shows; anything selected that belongs to a page (a campus, a fee plan, a person)
 * takes you to it, so links like "Set this up under Fees" in the journey builder still land in the right place.
 */
export const SECTIONS = [
  { slug: "campuses", title: "Campuses and gates", sel: { kind: "campuses" } },
  { slug: "academic-years", title: "Academic years", sel: { kind: "years" } },
  { slug: "grades", title: "Grades", sel: { kind: "grades" } },
  { slug: "counsellors", title: "Counsellors", sel: { kind: "people", role: "counsellor" } },
  { slug: "gate-guards", title: "Gate guards", sel: { kind: "people", role: "guard" } },
  { slug: "reception", title: "Reception", sel: { kind: "people", role: "reception" } },
  { slug: "finance-team", title: "Finance team", sel: { kind: "people", role: "finance" } },
  { slug: "visit-slots", title: "Visit slots", sel: { kind: "slots" } },
  { slug: "payments", title: "Payments", sel: { kind: "payments" } },
  { slug: "fees", title: "Fees", sel: { kind: "fees" } },
  { slug: "branding", title: "Branding and portal", sel: { kind: "branding" } },
  { slug: "emails", title: "Emails", sel: { kind: "emails" } },
] as const satisfies readonly { slug: string; title: string; sel: Selection }[];

export type SectionSlug = (typeof SECTIONS)[number]["slug"];

/*
 * Every route of the admissions team's app lives under /admission (other teams, such as finance or the gate,
 * get folders of their own beside it). Each set-up page is its own folder: /admission/setup/<slug>.
 */
export const ADMISSION_PATH = "/admission";
/** The gate: guards, reception and the admin checking visitors in and out */
export const GATE_PATH = "/gate";
export const SETUP_PATH = `${ADMISSION_PATH}/setup`;
export const JOURNEY_PATH = `${SETUP_PATH}/journey`;
export const sectionPath = (slug: SectionSlug) => `${SETUP_PATH}/${slug}`;
export const ACCOUNT_PATHS = { settings: `${ADMISSION_PATH}/settings`, profile: `${ADMISSION_PATH}/profile`, preferences: `${ADMISSION_PATH}/preferences` } as const;
export const GATE_ACCOUNT_PATHS = { settings: `${GATE_PATH}/settings`, profile: `${GATE_PATH}/profile`, preferences: `${GATE_PATH}/preferences` } as const;
/** The reception desk: approves walk-ins, greets visitors, gets their host to them and closes the day */
export const RECEPTION_PATH = "/reception";
export const RECEPTION_ACCOUNT_PATHS = { settings: `${RECEPTION_PATH}/settings`, profile: `${RECEPTION_PATH}/profile`, preferences: `${RECEPTION_PATH}/preferences` } as const;
/** Finance: fee plans, payment accounts, and checking the fees families pay */
export const FINANCE_PATH = "/finance";
export const FINANCE_PAGES = { payments: `${FINANCE_PATH}/payments`, fees: `${FINANCE_PATH}/fee-plans`, accounts: `${FINANCE_PATH}/accounts` } as const;
export const FINANCE_ACCOUNT_PATHS = { settings: `${FINANCE_PATH}/settings`, profile: `${FINANCE_PATH}/profile`, preferences: `${FINANCE_PATH}/preferences` } as const;

/** The account pages (Settings, Profile, Preferences) for the area a pathname is in: the gate, reception, finance, or admissions */
export const accountPaths = (pathname: string) =>
  pathname.startsWith(GATE_PATH) ? GATE_ACCOUNT_PATHS : pathname.startsWith(RECEPTION_PATH) ? RECEPTION_ACCOUNT_PATHS
    : pathname.startsWith(FINANCE_PATH) ? FINANCE_ACCOUNT_PATHS : ACCOUNT_PATHS;

/** A visitor desk: the gate or reception. Each has its own API (/api/arrivee/gate/, /api/arrivee/reception/) and pages. */
export type DeskArea = "gate" | "reception";
export const DESK_PATH: Record<DeskArea, string> = { gate: GATE_PATH, reception: RECEPTION_PATH };
export const deskAreaOf = (pathname: string): DeskArea => (pathname.startsWith(RECEPTION_PATH) ? "reception" : "gate");

/** The admissions team's own pages (Home and, later, leads, applications and visits): they follow the header's campus bar */
export const isAdmissionsPage = (pathname: string) => pathname.startsWith(ADMISSION_PATH) && !pathname.startsWith(SETUP_PATH) && !Object.values(ACCOUNT_PATHS).includes(pathname as (typeof ACCOUNT_PATHS)[keyof typeof ACCOUNT_PATHS]);

const PEOPLE = { counsellor: "counsellors", guard: "gate-guards", reception: "reception", finance: "finance-team" } as const;

/** The page a selection lives on */
export function pathOf(sel: Selection): string {
  const page = sectionPath;
  switch (sel.kind) {
    case "step":
    case "section":
    case "field":
      return JOURNEY_PATH;
    case "campuses":
    case "campus":
      return page("campuses");
    case "years":
    case "year":
      return page("academic-years");
    case "grades":
    case "grade":
      return page("grades");
    case "people":
      return page(PEOPLE[sel.role]);
    case "slots":
    case "slot":
      return page("visit-slots");
    case "payments":
    case "payment":
      return page("payments");
    case "fees":
    case "feePlan":
      return page("fees");
    case "branding":
    case "campusBrand":
      return page("branding");
    case "emails":
    case "email":
    case "brand":
      return page("emails");
  }
}
