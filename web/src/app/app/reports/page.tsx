import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { ReportsWorkspace } from "@/components/reports-workspace";

export const metadata: Metadata = { title: "Raporlar" };

export default function ReportsPage() {
  return (
    <CrmShell active="reports">
      <ReportsWorkspace />
    </CrmShell>
  );
}
