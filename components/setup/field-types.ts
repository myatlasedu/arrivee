import type { IconSvgElement } from "@hugeicons/react";
import { ArrowDown01Icon, Calendar01Icon, Call02Icon, CheckListIcon, Clock01Icon, CreditCardIcon, GridTableIcon, InformationCircleIcon, Mail01Icon, RadioButtonIcon, Tag01Icon, TextAlignLeftIcon, TextFontIcon, ToggleOnIcon, Upload01Icon } from "@hugeicons/core-free-icons";
import { field, uniqueKey, type Field, type FieldType, type Owner, type Role, type Step } from "@/store/setup.store";

/** `opts`: has a list editor (choices, times or fee lines). `stat`: shows text, takes no answer. */
export const FIELD_TYPES: Record<FieldType, { name: string; icon: IconSvgElement; opts?: boolean; stat?: boolean }> = {
  text: { name: "Short text", icon: TextFontIcon },
  textarea: { name: "Long text", icon: TextAlignLeftIcon },
  email: { name: "Email", icon: Mail01Icon },
  tel: { name: "Phone", icon: Call02Icon },
  number: { name: "Number", icon: GridTableIcon },
  date: { name: "Date", icon: Calendar01Icon },
  select: { name: "Dropdown", icon: ArrowDown01Icon, opts: true },
  seg: { name: "Single choice", icon: RadioButtonIcon, opts: true },
  chips: { name: "Multiple choice", icon: CheckListIcon, opts: true },
  tags: { name: "Tags", icon: Tag01Icon },
  toggle: { name: "Yes or no", icon: ToggleOnIcon },
  file: { name: "File upload", icon: Upload01Icon },
  note: { name: "Note", icon: InformationCircleIcon, stat: true },
  slot: { name: "Visit slots", icon: Clock01Icon, opts: true },
  payment: { name: "Payment", icon: CreditCardIcon, opts: true },
};
export const TYPE_KEYS = Object.keys(FIELD_TYPES) as FieldType[];
/** Types that can be added or switched to. Visit slots and payments come only as linked fields, whose choices are set in Your school. */
export const PICKABLE = TYPE_KEYS.filter((t) => t !== "slot" && t !== "payment");

/** Starting values for a field added from the tray */
export const defaultOptions = (type: FieldType) =>
  type === "slot" ? ["09:30", "10:30", "11:30", "14:00"]
  : type === "payment" ? ["Fee | 10000"]
  : FIELD_TYPES[type].opts ? ["Option one", "Option two", "Option three"] : [];

export function newField(type: FieldType, st: Step): Field {
  const f = field("", FIELD_TYPES[type].name, type, { options: defaultOptions(type) });
  f.keyLocked = false;
  f.key = uniqueKey(st, f.label);
  if (type === "note") {
    f.label = "A note for families";
    f.help = "Write what the family should know at this point.";
  }
  return f;
}

export const OWNERS: { value: Owner; label: string; hint: string }[] = [
  { value: "family", label: "Family", hint: "Families fill in the form" },
  { value: "admissions", label: "Admissions team", hint: "Your team fills it in. Families see a status" },
  { value: "auto", label: "Automatic", hint: "It completes on its own" },
];
export const ownerName = (o: Owner) => OWNERS.find((x) => x.value === o)!.label;

export const ROLE_TEXT: Record<Role, { one: string; many: string; what: string; add: string }> = {
  counsellor: {
    one: "Counsellor",
    many: "Counsellors",
    what: "Counsellors work with families at one campus and handle the steps you assign them.",
    add: "Add a counsellor",
  },
  guard: {
    one: "Gate guard",
    many: "Gate guards",
    what: "Guards check visitors in at one gate. They see only their campus's visitors.",
    add: "Add a guard",
  },
  reception: {
    one: "Receptionist",
    many: "Reception",
    what: "Reception approves walk-in visitors and answers families at the front desk.",
    add: "Add someone to reception",
  },
  finance: {
    one: "Finance",
    many: "Finance team",
    what: "Finance sets up fees and payment accounts, and checks the fees families pay. They sign in to the finance dashboard.",
    add: "Add someone to finance",
  },
};

export const inr = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
/** "Admission fee | 25000" → ["Admission fee", 25000] */
export const feeLine = (l: string): [string, number] => {
  const [k = "", n] = String(l).split("|");
  return [k.trim(), Number(n) || 0];
};

/** Plain words for a field's show-only-when rule */
export function whenText(f: Field, st: Step) {
  const w = f.when;
  if (!w) return "";
  const c = st.sections.flatMap((s) => s.fields).find((x) => x.key === w.field);
  if (!c) return w.field ? "Shows when a removed field…" : "Pick the field this depends on";
  const n = c.label.length > 26 ? `${c.label.slice(0, 25)}…` : c.label;
  const op = { on: "is on", off: "is off", is: `is ${w.value}`, not: `is not ${w.value}`, has: `includes ${w.value}` }[w.op];
  return `Shows when “${n}” ${op}`;
}
