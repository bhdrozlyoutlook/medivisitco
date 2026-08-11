import Link from "next/link";
import { Brand } from "./brand";
import { NotificationBell } from "./notification-bell";

type CrmSection = "overview" | "customers" | "visits" | "tasks" | "users" | "calendar" | "reports" | "settings";

export function CrmShell({
  active,
  children,
}: {
  active: CrmSection;
  children: React.ReactNode;
}) {
  return (
    <main className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <Brand />
        <nav>
          <Link className={active === "overview" ? "active" : ""} href="/app"><span>◫</span> Genel Bakış</Link>
          <Link className={active === "customers" ? "active" : ""} href="/app/customers"><span>◎</span> Müşteriler</Link>
          <Link className={active === "visits" ? "active" : ""} href="/app/visits"><span>◇</span> Ziyaretler</Link>
          <Link className={active === "tasks" ? "active" : ""} href="/app/tasks"><span>✓</span> Görevler</Link>
          <Link className={active === "users" ? "active" : ""} href="/app/users"><span>◉</span> Ekip ve Roller</Link>
          <Link className={active === "calendar" ? "active" : ""} href="/app/calendar"><span>□</span> Takvim</Link>
          <Link className={active === "reports" ? "active" : ""} href="/app/reports"><span>≡</span> Raporlar</Link>
        </nav>
        <div className="sidebar-bottom">
          <Link className={active === "settings" ? "active" : ""} href="/app/settings"><span>⚙</span> Ayarlar</Link>
          <Link href="/"><span>←</span> Siteye dön</Link>
          <div className="dashboard-user"><i>BA</i><div><strong>Burak Aydın</strong><small>Yönetici</small></div><b>•••</b></div>
        </div>
      </aside>
      <section className="dashboard-main"><NotificationBell />{children}</section>
    </main>
  );
}
