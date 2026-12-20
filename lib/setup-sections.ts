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

/** The admissions team's own pages (Home and, later, leads, applications and visits): they follow the header's campus bar */
export const isAdmissionsPage = (pathname: string) => pathname.startsWith(ADMISSION_PATH) && !pathname.startsWith(SETUP_PATH) && !Object.values(ACCOUNT_PATHS).includes(pathname as (typeof ACCOUNT_PATHS)[keyof typeof ACCOUNT_PATHS]);

const PEOPLE = { counsellor: "counsellors", guard: "gate-guards", reception: "reception" } as const;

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
