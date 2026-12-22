// Settings > Preferences: light, dark or the device's, and an accent. Stored on keyed-backend
// (/api/preferences/arrivee/, common.UserPreference) and on this device, so the page opens in the right look.
// The colours live in globals.css: this file only sets .theme-dark and data-accent on <html>.

export type ThemeMode = "light" | "dark" | "system";
export type Prefs = { theme: ThemeMode; accent: string };

export const DEFAULT_PREFS: Prefs = { theme: "light", accent: "" };
export const PREFS_KEY = "arrivee-prefs";

/** "" is the default look; the others are data-accent values in globals.css */
// The brand guide's colours (Downloads/Arrivee-Logo-and-Store-Package.pdf). "Arrivee" is the dashboard's own one.
export const ACCENTS: { id: string; label: string }[] = [
  { id: "", label: "Arrivee" },
  { id: "navy", label: "Navy" },
  { id: "blue", label: "Blue" },
  { id: "green", label: "Green" },
  { id: "teal", label: "Teal" },
  { id: "orange", label: "Orange" },
  { id: "black", label: "Black" },
];

type Desk = "admin" | "counsellor" | "guard" | "reception" | "finance" | null | undefined;
export const DESK_KEY = "arrivee-desk";

/** Each dashboard's colour (the guide's page 4), as the accent its "Arrivee" swatch shows */
export const DESK_ACCENT: Record<string, string> = { admin: "navy", counsellor: "green", reception: "teal", guard: "orange", finance: "blue" };

/** The dashboard's colour on <html> (globals.css [data-desk]); the admin's is the default look */
export function applyDesk(desk: Desk) {
  const root = document.documentElement;
  if (desk && desk !== "admin") root.dataset.desk = desk;
  else delete root.dataset.desk;
  try { if (desk) localStorage.setItem(DESK_KEY, desk); } catch { /* storage off */ }
}

export const THEMES: { id: ThemeMode; label: string; hint: string }[] = [
  { id: "light", label: "Light", hint: "Clean and bright" },
  { id: "dark", label: "Dark", hint: "Easy on the eyes in low light" },
  { id: "system", label: "System", hint: "Follows your device" },
];

export const prefersDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

/** Puts a look on the page now */
export function applyPrefs(p: Prefs) {
  const root = document.documentElement;
  root.classList.toggle("theme-dark", p.theme === "dark" || (p.theme === "system" && prefersDark()));
  // An accent no longer offered (Forest, Maroon, Plum, Rose before the brand guide) falls back to the default look
  if (p.accent && ACCENTS.some((a) => a.id === p.accent)) root.dataset.accent = p.accent;
  else delete root.dataset.accent;
}

/** Takes the look off again (sign-in screens keep the default) */
export function clearPrefs() {
  document.documentElement.classList.remove("theme-dark");
  delete document.documentElement.dataset.accent;
  delete document.documentElement.dataset.desk;
}

export function rememberPrefs(p: Prefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* storage off: the server copy still loads */ }
}

/** The last look on this device, for before the server answers */
export function rememberedPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "null") as Partial<Prefs> | null;
    return { ...DEFAULT_PREFS, ...p };
  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * Runs before the page paints (app/layout.tsx), on the signed-in pages only, so the chosen look shows
 * without a flash of the default one.
 */
export const PREPAINT = `(function(){try{if(!/^\\/(admission|gate|reception|finance)(\\/|$)/.test(location.pathname))return;var r=document.documentElement,d=localStorage.getItem("${DESK_KEY}");if(d&&d!=="admin")r.dataset.desk=d;var p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||"null");if(!p)return;if(p.theme==="dark"||(p.theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))r.classList.add("theme-dark");if(p.accent)r.dataset.accent=p.accent;}catch(e){}})();`;
