import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { SettingsWorkspace } from "@/components/settings-workspace";

export const metadata: Metadata = { title: "Firma Ayarları" };

export default function SettingsPage() {
  return (
    <CrmShell active="settings">
      <SettingsWorkspace />
    </CrmShell>
  );
}
