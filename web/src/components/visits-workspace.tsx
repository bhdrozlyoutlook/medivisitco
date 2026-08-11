"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type VisitStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
type Visit = {
  id: string;
  customerId: string;
  title: string;
  notes: string | null;
  status: VisitStatus;
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  customer: { id: string; name: string };
  assignedUser: { id: string; displayName: string } | null;
};
type Customer = { id: string; name: string };
type TeamUser = { id: string; displayName: string; isActive: boolean };
type CursorPage<T> = {
  data: T[];
  page: { nextCursor: string | null; hasMore: boolean };
};

const statusLabels: Record<VisitStatus, string> = {
  PLANNED: "Planlandı",
  IN_PROGRESS: "Devam ediyor",
  COMPLETED: "Tamamlandı",
  CANCELLED: "İptal edildi",
};

function messageOf(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) return message.join(" ");
  }
  return fallback;
}

function localDateTime(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function displayDate(value: string | null) {
  if (!value) return "Tarih belirlenmedi";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function VisitsWorkspace() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [teamUsers, setTeamUsers] = useState<TeamUser[]>([]);
  const [status, setStatus] = useState<VisitStatus | "">("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Visit | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/crm/visits?limit=20", { cache: "no-store" }),
      fetch("/api/crm/customers?limit=100", { cache: "no-store" }),
      fetch("/api/crm/users?limit=100", { cache: "no-store" }),
    ])
      .then(async ([visitsResponse, customersResponse, usersResponse]) => {
        const visitsPayload: unknown = await visitsResponse.json().catch(() => null);
        const customersPayload: unknown = await customersResponse.json().catch(() => null);
        const usersPayload: unknown = await usersResponse.json().catch(() => null);
        if (!visitsResponse.ok) throw new Error(messageOf(visitsPayload, "Ziyaretler alınamadı."));
        if (!customersResponse.ok) throw new Error(messageOf(customersPayload, "Müşteriler alınamadı."));
        if (!usersResponse.ok) throw new Error(messageOf(usersPayload, "Ekip kullanıcıları alınamadı."));
        return {
          visits: visitsPayload as CursorPage<Visit>,
          customers: customersPayload as CursorPage<Customer>,
          users: usersPayload as CursorPage<TeamUser>,
        };
      })
      .then((result) => {
        if (cancelled) return;
        setVisits(result.visits.data);
        setNextCursor(result.visits.page.nextCursor);
        setCustomers(result.customers.data);
        setTeamUsers(result.users.data.filter((user) => user.isActive));
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Ziyaret verileri alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  async function loadVisits(selectedStatus: VisitStatus | "", cursor?: string, append = false) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "20" });
    if (selectedStatus) params.set("status", selectedStatus);
    if (cursor) params.set("cursor", cursor);
    try {
      const response = await fetch(`/api/crm/visits?${params}`, { cache: "no-store" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload, "Ziyaretler alınamadı."));
      const page = payload as CursorPage<Visit>;
      setVisits((current) => append ? [...current, ...page.data] : page.data);
      setNextCursor(page.page.nextCursor);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ziyaretler alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  function changeStatus(nextStatus: VisitStatus | "") {
    setStatus(nextStatus);
    void loadVisits(nextStatus);
  }

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
    setError("");
  }

  function openEdit(visit: Visit) {
    setEditing(visit);
    setModalOpen(true);
    setError("");
  }

  async function saveVisit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const scheduledValue = String(form.get("scheduledAt") ?? "");
    const notes = String(form.get("notes") ?? "").trim();
    const payload = {
      customerId: String(form.get("customerId") ?? ""),
      title: String(form.get("title") ?? "").trim(),
      scheduledAt: scheduledValue ? new Date(scheduledValue).toISOString() : undefined,
      notes: notes || undefined,
      assignedUserId: String(form.get("assignedUserId") ?? "") || null,
    };
    try {
      const response = await fetch(
        editing ? `/api/crm/visits/${editing.id}` : "/api/crm/visits",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(result, "Ziyaret kaydedilemedi."));
      setModalOpen(false);
      setEditing(null);
      setNotice(editing ? "Ziyaret bilgileri güncellendi." : "Yeni ziyaret planlandı.");
      await loadVisits(status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ziyaret kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function startVisit(visit: Visit) {
    if (!window.confirm(`${visit.customer.name} ziyaretini şimdi başlatmak istiyor musunuz?`)) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/crm/visits/${visit.id}/start`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload, "Ziyaret durumu değiştirilemedi."));
      setNotice("Ziyaret başlatıldı. Sonucu ziyaret detayından kaydedebilirsiniz.");
      await loadVisits(status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ziyaret durumu değiştirilemedi.");
      setLoading(false);
    }
  }

  async function removeVisit(visit: Visit) {
    if (!window.confirm(`${visit.title} ziyaretini silmek istediğinize emin misiniz?`)) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/crm/visits/${visit.id}`, { method: "DELETE" });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        throw new Error(messageOf(payload, "Ziyaret silinemedi."));
      }
      setNotice("Ziyaret kaydı silindi.");
      await loadVisits(status);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ziyaret silinemedi.");
      setLoading(false);
    }
  }

  return (
    <>
      <header className="customers-header visits-header">
        <div><small>ZİYARET YÖNETİMİ</small><h1>Ziyaretler</h1><p>Saha programını planlayın ve her müşteri temasının sonucunu izleyin.</p></div>
        <button className="button button-primary" onClick={openCreate} disabled={!customers.length}>+ Ziyaret planla</button>
      </header>

      <section className="visits-summary">
        <div><span>Görüntülenen</span><strong>{visits.length}</strong></div>
        <div><span>Planlanan</span><strong>{visits.filter((visit) => visit.status === "PLANNED").length}</strong></div>
        <div><span>Devam eden</span><strong>{visits.filter((visit) => visit.status === "IN_PROGRESS").length}</strong></div>
        <div><span>Tamamlanan</span><strong>{visits.filter((visit) => visit.status === "COMPLETED").length}</strong></div>
      </section>

      <section className="visits-toolbar">
        <div className="visits-tabs">
          {(["", "PLANNED", "IN_PROGRESS", "COMPLETED"] as const).map((item) => (
            <button key={item || "ALL"} className={status === item ? "active" : ""} onClick={() => changeStatus(item)}>{item ? statusLabels[item] : "Tümü"}</button>
          ))}
        </div>
        <button onClick={() => loadVisits(status)} disabled={loading}>↻ Yenile</button>
      </section>

      {error && <p className="customers-message error" role="alert">{error}</p>}
      {notice && <p className="customers-message success" role="status">{notice}</p>}

      {!customers.length && !loading && (
        <div className="visits-customer-required"><strong>Önce bir müşteri ekleyin</strong><p>Ziyaret planlamak için aktif bir müşteri kaydı gereklidir.</p><Link href="/app/customers">Müşterilere git →</Link></div>
      )}

      <section className="visits-list">
        {loading && visits.length === 0 ? <div className="customers-empty"><b>Yükleniyor…</b><p>Ziyaret kayıtları PostgreSQL’den alınıyor.</p></div> : visits.length === 0 ? <div className="customers-empty"><i>◇</i><b>Bu durumda ziyaret bulunmuyor</b><p>Yeni bir ziyaret planlayabilir veya farklı durum filtresi seçebilirsiniz.</p>{customers.length > 0 && <button onClick={openCreate}>+ Ziyaret planla</button>}</div> : visits.map((visit) => (
          <article className="visit-card" key={visit.id}>
            <div className="visit-date-block"><span>{visit.scheduledAt ? new Intl.DateTimeFormat("tr-TR", { day: "2-digit" }).format(new Date(visit.scheduledAt)) : "--"}</span><small>{visit.scheduledAt ? new Intl.DateTimeFormat("tr-TR", { month: "short" }).format(new Date(visit.scheduledAt)) : "Tarih"}</small></div>
            <div className="visit-card-main"><div className="visit-card-title"><span className={`visit-status ${visit.status.toLowerCase()}`}>{statusLabels[visit.status]}</span><h2>{visit.title}</h2></div><p><strong>{visit.customer.name}</strong> · {displayDate(visit.scheduledAt)}</p>{visit.notes && <blockquote>{visit.notes}</blockquote>}<small>Sorumlu: {visit.assignedUser?.displayName || "Henüz atanmadı"}</small></div>
            <div className="visit-card-actions">
              {visit.status === "PLANNED" && <button className="visit-primary-action" onClick={() => startVisit(visit)} disabled={loading}>Başlat</button>}
              {visit.status === "IN_PROGRESS" && <Link className="visit-primary-action complete" href={`/app/visits/${visit.id}`}>Sonuçlandır</Link>}
              <Link href={`/app/visits/${visit.id}`}>Detay</Link>
              <button onClick={() => openEdit(visit)} disabled={loading}>Düzenle</button><button className="danger" onClick={() => removeVisit(visit)} disabled={loading}>Sil</button>
            </div>
          </article>
        ))}
        {nextCursor && <button className="customers-load-more" onClick={() => loadVisits(status, nextCursor, true)} disabled={loading}>{loading ? "Yükleniyor…" : "Daha fazla ziyaret göster"}</button>}
      </section>

      {modalOpen && (
        <div className="customer-modal-backdrop" role="presentation">
          <section className="customer-modal visit-modal" role="dialog" aria-modal="true" aria-labelledby="visit-modal-title">
            <header><div><small>{editing ? "ZİYARETİ DÜZENLE" : "YENİ PLAN"}</small><h2 id="visit-modal-title">{editing ? "Ziyaret bilgileri" : "Ziyaret planla"}</h2></div><button onClick={() => setModalOpen(false)} aria-label="Pencereyi kapat">×</button></header>
            <form key={editing?.id ?? "create"} onSubmit={saveVisit}>
              <label>Müşteri<select name="customerId" defaultValue={editing?.customerId ?? ""} required autoFocus><option value="" disabled>Müşteri seçin</option>{customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
              <label>Ziyaret başlığı<input name="title" defaultValue={editing?.title ?? ""} maxLength={200} placeholder="Örn. Ürün tanıtım görüşmesi" required /></label>
              <label>Sorumlu personel<select name="assignedUserId" defaultValue={editing?.assignedUser?.id ?? ""}><option value="">Henüz atama</option>{teamUsers.map((user) => <option key={user.id} value={user.id}>{user.displayName}</option>)}</select></label>
              <label>Planlanan tarih ve saat<input name="scheduledAt" type="datetime-local" defaultValue={localDateTime(editing?.scheduledAt)} /></label>
              <label>Hazırlık notu<textarea name="notes" rows={4} defaultValue={editing?.notes ?? ""} maxLength={10000} placeholder="Görüşme öncesi notlar ve hedefler" /></label>
              <footer><button type="button" onClick={() => setModalOpen(false)}>Vazgeç</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Kaydediliyor…" : editing ? "Değişiklikleri kaydet" : "Ziyareti planla"}</button></footer>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
