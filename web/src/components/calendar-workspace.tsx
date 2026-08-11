"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type VisitStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
type CalendarVisit = {
  id: string;
  title: string;
  status: VisitStatus;
  scheduledAt: string | null;
  customer: { id: string; name: string };
  assignedUser: { id: string; displayName: string } | null;
};
type VisitPage = {
  data: CalendarVisit[];
  page: { nextCursor: string | null; hasMore: boolean };
};

const weekDays = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const statusLabels: Record<VisitStatus, string> = {
  PLANNED: "Planlandı",
  IN_PROGRESS: "Devam ediyor",
  COMPLETED: "Tamamlandı",
  CANCELLED: "İptal edildi",
};

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function monthBounds(month: Date) {
  const from = new Date(month.getFullYear(), month.getMonth(), 1);
  const to = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

function calendarDays(month: Date) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - mondayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

async function fetchMonthVisits(month: Date): Promise<CalendarVisit[]> {
  const { from, to } = monthBounds(month);
  const rows: CalendarVisit[] = [];
  let cursor: string | null = null;
  for (let pageIndex = 0; pageIndex < 10; pageIndex += 1) {
    const params = new URLSearchParams({ from, to, limit: "100" });
    if (cursor) params.set("cursor", cursor);
    const response = await fetch(`/api/crm/visits?${params}`, { cache: "no-store" });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = payload && typeof payload === "object" && "message" in payload
        ? (payload as { message?: unknown }).message
        : null;
      throw new Error(typeof message === "string" ? message : "Takvim verileri alınamadı.");
    }
    const page = payload as VisitPage;
    rows.push(...page.data);
    cursor = page.page.nextCursor;
    if (!cursor) break;
  }
  return rows;
}

export function CalendarWorkspace() {
  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedKey, setSelectedKey] = useState(() => dateKey(today));
  const [visits, setVisits] = useState<CalendarVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchMonthVisits(month)
      .then((rows) => {
        if (!cancelled) setVisits(rows);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Takvim verileri alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [month]);

  async function moveMonth(offset: number) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setLoading(true);
    setError("");
    setMonth(next);
    setSelectedKey(dateKey(next));
  }

  function goToday() {
    const current = new Date();
    setLoading(true);
    setError("");
    setMonth(new Date(current.getFullYear(), current.getMonth(), 1));
    setSelectedKey(dateKey(current));
  }

  function selectDay(day: Date) {
    setSelectedKey(dateKey(day));
    if (
      day.getMonth() !== month.getMonth() ||
      day.getFullYear() !== month.getFullYear()
    ) {
      setLoading(true);
      setError("");
      setMonth(new Date(day.getFullYear(), day.getMonth(), 1));
    }
  }

  const days = calendarDays(month);
  const selectedVisits = visits
    .filter((visit) => visit.scheduledAt && dateKey(new Date(visit.scheduledAt)) === selectedKey)
    .sort((left, right) => new Date(left.scheduledAt!).getTime() - new Date(right.scheduledAt!).getTime());
  const monthTitle = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(month);
  const selectedDate = new Date(`${selectedKey}T12:00:00`);

  return (
    <>
      <header className="customers-header calendar-header">
        <div><small>SAHA TAKVİMİ</small><h1>Takvim</h1><p>Planlanan müşteri ziyaretlerini aylık program üzerinde izleyin.</p></div>
        <Link className="button button-primary" href="/app/visits">+ Ziyaret planla</Link>
      </header>

      <section className="calendar-summary">
        <div><span>Bu ay toplam</span><strong>{visits.length}</strong></div>
        <div><span>Planlanan</span><strong>{visits.filter((visit) => visit.status === "PLANNED").length}</strong></div>
        <div><span>Devam eden</span><strong>{visits.filter((visit) => visit.status === "IN_PROGRESS").length}</strong></div>
        <div><span>Tamamlanan</span><strong>{visits.filter((visit) => visit.status === "COMPLETED").length}</strong></div>
      </section>

      {error && <p className="customers-message error" role="alert">{error}</p>}

      <div className="calendar-layout">
        <section className="calendar-panel">
          <header><button onClick={() => moveMonth(-1)} aria-label="Önceki ay">←</button><div><h2>{monthTitle}</h2><button onClick={goToday}>Bugün</button></div><button onClick={() => moveMonth(1)} aria-label="Sonraki ay">→</button></header>
          <div className="calendar-weekdays">{weekDays.map((day) => <span key={day}>{day}</span>)}</div>
          <div className={`calendar-grid ${loading ? "loading" : ""}`}>
            {days.map((day) => {
              const key = dateKey(day);
              const dayVisits = visits.filter((visit) => visit.scheduledAt && dateKey(new Date(visit.scheduledAt)) === key);
              const outside = day.getMonth() !== month.getMonth();
              const isToday = key === dateKey(today);
              return <button key={key} className={`${outside ? "outside" : ""} ${isToday ? "today" : ""} ${selectedKey === key ? "selected" : ""}`} onClick={() => selectDay(day)}><span>{day.getDate()}</span><div>{dayVisits.slice(0, 3).map((visit) => <i className={visit.status.toLowerCase()} key={visit.id} title={`${visit.customer.name}: ${visit.title}`}/>)}</div>{dayVisits.length > 3 && <small>+{dayVisits.length - 3}</small>}</button>;
            })}
          </div>
        </section>

        <aside className="calendar-agenda">
          <header><span>SEÇİLİ GÜN</span><h2>{new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long" }).format(selectedDate)}</h2><p>{selectedVisits.length} ziyaret</p></header>
          <div className="calendar-agenda-list">
            {loading ? <p className="calendar-agenda-empty">Program yükleniyor…</p> : !selectedVisits.length ? <div className="calendar-agenda-empty"><i>□</i><strong>Bu gün boş</strong><p>Seçili gün için planlanmış ziyaret bulunmuyor.</p><Link href="/app/visits">Ziyaret planla →</Link></div> : selectedVisits.map((visit) => <article key={visit.id}><time>{new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" }).format(new Date(visit.scheduledAt!))}</time><div><span className={`visit-status ${visit.status.toLowerCase()}`}>{statusLabels[visit.status]}</span><h3>{visit.customer.name}</h3><p>{visit.title}</p><small>{visit.assignedUser?.displayName || "Sorumlu atanmamış"}</small></div><Link href="/app/visits" aria-label={`${visit.title} ziyaretini aç`}>→</Link></article>)}
          </div>
        </aside>
      </div>
    </>
  );
}
