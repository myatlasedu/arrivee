import { queryOptions, useQuery } from "@tanstack/react-query";
import { ApiError, http } from "@/lib/http";
import type { Campus } from "@/schemas/school.schema";

// Sign-up (keyed-backend /api/arrivee/setup/...), sign-in (/api/login/) and who is signed in (/api/arrivee/me/)

export type VerifyResult = { status: "verified"; setup_token: string } | { status: "ready"; next: string };
/** Whoever is signed in, whatever their role. desk: the area they work; name is "" for a school admin with no staff record */
export type Me = {
  user: { id: number; name: string; email: string; role: string; desk: "admin" | "counsellor" | "guard" | "reception" | "finance" | null; photo_url: string | null };
  school: { id: number; name: string } | null;
  campus: { id: number; name: string } | null;
};

export async function sendCode(email: string) {
  await http.post("/arrivee/setup/send-code/", { email });
}

export async function verifyCode(email: string, code: string) {
  const { data } = await http.post<VerifyResult>("/arrivee/setup/verify-code/", { email, code });
  return data;
}

export async function createSchool(setupToken: string, schoolName: string, city: string, campuses: Campus[]) {
  await http.post("/arrivee/setup/school/", { setup_token: setupToken, school_name: schoolName, city, campuses });
}

export async function signIn(email: string, password: string) {
  const { data } = await http.post<{ mfa_required?: boolean }>("/login/", { email, password });
  if (data.mfa_required) throw new ApiError("This account uses two-step sign-in, which Arrivee doesn't support yet. Contact support.", 403);
}

/** keyed-backend common LogoutAPIView: clears the HttpOnly login cookies */
export async function signOut() {
  await http.post("/logout/");
}

export async function getMe() {
  const { data } = await http.get<Me>("/arrivee/me/");
  return data;
}

export const meQuery = queryOptions({ queryKey: ["me"], queryFn: getMe, staleTime: 5 * 60_000 });

/** Who is signed in: asked once when the app opens or refreshes (the side menu, on every page), then shared */
export const useMe = () => useQuery(meQuery);
