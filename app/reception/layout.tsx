import { AdminShell } from "@/components/setup/shell";

// The reception desk: reception and the admin. Same frame and look as the gate and admissions, its own menu.
export default function ReceptionLayout({ children }: LayoutProps<"/reception">) {
  return <AdminShell area="reception">{children}</AdminShell>;
}
