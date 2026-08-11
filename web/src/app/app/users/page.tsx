import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { UsersWorkspace } from "@/components/users-workspace";

export const metadata: Metadata = { title: "Ekip ve Roller" };

export default function UsersPage() {
  return (
    <CrmShell active="users">
      <UsersWorkspace />
    </CrmShell>
  );
}
