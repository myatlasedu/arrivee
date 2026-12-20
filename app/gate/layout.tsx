import { AdminShell } from "@/components/setup/shell";

// The gate: guards, reception and the admin at the desk. Same frame and look as the admissions pages, its own menu.
export default function GateLayout({ children }: LayoutProps<"/gate">) {
  return <AdminShell area="gate">{children}</AdminShell>;
}
