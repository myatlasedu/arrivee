import { http } from "@/lib/http";
import { DEFAULT_PREFS, type Prefs, type ThemeMode } from "@/lib/preferences";

// The signed-in person's own account, for every role: profile (/api/arrivee/profile/, Keyed's shared staff
// profile), preferences (/api/preferences/arrivee/) and the email-code password change (/api/common/change-password/).

export type Values = Record<string, string | null>;
export type Profile = {
  name: string; email: string; role: string; school: string | null; campus: string | null;
  photo_url: string | null;
  work: { employee_id: string | null; designation: string | null; department: string | null; joining_date: string | null; reporting_authority: string | null };
  personal: Values; contact: Values;
  choices: Record<"salutation" | "gender" | "blood_group" | "marital_status", string[]>;
  /** false: a school admin with no staff record, whose personal details have nowhere to be kept */
  editable: boolean;
};

export const PROFILE_KEY = ["account", "profile"] as const;
export const PREFS_QUERY_KEY = ["account", "preferences"] as const;

export async function getProfile() {
  const { data } = await http.get<Profile>("/arrivee/profile/");
  return data;
}

/** Only the changed fields. Field errors come back on the ApiError as `fields` */
export async function updateProfile(changes: Values) {
  const { data } = await http.patch<Profile>("/arrivee/profile/", changes);
  return data;
}

export async function getPrefs(): Promise<Prefs> {
  const { data } = await http.get<{ theme: string; accent: string }>("/preferences/arrivee/");
  return { theme: (data.theme || DEFAULT_PREFS.theme) as ThemeMode, accent: data.accent ?? "" };
}

export async function savePrefs(p: Prefs) {
  await http.patch("/preferences/arrivee/", { theme: p.theme, accent: p.accent });
}

/** Emails a 6-digit code; answers with the masked address it went to */
export async function requestPasswordCode() {
  const { data } = await http.post<{ email: string }>("/common/change-password/request-otp/");
  return data.email;
}

/** The code checks out: a token for the next step */
export async function verifyPasswordCode(otp: string) {
  const { data } = await http.post<{ verification_token: string }>("/common/change-password/verify-otp/", { otp });
  return data.verification_token;
}

export async function setNewPassword(token: string, password: string, confirm: string) {
  await http.post("/common/change-password/confirm/", { verification_token: token, new_password: password, confirm_password: confirm });
}
