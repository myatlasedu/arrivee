// Settings > Preferences: light, dark or the device's, and an accent. Stored on keyed-backend
// (/api/preferences/arrivee/, common.UserPreference) and on this device, so the page opens in the right look.
// The colours live in globals.css: this file only sets .theme-dark and data-accent on <html>.

export type ThemeMode = "light" | "dark" | "system";
export type Prefs = { theme: ThemeMode; accent: string };

export const DEFAULT_PREFS: Prefs = { theme: "light", accent: "" };
export const PREFS_KEY = "arrivee-prefs";

/** "" is the default look; the others are data-accent values in globals.css */
export const ACCENTS: { id: string; label: string }[] = [
  { id: "", label: "Arrivee" },
  { id: "navy", label: "Navy" },
  { id: "black", label: "Black" },
  { id: "teal", label: "Teal" },
  { id: "forest", label: "Forest" },
  { id: "maroon", label: "Maroon" },
  { id: "plum", label: "Plum" },
  { id: "rose", label: "Rose" },
];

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
  // An accent no longer offered (Indigo, before Black took its place) falls back to the default look
  if (p.accent && ACCENTS.some((a) => a.id === p.accent)) root.dataset.accent = p.accent;
  else delete root.dataset.accent;
}

/** Takes the look off again (sign-in screens keep the default) */
export function clearPrefs() {
  document.documentElement.classList.remove("theme-dark");
  delete document.documentElement.dataset.accent;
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
export const PREPAINT = `(function(){try{if(!/^\\/admission(\\/|$)/.test(location.pathname))return;var p=JSON.parse(localStorage.getItem("${PREFS_KEY}")||"null");if(!p)return;var r=document.documentElement;if(p.theme==="dark"||(p.theme==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))r.classList.add("theme-dark");if(p.accent)r.dataset.accent=p.accent;}catch(e){}})();`;
