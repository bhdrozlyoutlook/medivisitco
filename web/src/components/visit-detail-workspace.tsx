"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

type VisitStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
type VisitOutcome = "POSITIVE" | "FOLLOW_UP" | "NO_DECISION" | "NEGATIVE" | "NO_SHOW" | "OTHER";
type TeamUser = { id: string; displayName: string; isActive: boolean };
type VisitTask = {
  id: string;
  title: string;
  description: string | null;
  status: "OPEN" | "COMPLETED";
  dueAt: string | null;
  assignedUser: { id: string; displayName: string } | null;
};
type VisitDetail = {
  id: string;
  title: string;
  notes: string | null;
  status: VisitStatus;
  outcome: VisitOutcome | null;
  resultSummary: string | null;
  nextAction: string | null;
  followUpAt: string | null;
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  customer: { id: string; name: string; email: string | null; phone: string | null; address: string | null };
  assignedUser: { id: string; displayName: string; email: string } | null;
  tasks: VisitTask[];
};
type CursorPage<T> = { data: T[]; page: { nextCursor: string | null; hasMore: boolean } };

const statusLabels: Record<VisitStatus, string> = {
  PLANNED: "Planlandı",
  IN_PROGRESS: "Devam ediyor",
  COMPLETED: "Tamamlandı",
  CANCELLED: "İptal edildi",
};

const outcomeLabels: Record<VisitOutcome, string> = {
  POSITIVE: "Olumlu",
  FOLLOW_UP: "Takip gerekli",
  NO_DECISION: "Karar verilmedi",
  NEGATIVE: "Olumsuz",
  NO_SHOW: "Görüşme gerçekleşmedi",
  OTHER: "Diğer",
};

function messageOf(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) return message.join(" ");
  }
  return fallback;
}

function dateTime(value: string | null) {
  if (!value) return "Belirtilmedi";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function duration(startedAt: string | null, completedAt: string | null) {
  if (!startedAt) return "Henüz başlamadı";
  const end = completedAt ? new Date(completedAt) : new Date();
  const minutes = Math.max(0, Math.round((end.getTime() - new Date(startedAt).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} dakika`;
  return `${Math.floor(minutes / 60)} sa ${minutes % 60} dk`;
}

export function VisitDetailWorkspace({ visitId }: { visitId: string }) {
  const [visit, setVisit] = useState<VisitDetail | null>(null);
  const [team, setTeam] = useState<TeamUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resultModal, setResultModal] = useState(false);
  const [createTask, setCreateTask] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`/api/crm/visits/${visitId}`, { cache: "no-store" }),
      fetch("/api/crm/users?limit=100", { cache: "no-store" }),
    ])
      .then(async ([visitResponse, usersResponse]) => {
        const visitPayload: unknown = await visitResponse.json().catch(() => null);
        const usersPayload: unknown = await usersResponse.json().catch(() => null);
        if (!visitResponse.ok) throw new Error(messageOf(visitPayload, "Ziyaret detayı alınamadı."));
        if (!usersResponse.ok) throw new Error(messageOf(usersPayload, "Ekip bilgisi alınamadı."));
        return { visit: visitPayload as VisitDetail, users: usersPayload as CursorPage<TeamUser> };
      })
      .then((result) => {
        if (cancelled) return;
        setVisit(result.visit);
        setTeam(result.users.data.filter((user) => user.isActive));
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Ziyaret detayı alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [visitId]);

  const openTasks = useMemo(() => visit?.tasks.filter((task) => task.status === "OPEN").length ?? 0, [visit]);

  async function startVisit() {
    if (!visit || !window.confirm("Ziyareti şimdi başlatmak istiyor musunuz?")) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/crm/visits/${visit.id}/start`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload, "Ziyaret başlatılamadı."));
      setVisit(payload as VisitDetail);
      setNotice("Ziyaret başlatıldı. Görüşme bittiğinde sonucu kaydedebilirsiniz.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ziyaret başlatılamadı.");
    } finally {
      setSaving(false);
    }
  }

  function openResult() {
    setCreateTask(false);
    setResultModal(true);
    setError("");
  }

  async function saveResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!visit) return;
    setSaving(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const nextAction = String(form.get("nextAction") ?? "").trim();
    const followUpAt = String(form.get("followUpAt") ?? "");
    const payload = {
      outcome: String(form.get("outcome")) as VisitOutcome,
      resultSummary: String(form.get("resultSummary") ?? "").trim(),
      nextAction: nextAction || null,
      followUpAt: followUpAt ? new Date(followUpAt).toISOString() : null,
      ...(visit.status === "IN_PROGRESS" ? {
        createFollowUpTask: createTask,
        followUpAssignedUserId: String(form.get("followUpAssignedUserId") ?? "") || undefined,
      } : {}),
    };
    try {
      const completing = visit.status === "IN_PROGRESS";
      const response = await fetch(`/api/crm/visits/${visit.id}/${completing ? "complete" : "result"}`, {
        method: completing ? "POST" : "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const responsePayload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(responsePayload, "Ziyaret sonucu kaydedilemedi."));
      setVisit(responsePayload as VisitDetail);
      setResultModal(false);
      setNotice(completing ? "Ziyaret tamamlandı ve sonucu kaydedildi." : "Ziyaret sonucu güncellendi.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ziyaret sonucu kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  if (loading && !visit) return <div className="profile-loading">Ziyaret detayı PostgreSQL’den alınıyor…</div>;
  if (!visit) return <><Link className="profile-back" href="/app/visits">← Ziyaretlere dön</Link><p className="customers-message error" role="alert">{error || "Ziyaret bulunamadı."}</p></>;

  return (
    <>
      <Link className="profile-back" href="/app/visits">← Ziyaretlere dön</Link>
      <header className="visit-detail-header">
        <div>
          <div className="visit-detail-eyebrow"><span className={`visit-status ${visit.status.toLowerCase()}`}>{statusLabels[visit.status]}</span><small>ZİYARET KAYDI</small></div>
          <h1>{visit.title}</h1>
          <p><Link href={`/app/customers/${visit.customer.id}`}>{visit.customer.name}</Link> · {dateTime(visit.scheduledAt)}</p>
        </div>
        <div className="visit-detail-actions">
          {visit.status === "PLANNED" && <button className="button button-primary" onClick={startVisit} disabled={saving}>Ziyareti başlat</button>}
          {visit.status === "IN_PROGRESS" && <button className="button button-primary" onClick={openResult} disabled={saving}>Ziyareti sonuçlandır</button>}
          {visit.status === "COMPLETED" && <button className="button visit-edit-result" onClick={openResult} disabled={saving}>Sonucu düzenle</button>}
        </div>
      </header>

      {error && <p className="customers-message error" role="alert">{error}</p>}
      {notice && <p className="customers-message success" role="status">{notice}</p>}

      <section className="visit-detail-summary">
        <article><span>Planlanan zaman</span><strong>{dateTime(visit.scheduledAt)}</strong></article>
        <article><span>Başlangıç</span><strong>{dateTime(visit.startedAt)}</strong></article>
        <article><span>Süre</span><strong>{duration(visit.startedAt, visit.completedAt)}</strong></article>
        <article><span>Açık takip</span><strong>{openTasks}</strong></article>
      </section>

      <div className="visit-detail-layout">
        <div className="visit-detail-main">
          <section className="visit-result-card">
            <header><div><small>GÖRÜŞME SONUCU</small><h2>Ziyaret sonucu</h2></div>{visit.outcome && <span className={`visit-outcome ${visit.outcome.toLowerCase()}`}>{outcomeLabels[visit.outcome]}</span>}</header>
            {visit.status !== "COMPLETED" ? <div className="visit-result-empty"><i>◇</i><strong>Sonuç henüz kaydedilmedi</strong><p>Ziyareti başlatıp görüşme tamamlandığında sonucu, sonraki aksiyonu ve takip tarihini kaydedin.</p></div> : <dl className="visit-result-content"><div><dt>Sonuç özeti</dt><dd>{visit.resultSummary || "Özet eklenmemiş."}</dd></div><div><dt>Sonraki aksiyon</dt><dd>{visit.nextAction || "Sonraki aksiyon belirlenmemiş."}</dd></div><div><dt>Takip tarihi</dt><dd>{dateTime(visit.followUpAt)}</dd></div></dl>}
          </section>

          <section className="visit-followup-card">
            <header><div><small>TAKİP PLANI</small><h2>Bağlı görevler</h2></div><div className="visit-followup-actions"><span>{visit.tasks.length} görev</span><Link href="/app/tasks">Tümünü aç →</Link></div></header>
            {!visit.tasks.length ? <div className="visit-followup-empty">Bu ziyarete bağlı takip görevi bulunmuyor.</div> : <div className="visit-followup-list">{visit.tasks.map((task) => <article className={task.status === "COMPLETED" ? "completed" : ""} key={task.id}><i>{task.status === "COMPLETED" ? "✓" : "□"}</i><div><strong>{task.title}</strong><p>{task.description || "Açıklama bulunmuyor."}</p><small>{dateTime(task.dueAt)}{task.assignedUser ? ` · ${task.assignedUser.displayName}` : ""}</small></div><span>{task.status === "COMPLETED" ? "Tamamlandı" : "Açık"}</span></article>)}</div>}
          </section>
        </div>

        <aside className="visit-detail-side">
          <section><header><h2>Müşteri</h2><Link href={`/app/customers/${visit.customer.id}`}>Profili aç →</Link></header><h3>{visit.customer.name}</h3><dl><div><dt>E-posta</dt><dd>{visit.customer.email || "Eklenmemiş"}</dd></div><div><dt>Telefon</dt><dd>{visit.customer.phone || "Eklenmemiş"}</dd></div><div><dt>Adres</dt><dd>{visit.customer.address || "Eklenmemiş"}</dd></div></dl></section>
          <section><header><h2>Ziyaret bilgileri</h2></header><dl><div><dt>Sorumlu</dt><dd>{visit.assignedUser?.displayName || "Atanmamış"}</dd></div><div><dt>Planlanan</dt><dd>{dateTime(visit.scheduledAt)}</dd></div><div><dt>Tamamlanma</dt><dd>{dateTime(visit.completedAt)}</dd></div></dl></section>
          <section><header><h2>Hazırlık notu</h2></header><p className="visit-preparation-note">{visit.notes || "Hazırlık notu eklenmemiş."}</p></section>
        </aside>
      </div>

      {resultModal && <div className="customer-modal-backdrop" role="presentation"><section className="customer-modal visit-result-modal" role="dialog" aria-modal="true" aria-labelledby="result-modal-title"><header><div><small>{visit.status === "IN_PROGRESS" ? "ZİYARETİ TAMAMLA" : "SONUCU GÜNCELLE"}</small><h2 id="result-modal-title">Görüşme sonucunu kaydet</h2></div><button onClick={() => setResultModal(false)} aria-label="Pencereyi kapat">×</button></header><form key={`${visit.id}-${visit.completedAt}`} onSubmit={saveResult}><label>Görüşme sonucu<select name="outcome" defaultValue={visit.outcome ?? ""} required autoFocus><option value="" disabled>Sonuç seçin</option>{Object.entries(outcomeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label>Sonuç özeti<textarea name="resultSummary" defaultValue={visit.resultSummary ?? ""} rows={4} maxLength={10000} placeholder="Görüşmede ne konuşuldu, hangi kararlar alındı?" required /></label><label>Sonraki aksiyon<input name="nextAction" defaultValue={visit.nextAction ?? ""} maxLength={500} placeholder="Örn. Teklif dosyasını gönder" required={createTask} /></label><div className="customer-form-row"><label>Takip tarihi<input name="followUpAt" type="datetime-local" defaultValue={toLocalInput(visit.followUpAt)} required={createTask} /></label><label>Takip sorumlusu<select name="followUpAssignedUserId" defaultValue={visit.assignedUser?.id ?? ""} disabled={visit.status !== "IN_PROGRESS" || !createTask}><option value="">Atanmamış</option>{team.map((member) => <option key={member.id} value={member.id}>{member.displayName}</option>)}</select></label></div>{visit.status === "IN_PROGRESS" && <label className="visit-create-task"><input type="checkbox" checked={createTask} onChange={(event) => setCreateTask(event.target.checked)} /><span><strong>Takip görevi oluştur</strong><small>Sonraki aksiyonu seçilen tarihe otomatik görev olarak ekler.</small></span></label>}<footer><button type="button" onClick={() => setResultModal(false)}>Vazgeç</button><button className="button button-primary" disabled={saving}>{saving ? "Kaydediliyor…" : visit.status === "IN_PROGRESS" ? "Ziyareti tamamla" : "Sonucu güncelle"}</button></footer></form></section></div>}
    </>
  );
}
