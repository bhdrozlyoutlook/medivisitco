import type { Metadata } from "next";
import { CrmShell } from "@/components/crm-shell";
import { TasksWorkspace } from "@/components/tasks-workspace";

export const metadata: Metadata = { title: "Görevler ve Hatırlatmalar" };

export default function TasksPage() {
  return (
    <CrmShell active="tasks">
      <TasksWorkspace />
    </CrmShell>
  );
}
