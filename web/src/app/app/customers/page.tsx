import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { CustomersWorkspace } from "@/components/customers-workspace";

export const metadata: Metadata = { title: "Müşteriler" };

export default function CustomersPage() {
  return (
    <CrmShell active="customers">
      <CustomersWorkspace />
    </CrmShell>
  );
}
