import type { Metadata } from "next";
import { PlatformAdminDashboard } from "@/components/platform-admin-dashboard";

export const metadata: Metadata = { title: "Platform Yönetimi" };

export default function PlatformAdminPage() {
  return <PlatformAdminDashboard />;
}
