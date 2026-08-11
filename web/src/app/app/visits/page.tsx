import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { VisitsWorkspace } from "@/components/visits-workspace";

export const metadata: Metadata = { title: "Ziyaretler" };

export default function VisitsPage() {
  return (
    <CrmShell active="visits">
      <VisitsWorkspace />
    </CrmShell>
  );
}
