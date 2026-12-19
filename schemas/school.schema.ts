import { z } from "zod";

export const ROLES = [
  { value: "owner", label: "Owner or director" },
  { value: "principal", label: "Principal" },
  { value: "head_of_admissions", label: "Head of admissions" },
  { value: "administrator", label: "Administrator" },
] as const;

export const schoolSchema = {
  schoolName: z.string().trim().min(2, "Enter your school's name"),
  city: z.string().trim().min(2, "Enter the city your school is in"),
  name: z.string().trim().min(2, "Enter your full name"),
  role: z.string().min(1, "Choose your role at the school"),
};

export const campusSchema = {
  name: z.string().trim().min(2, "Enter a name for this campus"),
  area: z.string().trim().min(2, "Enter the area this campus is in"),
};

export type Campus = { name: string; area: string };

export type SchoolSetupInput = { [K in keyof typeof schoolSchema]: string } & { campuses: Campus[] };

const mobile = z
  .string()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^(\+91)?\d{10}$/, "Enter a 10-digit mobile number"));

/** Everyone on the team (counsellors, gate guards, reception): staff logins (keyed-backend common.User + staff.Staff), so email is required too */
export const staffSchema = {
  first: z.string().trim().min(1, "Enter their first name"),
  mobile,
  email: z.string().trim().pipe(z.email("Enter an email address, like name@school.org")),
  campusId: z.string().min(1, "Choose the campus they work at"),
  /** Counsellors only */
  staffType: z.string().min(1, "Choose what they do in admissions"),
  /** Guards only */
  gateId: z.string().min(1, "Choose the gate they work at"),
};

/** The add and edit form's values */
export type StaffInput = { [K in keyof typeof staffSchema]: string } & {
  honorific: string; middle: string; last: string; gender: string; employeeId: string; joined: string;
  photo: string; photoKey: string; languages: string[];
};
