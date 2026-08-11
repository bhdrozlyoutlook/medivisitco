"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type DashboardData = {
  generatedAt: string;
  timeZone: string;
  metrics: {
    todayVisits: number;
    activeCustomers: number;
    monthCompleted: number;
    monthVisits: number;
    completionRate: number;
  };
  todaySchedule: Array<{
    id: string;
    title: string;
    status: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
    scheduledAt: string | null;
    customer: { id: string; name: string; address: string | null };
    assignedUser: { id: string; displayName: string } | null;
  }>;
  recentCustomers: Array<{ id: string; name: string; createdAt: string }>;
  weeklyPerformance: Array<{ date: string; total: number; completed: number }>;
};

const statusText = {
  PLANNED: "Planlandı",
  IN_PROGRESS: "Devam ediyor",
  COMPLETED: "Tamamlandı",
  CANCELLED: "İptal edildi",
} as const;

function messageOf(payload: unknown) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Dashboard verileri alınamadı.";
}

function greeting(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Günaydın";
  if (hour < 18) return "İyi günler";
  return "İyi akşamlar";
}

export function DashboardOverview() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/crm/dashboard/overview", { cache: "no-store" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload));
      setData(payload as DashboardData);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Dashboard verileri alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/crm/dashboard/overview", { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(messageOf(payload));
        return payload as DashboardData;
      })
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Dashboard verileri alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const now = data ? new Date(data.generatedAt) : new Date();
  const metrics = data?.metrics;
  const maxWeekly = Math.max(1, ...(data?.weeklyPerformance.map((day) => day.total) ?? [1]));

  return (
    <>
      <header className="dashboard-header">
        <div>
          <small>{new Intl.DateTimeFormat("tr-TR", { dateStyle: "full", timeZone: data?.timeZone }).format(now)}</small>
          <h1>{greeting(now)}, Burak</h1>
          <p>{metrics?.todayVisits ? `Bugün ekibinizin ${metrics.todayVisits} planlı ziyareti var.` : "Bugün için planlanmış ziyaret bulunmuyor."}</p>
        </div>
        <div className="dashboard-actions"><button className="icon-button" aria-label="Dashboard'u yenile" onClick={refresh} disabled={loading}>↻</button><Link className="button button-primary" href="/app/visits">+ Ziyaret planla</Link></div>
      </header>

      {error && <p className="customers-message error" role="alert">{error}</p>}

      <div className="dashboard-metrics">
        <article><span>Bugünkü ziyaret</span><strong>{loading && !data ? "—" : String(metrics?.todayVisits ?? 0).padStart(2, "0")}</strong><small>Bugünün saha programı</small></article>
        <article><span>Aktif müşteri</span><strong>{loading && !data ? "—" : metrics?.activeCustomers ?? 0}</strong><small className="positive">PostgreSQL’deki güncel kayıt</small></article>
        <article><span>Bu ay tamamlanan</span><strong>{loading && !data ? "—" : metrics?.monthCompleted ?? 0}</strong><small>{metrics?.monthVisits ?? 0} planlı ziyaretten</small></article>
        <article className="rate-card"><span>Tamamlanma oranı</span><strong>{loading && !data ? "—" : `%${metrics?.completionRate ?? 0}`}</strong><div className="rate-bar"><i style={{ width: `${metrics?.completionRate ?? 0}%` }} /></div></article>
      </div>

      <div className="dashboard-grid">
        <article className="dashboard-panel schedule-panel">
          <div className="dashboard-panel-title"><div><h2>Bugünün programı</h2><p>Planlanan ziyaretlerin güncel durumu</p></div><Link href="/app/visits">Tüm ziyaretler →</Link></div>
          <div className="schedule-list">
            {loading && !data ? <p className="dashboard-empty">Program yükleniyor…</p> : !data?.todaySchedule.length ? <div className="dashboard-empty"><strong>Bugün için ziyaret yok</strong><span>Yeni bir ziyaret planlayarak programı oluşturabilirsiniz.</span><Link href="/app/visits">Ziyaret planla →</Link></div> : data.todaySchedule.map((visit) => {
              const tone = visit.status === "COMPLETED" ? "done" : visit.status === "IN_PROGRESS" ? "active" : "planned";
              return <div className="schedule-row" key={visit.id}><time>{visit.scheduledAt ? new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: data.timeZone }).format(new Date(visit.scheduledAt)) : "--:--"}</time><i className={`schedule-dot ${tone}`}/><div><strong>{visit.customer.name}</strong><small>{visit.title}{visit.customer.address ? ` · ${visit.customer.address}` : ""}</small></div><b className={tone}>{statusText[visit.status]}</b><Link href="/app/visits" aria-label={`${visit.customer.name} ziyaretini aç`}>→</Link></div>;
            })}
          </div>
        </article>

        <article className="dashboard-panel activity-panel">
          <div className="dashboard-panel-title"><div><h2>Son müşteriler</h2><p>En son eklenen CRM kayıtları</p></div><Link href="/app/customers">Tümü →</Link></div>
          {loading && !data ? <p className="dashboard-empty">Müşteriler yükleniyor…</p> : !data?.recentCustomers.length ? <div className="dashboard-empty"><strong>Henüz müşteri yok</strong><Link href="/app/customers">İlk müşteriyi ekle →</Link></div> : data.recentCustomers.map((customer, index) => (
            <div className="activity-item" key={customer.id}><i className={`avatar ${index % 3 === 0 ? "teal-bg" : index % 3 === 1 ? "blue-bg" : "sand-bg"}`}>{customer.name.slice(0, 2).toUpperCase()}</i><p><strong>{customer.name}</strong> müşteri kayıtlarına eklendi.<small>{new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeZone: data.timeZone }).format(new Date(customer.createdAt))}</small></p></div>
          ))}
        </article>

        <article className="dashboard-panel chart-panel">
          <div className="dashboard-panel-title"><div><h2>Ziyaret performansı</h2><p>Son 7 gün · toplam ve tamamlanan ziyaretler</p></div><button onClick={refresh} disabled={loading}>Yenile ↻</button></div>
          <div className="chart" aria-label="Son yedi günlük gerçek ziyaret grafiği">
            {(data?.weeklyPerformance ?? Array.from({ length: 7 }, (_, index) => ({ date: String(index), total: 0, completed: 0 }))).map((day, index) => (
              <span className={index === 6 ? "today" : ""} style={{ height: `${Math.max(day.total ? 18 : 4, (day.total / maxWeekly) * 100)}%` }} key={day.date} title={`${day.total} ziyaret, ${day.completed} tamamlandı`}><i style={{ height: `${day.total ? (day.completed / day.total) * 100 : 0}%` }} /></span>
            ))}
          </div>
          <div className="chart-labels">{(data?.weeklyPerformance ?? []).map((day) => <span key={day.date}>{new Intl.DateTimeFormat("tr-TR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day.date}T12:00:00Z`))}</span>)}</div>
        </article>
      </div>
    </>
  );
}
