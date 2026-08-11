import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { NotificationsWorkspace } from "@/components/notifications-workspace";

export const metadata: Metadata = { title: "Bildirim Merkezi" };

export default function NotificationsPage() {
  return (
    <CrmShell active="tasks">
      <NotificationsWorkspace />
    </CrmShell>
  );
}
