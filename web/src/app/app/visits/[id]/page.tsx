import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { VisitDetailWorkspace } from "@/components/visit-detail-workspace";

export const metadata: Metadata = { title: "Ziyaret Detayı" };

export default async function VisitDetailPage({ params }: PageProps<"/app/visits/[id]">) {
  const { id } = await params;
  return (
    <CrmShell active="visits">
      <VisitDetailWorkspace visitId={id} />
    </CrmShell>
  );
}
