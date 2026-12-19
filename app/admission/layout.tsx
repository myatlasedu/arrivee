import { AdminShell } from "@/components/setup/shell";

export default function AdmissionLayout({ children }: LayoutProps<"/admission">) {
  return <AdminShell>{children}</AdminShell>;
}
