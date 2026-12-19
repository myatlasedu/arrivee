import {
  defaultStages,
  defaultSteps,
  field,
  linkedField,
  linkFields,
  on,
  sec,
  step,
  type Data,
  type Section,
  type Step,
} from "@/store/setup.store";

// The standard journeys every school can start from, picked in the builder's Template menu.
// Each one starts from the standard journey (defaultSteps) and changes what that kind of school does differently,
// so every template keeps the steps and linked fields admissions relies on (Application form, Under review, and
// campus, year, grade, visit slot and fee fields; see LINKS in the store).

export type JourneyTemplate = {
  id: string;
  name: string;
  /** One line under the name: who it suits */
  hint: string;
  build: (school: string, campuses: string[]) => Pick<Data, "stages" | "steps">;
};

/* ---------- small edits on a journey ---------- */

const byId = (steps: Step[], id: string) => steps.find((s) => s.id === id)!;
const withoutSteps = (steps: Step[], ids: string[]) => steps.filter((s) => !ids.includes(s.id));
const withoutSections = (st: Step, titles: string[]) => { st.sections = st.sections.filter((x) => !titles.includes(x.title)); };
/** Puts a section in a step, after the section with that title (at the end if there's none) */
const addSection = (st: Step, section: Section, after?: string) => {
  const i = st.sections.findIndex((x) => x.title === after);
  st.sections.splice(i < 0 ? st.sections.length : i + 1, 0, section);
};
/** Puts a step in the journey, after the step with that id */
const addStep = (steps: Step[], s: Step, after: string) => steps.splice(steps.findIndex((x) => x.id === after) + 1, 0, s);
const fieldOf = (st: Step, key: string) => st.sections.flatMap((x) => x.fields).find((f) => f.key === key)!;

/* ---------- the five templates ---------- */

const standard: JourneyTemplate = {
  id: "standard",
  name: "Standard admission",
  hint: "Application form, application fee, campus visit, review, offer and admission fee. Fits most K–12 schools.",
  build: (school, campuses) => ({ stages: defaultStages(), steps: defaultSteps(school, campuses) }),
};

const earlyYears: JourneyTemplate = {
  id: "early-years",
  name: "Early years and nursery",
  hint: "For toddlers and pre-school: care routines and authorised pick-up instead of previous school and entrance questions.",
  build: (school, campuses) => {
    const steps = defaultSteps(school, campuses);
    const form = byId(steps, "form");
    withoutSections(form, ["Previous schooling", "Questions for parents"]);
    addSection(form, sec("Care and routines", [
      field("toilet_trained", "Toilet trained", "seg", { r: true, options: ["Yes", "Mostly", "Not yet"] }),
      field("naps", "Naps during the day", "toggle"),
      field("nap_times", "Usual nap times", "text", { placeholder: "e.g. 1 pm to 2:30 pm", when: on("naps") }),
      field("diet", "Food at home", "seg", { r: true, options: ["Vegetarian", "Eggetarian", "Non-vegetarian", "Jain"] }),
      field("comfort_item", "Comfort toy or routine that helps them settle", "text"),
      field("first_time_away", "First time in a group setting away from family", "toggle"),
      field("routine_notes", "Anything else about their day we should know", "textarea"),
    ]), "Health and support");
    addSection(form, sec("Authorised pick-up", [
      field("pickup_name", "Name", "text", { r: true }),
      field("pickup_relationship", "Relationship to the child", "text", { r: true }),
      field("pickup_mobile", "Mobile", "tel", { r: true }),
      field("pickup_photo", "Photo", "file", { r: true, accept: "JPG or PNG", help: "The gate checks this before handing over your child" }),
    ], { one: "Person", add: "Add another person", min: 1 }), "Emergency contacts");
    const slot = byId(steps, "slot");
    slot.title = "Play visit booking";
    slot.action = "Book a play visit";
    slot.desc = "Pick a time to visit with your child and see a classroom in action";
    return { stages: defaultStages(), steps };
  },
};

const entranceTest: JourneyTemplate = {
  id: "entrance",
  name: "Entrance test and interview",
  hint: "For selective schools: every child sits a test and the family meets an interview panel before review.",
  build: (school, campuses) => {
    const steps = defaultSteps(school, campuses);
    const test = byId(steps, "test");
    Object.assign(test, { enabled: true, skippable: false, title: "Entrance test", requires: ["form", "regfee"] });
    addStep(steps, step({
      id: "interview", stage: "visit", title: "Family interview", owner: "admissions", requires: ["test"],
      desc: "Meet the admissions panel with your child", action: "Your family interview", cta: "Save interview",
      details: ["The panel meets the parents and the child together.", "It takes about 30 minutes, at the school or on a video call."],
      ready: ["Your child's latest report card", "Questions you would like to ask the school"],
      sections: [sec("Interview", [
        field("interview_mode", "Where it happens", "seg", { r: true, options: ["At the school", "On a video call"] }),
        field("interview_date", "Date", "date", { r: true }),
        field("interview_link", "Video call link", "text", { when: { field: "interview_mode", op: "is", value: "On a video call" } }),
        field("interview_rating", "Panel rating", "seg", { options: ["Strong", "Good", "Needs a second look"] }),
        field("interview_notes", "Panel notes", "textarea", { help: "Seen by the admissions team only" }),
      ])],
    }), "test");
    byId(steps, "review").requires = ["form", "interview"];
    return { stages: defaultStages(), steps };
  },
};

const quick: JourneyTemplate = {
  id: "quick",
  name: "Quick application",
  hint: "A one-page form and straight to review, with no application fee or campus visit. For schools with open places.",
  build: (school, campuses) => {
    const steps = withoutSteps(defaultSteps(school, campuses), ["regfee", "slot", "visit", "test"]);
    byId(steps, "form").sections = [
      sec("Child", [
        linkedField("campus"),
        field("first_name", "First name", "text", { r: true }),
        field("last_name", "Last name", "text"),
        field("date_of_birth", "Date of birth", "date", { r: true }),
        field("gender", "Gender", "seg", { r: true, options: ["Girl", "Boy", "Prefer not to say"] }),
        linkedField("grade"),
        linkedField("academic_year"),
      ]),
      sec("Parent or guardian", [
        field("relationship", "Relationship to the child", "select", { r: true, options: ["Mother", "Father", "Guardian"] }),
        field("name", "Full name", "text", { r: true }),
        field("mobile", "Mobile", "tel", { r: true }),
        field("email", "Email", "email", { r: true }),
      ]),
      sec("Home address", [
        field("address_line1", "Address", "text", { r: true, width: "full" }),
        field("city", "City", "text", { r: true }),
        field("pin_code", "PIN code", "text", { r: true }),
      ]),
      sec("Declarations", [
        field("declared_true", "The information given is true and complete", "toggle", { r: true }),
        field("consent_data", `${school} may hold and process this information for admissions`, "toggle", { r: true }),
      ]),
    ];
    return { stages: defaultStages(), steps };
  },
};

const transfer: JourneyTemplate = {
  id: "transfer",
  name: "Mid-year transfer",
  hint: "For children moving schools during the year: previous school details, transfer certificate and a placement check.",
  build: (school, campuses) => {
    const steps = defaultSteps(school, campuses);
    const form = byId(steps, "form");
    // Every transfer comes from a school, so its details are asked straight away
    const prev = form.sections.find((x) => x.title === "Previous schooling")!;
    prev.title = "Current school";
    prev.fields = prev.fields.filter((f) => f.key !== "is_attending_school").map((f) => ({ ...f, when: null }));
    prev.fields.push(
      field("leaving_date", "Last day at the current school", "date", { r: true }),
      field("tc_status", "Transfer certificate", "seg", { r: true, options: ["Have it", "Applied for it", "Not yet"] }),
      field("last_two_reports", "Last two report cards", "file", { r: true }),
    );
    fieldOf(form, "transfer_certificate").help = "Upload it once the current school issues it";
    withoutSections(form, ["Questions for parents"]);
    const test = byId(steps, "test");
    Object.assign(test, { enabled: true, skippable: true, title: "Placement assessment",
      desc: "A short check in English and Maths so your child joins the right class", action: "Your child's placement assessment" });
    return { stages: defaultStages(), steps };
  },
};

export const TEMPLATES: JourneyTemplate[] = [standard, earlyYears, entranceTest, quick, transfer];

/** The journey for a template, with its linked fields marked; the standard one if the id is unknown */
export function buildTemplate(id: string | undefined, school: string, campuses: string[]) {
  const t = TEMPLATES.find((x) => x.id === id) ?? standard;
  const { stages, steps } = t.build(school, campuses);
  return { template: t, stages, steps: linkFields(steps) };
}
