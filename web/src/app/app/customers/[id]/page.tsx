import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { CustomerProfileWorkspace } from "@/components/customer-profile-workspace";

export const metadata: Metadata = { title: "Müşteri Detayı" };

export default async function CustomerDetailPage({ params }: PageProps<"/app/customers/[id]">) {
  const { id } = await params;
  return (
    <CrmShell active="customers">
      <CustomerProfileWorkspace customerId={id} />
    </CrmShell>
  );
}
