import type { Metadata } from "next";
import { PreferencesScreen } from "@/components/account/preferences";

export const metadata: Metadata = { title: "Preferences" };

export default function PreferencesPage() {
  return <PreferencesScreen />;
}
