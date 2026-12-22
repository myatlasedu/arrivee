import { AdminShell } from "@/components/setup/shell";

// Finance: fee plans, payment accounts and the fees families pay. The same frame and look as the other areas, its own menu.
export default function FinanceLayout({ children }: LayoutProps<"/finance">) {
  return <AdminShell area="finance">{children}</AdminShell>;
}
