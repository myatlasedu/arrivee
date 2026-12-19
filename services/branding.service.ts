import { http } from "@/lib/http";

// The family portal's look and address (keyed-backend arrivee_branding): one row for the school, and optional rows
// per campus whose blank fields use the school's. The school's portal lives at <subdomain>.<domain> when it uses a
// subdomain, otherwise at <domain>/<code>.

export type PortalBrand = {
  logo: string; logoKey: string; hero: string; heroKey: string; primary: string; accent: string; font: string;
  loginTitle: string; loginIntro: string; highlights: string[];
  helpPhone: string; helpEmail: string; website: string; footer: string; privacyUrl: string; fromName: string; replyTo: string;
};
export type SchoolBrand = PortalBrand & { code: string; subdomain: string; isSubdomain: boolean; portalUrl: string };
export type CampusBrand = PortalBrand & { campusId: string };
export type Branding = { school: SchoolBrand; campuses: CampusBrand[]; domain: string };

export const FONTS = [
  { value: "inter", label: "Inter" }, { value: "nunito", label: "Nunito" }, { value: "poppins", label: "Poppins" }, { value: "lora", label: "Lora" },
];

type BrandDto = {
  logo: string; logo_key: string; hero_image: string; hero_image_key: string; primary: string; accent: string; font: string;
  login_title: string; login_intro: string; login_highlights: string[]; help_phone: string; help_email: string; website: string;
  footer_text: string; privacy_url: string; email_from_name: string; reply_to: string;
};
type SchoolDto = BrandDto & { code: string; subdomain: string | null; is_subdomain: boolean; portal_url: string };
type CampusDto = BrandDto & { campus: number };

const toBrand = (d: BrandDto): PortalBrand => ({
  logo: d.logo, logoKey: d.logo_key, hero: d.hero_image, heroKey: d.hero_image_key, primary: d.primary, accent: d.accent, font: d.font,
  loginTitle: d.login_title, loginIntro: d.login_intro, highlights: d.login_highlights, helpPhone: d.help_phone, helpEmail: d.help_email,
  website: d.website, footer: d.footer_text, privacyUrl: d.privacy_url, fromName: d.email_from_name, replyTo: d.reply_to,
});
const toSchool = (d: SchoolDto): SchoolBrand => ({ ...toBrand(d), code: d.code, subdomain: d.subdomain ?? "", isSubdomain: d.is_subdomain, portalUrl: d.portal_url });
const toCampus = (d: CampusDto): CampusBrand => ({ ...toBrand(d), campusId: String(d.campus) });

const brandBody = (b: PortalBrand) => ({
  logo_key: b.logoKey, hero_image_key: b.heroKey, primary: b.primary, accent: b.accent, font: b.font,
  login_title: b.loginTitle.trim(), login_intro: b.loginIntro, login_highlights: b.highlights,
  help_phone: b.helpPhone.trim(), help_email: b.helpEmail.trim(), website: b.website.trim(), footer_text: b.footer,
  privacy_url: b.privacyUrl.trim(), email_from_name: b.fromName.trim(), reply_to: b.replyTo.trim(),
});

export async function getBranding(): Promise<Branding> {
  const { data } = await http.get<{ school: SchoolDto; campuses: CampusDto[]; domain: string }>("/arrivee/branding/");
  return { school: toSchool(data.school), campuses: data.campuses.map(toCampus), domain: data.domain };
}

export async function saveSchoolBrand(b: SchoolBrand) {
  const { data } = await http.patch<SchoolDto>("/arrivee/branding/", { ...brandBody(b), subdomain: b.subdomain.trim() || null, is_subdomain: b.isSubdomain });
  return toSchool(data);
}

export async function saveCampusBrand(b: CampusBrand) {
  const { data } = await http.patch<CampusDto>(`/arrivee/branding/campuses/${b.campusId}/`, brandBody(b));
  return toCampus(data);
}

/** The campus goes back to the school's look */
export async function resetCampusBrand(campusId: string) {
  await http.delete(`/arrivee/branding/campuses/${campusId}/`);
}

export const blankBrand = (): PortalBrand => ({
  logo: "", logoKey: "", hero: "", heroKey: "", primary: "", accent: "", font: "", loginTitle: "", loginIntro: "", highlights: [],
  helpPhone: "", helpEmail: "", website: "", footer: "", privacyUrl: "", fromName: "", replyTo: "",
});

export const SUBDOMAIN_RE = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const HEX_RE = /^#[0-9a-fA-F]{6}$/;
