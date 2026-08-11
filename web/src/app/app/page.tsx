import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { DashboardOverview } from "@/components/dashboard-overview";

export const metadata: Metadata = { title: "CRM Paneli" };

export default function DashboardPage() {
  return (
    <CrmShell active="overview">
      <DashboardOverview />
    </CrmShell>
  );
}
