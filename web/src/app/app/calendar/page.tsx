import type { Metadata } from "next";
import { CalendarWorkspace } from "@/components/calendar-workspace";
import { CrmShell } from "@/components/crm-shell";

export const metadata: Metadata = { title: "Takvim" };

export default function CalendarPage() {
  return (
    <CrmShell active="calendar">
      <CalendarWorkspace />
    </CrmShell>
  );
}
