"use client";

import { useEffect, useMemo, useState } from "react";

type Preset = "month" | "30" | "90" | "365";
type ReportData = {
  range: { from: string; to: string; timeZone: string };
  metrics: {
    totalVisits: number;
    completedVisits: number;
    completionRate: number;
    activeCustomers: number;
    reachedCustomers: number;
    averageDurationMinutes: number;
  };
  statusDistribution: {
    PLANNED: number;
    IN_PROGRESS: number;
    COMPLETED: number;
    CANCELLED: number;
  };
  dailyTrend: Array<{ day: string; total: number; completed: number }>;
  topCustomers: Array<{ customerId: string; name: string; visitCount: number }>;
  teamPerformance: Array<{
    userId: string;
    displayName: string;
    total: number;
    completed: number;
    completionRate: number;
  }>;
};

const presetLabels: Record<Preset, string> = {
  month: "Bu ay",
  "30": "Son 30 gün",
  "90": "Son 90 gün",
  "365": "Son 12 ay",
};

function presetRange(preset: Preset) {
  const now = new Date();
  const to = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const from = preset === "month"
    ? new Date(now.getFullYear(), now.getMonth(), 1)
    : new Date(now.getFullYear(), now.getMonth(), now.getDate() - Number(preset) + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

async function fetchReport(preset: Preset): Promise<ReportData> {
  const range = presetRange(preset);
  const params = new URLSearchParams(range);
  const response = await fetch(`/api/crm/reports/overview?${params}`, { cache: "no-store" });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload && typeof payload === "object" && "message" in payload
      ? (payload as { message?: unknown }).message
      : null;
    throw new Error(typeof message === "string" ? message : "Rapor verileri alınamadı.");
  }
  return payload as ReportData;
}

function csvCell(value: string | number) {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function ReportsWorkspace() {
  const [preset, setPreset] = useState<Preset>("30");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchReport("30")
      .then((report) => {
        if (!cancelled) setData(report);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Rapor verileri alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  async function changePreset(next: Preset) {
    setPreset(next);
    setLoading(true);
    setError("");
    try {
      setData(await fetchReport(next));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rapor verileri alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  function downloadCsv() {
    if (!data) return;
    const lines: Array<Array<string | number>> = [
      ["Medivisitco Ziyaret Raporu", presetLabels[preset]],
      ["Başlangıç", data.range.from],
      ["Bitiş", data.range.to],
      [],
      ["Özet", "Değer"],
      ["Toplam ziyaret", data.metrics.totalVisits],
      ["Tamamlanan ziyaret", data.metrics.completedVisits],
      ["Tamamlanma oranı (%)", data.metrics.completionRate],
      ["Aktif müşteri", data.metrics.activeCustomers],
      ["Ulaşılan müşteri", data.metrics.reachedCustomers],
      ["Ortalama süre (dk)", data.metrics.averageDurationMinutes],
      [],
      ["Ekip üyesi", "Toplam", "Tamamlanan", "Oran (%)"],
      ...data.teamPerformance.map((item) => [item.displayName, item.total, item.completed, item.completionRate]),
      [],
      ["Müşteri", "Ziyaret sayısı"],
      ...data.topCustomers.map((item) => [item.name, item.visitCount]),
    ];
    const csv = `\uFEFF${lines.map((line) => line.map(csvCell).join(",")).join("\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `medivisitco-rapor-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const maxTrend = Math.max(1, ...(data?.dailyTrend.map((day) => day.total) ?? [1]));
  const maxCustomer = Math.max(1, ...(data?.topCustomers.map((item) => item.visitCount) ?? [1]));
  const donut = useMemo(() => {
    const status = data?.statusDistribution;
    const total = status ? Object.values(status).reduce((sum, count) => sum + count, 0) : 0;
    if (!status || !total) return "#e8eeee";
    const completed = (status.COMPLETED / total) * 100;
    const progress = completed + (status.IN_PROGRESS / total) * 100;
    const planned = progress + (status.PLANNED / total) * 100;
    return `conic-gradient(#2ca68e 0 ${completed}%, #e1a34f ${completed}% ${progress}%, #7198b1 ${progress}% ${planned}%, #bd6a63 ${planned}% 100%)`;
  }, [data]);

  return (
    <>
      <header className="customers-header reports-header">
        <div><small>PERFORMANS ANALİZİ</small><h1>Raporlar</h1><p>Ziyaret sonuçlarını, müşteri temasını ve ekip performansını ölçün.</p></div>
        <div className="reports-header-actions"><select value={preset} onChange={(event) => changePreset(event.target.value as Preset)} disabled={loading}>{Object.entries(presetLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><button className="button button-primary" onClick={downloadCsv} disabled={!data}>↓ CSV indir</button></div>
      </header>
      {error && <p className="customers-message error" role="alert">{error}</p>}

      <section className="report-metrics">
        <article><span>Toplam ziyaret</span><strong>{loading && !data ? "—" : data?.metrics.totalVisits ?? 0}</strong><small>{presetLabels[preset]}</small></article>
        <article><span>Tamamlanma oranı</span><strong>{loading && !data ? "—" : `%${data?.metrics.completionRate ?? 0}`}</strong><div><i style={{ width: `${data?.metrics.completionRate ?? 0}%` }}/></div></article>
        <article><span>Ulaşılan müşteri</span><strong>{loading && !data ? "—" : data?.metrics.reachedCustomers ?? 0}</strong><small>{data?.metrics.activeCustomers ?? 0} aktif müşteriden</small></article>
        <article><span>Ortalama ziyaret</span><strong>{loading && !data ? "—" : `${data?.metrics.averageDurationMinutes ?? 0} dk`}</strong><small>Başlatılan ve tamamlananlar</small></article>
      </section>

      <div className="reports-grid">
        <section className="report-panel trend-panel"><header><div><h2>Ziyaret trendi</h2><p>Dönem içindeki günlük toplam ve tamamlanan ziyaretler</p></div><span><i/> Tamamlanan</span></header>{!data?.dailyTrend.length ? <div className="report-empty">Bu dönemde grafik oluşturacak ziyaret yok.</div> : <><div className="report-trend-chart">{data.dailyTrend.map((day) => <div key={day.day} title={`${day.day}: ${day.total} ziyaret`}><span style={{ height: `${Math.max(7, (day.total / maxTrend) * 100)}%` }}><i style={{ height: `${day.total ? (day.completed / day.total) * 100 : 0}%` }}/></span></div>)}</div><div className="report-trend-axis"><span>{data.dailyTrend[0]?.day}</span><span>{data.dailyTrend.at(-1)?.day}</span></div></>}</section>

        <section className="report-panel status-panel"><header><div><h2>Durum dağılımı</h2><p>Ziyaretlerin güncel sonucu</p></div></header><div className="report-donut" style={{ background: donut }}><span><strong>%{data?.metrics.completionRate ?? 0}</strong><small>tamamlandı</small></span></div><ul><li><i className="completed"/>Tamamlandı <strong>{data?.statusDistribution.COMPLETED ?? 0}</strong></li><li><i className="progress"/>Devam ediyor <strong>{data?.statusDistribution.IN_PROGRESS ?? 0}</strong></li><li><i className="planned"/>Planlandı <strong>{data?.statusDistribution.PLANNED ?? 0}</strong></li><li><i className="cancelled"/>İptal <strong>{data?.statusDistribution.CANCELLED ?? 0}</strong></li></ul></section>

        <section className="report-panel customers-ranking"><header><div><h2>En çok ziyaret edilen müşteriler</h2><p>Seçili dönemdeki temas sıralaması</p></div></header>{!data?.topCustomers.length ? <div className="report-empty">Müşteri ziyareti bulunmuyor.</div> : data.topCustomers.map((customer, index) => <div className="ranking-row" key={customer.customerId}><b>{String(index + 1).padStart(2, "0")}</b><span><strong>{customer.name}</strong><i><em style={{ width: `${(customer.visitCount / maxCustomer) * 100}%` }}/></i></span><small>{customer.visitCount} ziyaret</small></div>)}</section>

        <section className="report-panel team-performance"><header><div><h2>Ekip performansı</h2><p>Atanan ziyaretlerde tamamlanma oranı</p></div></header>{!data?.teamPerformance.length ? <div className="report-empty">Sorumlu atanmış ziyaret bulunmuyor.</div> : <div className="team-report-table"><div><span>Ekip üyesi</span><span>Toplam</span><span>Tamamlanan</span><span>Oran</span></div>{data.teamPerformance.map((member) => <article key={member.userId}><strong>{member.displayName}</strong><span>{member.total}</span><span>{member.completed}</span><b>%{member.completionRate}</b></article>)}</div>}</section>
      </div>
    </>
  );
}
