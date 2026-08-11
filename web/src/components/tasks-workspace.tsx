"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

type TaskStatus = "OPEN" | "COMPLETED";
type Task = {
  id: string;
  customerId: string;
  visitId: string | null;
  assignedUserId: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
  customer: { id: string; name: string };
  visit: { id: string; title: string; scheduledAt: string | null } | null;
  assignedUser: { id: string; displayName: string } | null;
};
type Customer = { id: string; name: string };
type Visit = { id: string; customerId: string; title: string; scheduledAt: string | null };
type TeamUser = { id: string; displayName: string; isActive: boolean };
type CursorPage<T> = { data: T[]; page: { nextCursor: string | null; hasMore: boolean } };
type TaskFilter = "all" | "open" | "overdue" | "today" | "completed";

function messageOf(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) return message.join(" ");
  }
  return fallback;
}

function dateTime(value: string | null) {
  if (!value) return "Tarih belirlenmedi";
  return new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function toLocalInput(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function isOverdue(task: Task) {
  return task.status === "OPEN" && Boolean(task.dueAt) && new Date(task.dueAt as string) < new Date();
}

function isToday(task: Task) {
  if (task.status !== "OPEN" || !task.dueAt) return false;
  const due = new Date(task.dueAt);
  const now = new Date();
  return due.getFullYear() === now.getFullYear() && due.getMonth() === now.getMonth() && due.getDate() === now.getDate();
}

async function getPage<T>(url: string): Promise<CursorPage<T>> {
  const response = await fetch(url, { cache: "no-store" });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(messageOf(payload, "Veriler alınamadı."));
  return payload as CursorPage<T>;
}

export function TasksWorkspace() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [team, setTeam] = useState<TeamUser[]>([]);
  const [filter, setFilter] = useState<TaskFilter>("open");
  const [assignee, setAssignee] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [selectedCustomer, setSelectedCustomer] = useState("");

  async function loadTasks() {
    setLoading(true);
    setError("");
    try {
      const result = await getPage<Task>("/api/crm/tasks?limit=100");
      setTasks(result.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Görevler alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getPage<Task>("/api/crm/tasks?limit=100"),
      getPage<Customer>("/api/crm/customers?limit=100"),
      getPage<Visit>("/api/crm/visits?limit=100"),
      getPage<TeamUser>("/api/crm/users?limit=100"),
    ])
      .then(([taskPage, customerPage, visitPage, teamPage]) => {
        if (cancelled) return;
        setTasks(taskPage.data);
        setCustomers(customerPage.data);
        setVisits(visitPage.data);
        setTeam(teamPage.data.filter((user) => user.isActive));
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Görev verileri alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  const counts = useMemo(() => ({
    open: tasks.filter((task) => task.status === "OPEN").length,
    overdue: tasks.filter(isOverdue).length,
    today: tasks.filter(isToday).length,
    completed: tasks.filter((task) => task.status === "COMPLETED").length,
  }), [tasks]);

  const visibleTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("tr-TR");
    return tasks
      .filter((task) => {
        if (filter === "open" && task.status !== "OPEN") return false;
        if (filter === "completed" && task.status !== "COMPLETED") return false;
        if (filter === "overdue" && !isOverdue(task)) return false;
        if (filter === "today" && !isToday(task)) return false;
        if (assignee === "unassigned" && task.assignedUserId) return false;
        if (assignee && assignee !== "unassigned" && task.assignedUserId !== assignee) return false;
        if (normalizedQuery && !`${task.title} ${task.description ?? ""} ${task.customer.name}`.toLocaleLowerCase("tr-TR").includes(normalizedQuery)) return false;
        return true;
      })
      .sort((left, right) => {
        if (left.status !== right.status) return left.status === "OPEN" ? -1 : 1;
        if (!left.dueAt && !right.dueAt) return right.createdAt.localeCompare(left.createdAt);
        if (!left.dueAt) return 1;
        if (!right.dueAt) return -1;
        return left.dueAt.localeCompare(right.dueAt);
      });
  }, [assignee, filter, query, tasks]);

  const customerVisits = useMemo(() => visits.filter((visit) => visit.customerId === selectedCustomer), [selectedCustomer, visits]);

  function openTask(task: Task | null) {
    setEditing(task);
    setSelectedCustomer(task?.customerId ?? customers[0]?.id ?? "");
    setModalOpen(true);
    setError("");
    setNotice("");
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const dueAt = String(form.get("dueAt") ?? "");
    const description = String(form.get("description") ?? "").trim();
    const payload = {
      customerId: String(form.get("customerId") ?? ""),
      visitId: String(form.get("visitId") ?? "") || null,
      assignedUserId: String(form.get("assignedUserId") ?? "") || null,
      title: String(form.get("title") ?? "").trim(),
      description: description || null,
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
    };
    try {
      const response = await fetch(editing ? `/api/crm/tasks/${editing.id}` : "/api/crm/tasks", {
        method: editing ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(result, "Görev kaydedilemedi."));
      setModalOpen(false);
      setEditing(null);
      setNotice(editing ? "Görev güncellendi." : "Yeni görev oluşturuldu.");
      await loadTasks();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Görev kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function changeTaskStatus(task: Task) {
    const action = task.status === "OPEN" ? "complete" : "reopen";
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/crm/tasks/${task.id}/${action}`, { method: "POST" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload, "Görev durumu değiştirilemedi."));
      setNotice(action === "complete" ? "Görev tamamlandı." : "Görev yeniden açıldı.");
      await loadTasks();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Görev durumu değiştirilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function removeTask(task: Task) {
    if (!window.confirm(`“${task.title}” görevini silmek istediğinize emin misiniz?`)) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/crm/tasks/${task.id}`, { method: "DELETE" });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        throw new Error(messageOf(payload, "Görev silinemedi."));
      }
      setNotice("Görev silindi.");
      await loadTasks();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Görev silinemedi.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="customers-header tasks-header"><div><small>İŞ VE TAKİP YÖNETİMİ</small><h1>Görevler</h1><p>Ekipteki açık işleri, yaklaşan takipleri ve tamamlanan aksiyonları tek yerde yönetin.</p></div><button className="button button-primary" onClick={() => openTask(null)} disabled={!customers.length}>+ Yeni görev</button></header>

      <section className="tasks-summary">
        <button className={filter === "open" ? "active" : ""} onClick={() => setFilter("open")}><span>Açık görev</span><strong>{counts.open}</strong><small>Devam eden işler</small></button>
        <button className={filter === "overdue" ? "active overdue" : "overdue"} onClick={() => setFilter("overdue")}><span>Geciken</span><strong>{counts.overdue}</strong><small>Son tarihi geçti</small></button>
        <button className={filter === "today" ? "active" : ""} onClick={() => setFilter("today")}><span>Bugün</span><strong>{counts.today}</strong><small>Bugün tamamlanmalı</small></button>
        <button className={filter === "completed" ? "active" : ""} onClick={() => setFilter("completed")}><span>Tamamlanan</span><strong>{counts.completed}</strong><small>Kapanan görevler</small></button>
      </section>

      <section className="tasks-toolbar">
        <div className="tasks-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Görev veya müşteri ara" aria-label="Görev ara" /></div>
        <div className="tasks-filters"><select value={filter} onChange={(event) => setFilter(event.target.value as TaskFilter)} aria-label="Görev durumu"><option value="all">Tüm görevler</option><option value="open">Açık görevler</option><option value="overdue">Gecikenler</option><option value="today">Bugün</option><option value="completed">Tamamlananlar</option></select><select value={assignee} onChange={(event) => setAssignee(event.target.value)} aria-label="Sorumlu filtresi"><option value="">Tüm sorumlular</option><option value="unassigned">Atanmamış</option>{team.map((member) => <option value={member.id} key={member.id}>{member.displayName}</option>)}</select><button onClick={loadTasks} disabled={loading}>↻</button></div>
      </section>

      {error && <p className="customers-message error" role="alert">{error}</p>}
      {notice && <p className="customers-message success" role="status">{notice}</p>}
      {!customers.length && !loading && <div className="visits-customer-required"><strong>Önce bir müşteri ekleyin</strong><p>Görev oluşturmak için görevle ilişkilendirilecek aktif bir müşteri gereklidir.</p><Link href="/app/customers">Müşterilere git →</Link></div>}

      <section className="tasks-board">
        <header><div><h2>{filter === "all" ? "Tüm görevler" : filter === "open" ? "Açık görevler" : filter === "overdue" ? "Geciken görevler" : filter === "today" ? "Bugünün görevleri" : "Tamamlanan görevler"}</h2><span>{visibleTasks.length} kayıt</span></div><small>Son tarihe göre sıralandı</small></header>
        {loading && !tasks.length ? <div className="tasks-empty"><i>□</i><strong>Görevler yükleniyor…</strong><p>Kayıtlar PostgreSQL’den alınıyor.</p></div> : !visibleTasks.length ? <div className="tasks-empty"><i>✓</i><strong>Bu görünümde görev bulunmuyor</strong><p>Filtreleri değiştirebilir veya yeni bir takip görevi oluşturabilirsiniz.</p>{customers.length > 0 && <button onClick={() => openTask(null)}>+ Yeni görev oluştur</button>}</div> : <div className="tasks-list">{visibleTasks.map((task) => { const overdue = isOverdue(task); return <article className={`${task.status.toLowerCase()}${overdue ? " overdue" : ""}`} key={task.id}><button className="tasks-check" onClick={() => changeTaskStatus(task)} disabled={saving} aria-label={task.status === "OPEN" ? "Görevi tamamla" : "Görevi yeniden aç"}>{task.status === "COMPLETED" ? "✓" : ""}</button><div className="tasks-item-main"><div><span className={`task-state ${task.status.toLowerCase()}${overdue ? " overdue" : ""}`}>{task.status === "COMPLETED" ? "Tamamlandı" : overdue ? "Gecikti" : "Açık"}</span><h3>{task.title}</h3></div><p>{task.description || "Görev açıklaması eklenmemiş."}</p><footer><Link href={`/app/customers/${task.customer.id}`}>{task.customer.name}</Link>{task.visit && <Link href={`/app/visits/${task.visit.id}`}>◇ {task.visit.title}</Link>}<span>{task.assignedUser?.displayName || "Sorumlu atanmamış"}</span></footer></div><div className="tasks-item-date"><small>SON TARİH</small><time className={overdue ? "overdue" : ""}>{dateTime(task.dueAt)}</time>{task.completedAt && <span>{dateTime(task.completedAt)} tamamlandı</span>}</div><div className="tasks-item-actions"><button onClick={() => openTask(task)}>Düzenle</button><button className="danger" onClick={() => removeTask(task)}>Sil</button></div></article>; })}</div>}
      </section>

      {modalOpen && <div className="customer-modal-backdrop" role="presentation"><section className="customer-modal task-center-modal" role="dialog" aria-modal="true" aria-labelledby="task-center-modal-title"><header><div><small>{editing ? "GÖREVİ DÜZENLE" : "YENİ TAKİP"}</small><h2 id="task-center-modal-title">{editing ? "Görev bilgileri" : "Yeni görev oluştur"}</h2></div><button onClick={() => setModalOpen(false)} aria-label="Pencereyi kapat">×</button></header><form key={editing?.id ?? "new"} onSubmit={saveTask}><label>Müşteri<select name="customerId" value={selectedCustomer} onChange={(event) => setSelectedCustomer(event.target.value)} required autoFocus><option value="" disabled>Müşteri seçin</option>{customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.name}</option>)}</select></label><label>Görev başlığı<input name="title" defaultValue={editing?.title ?? ""} required maxLength={200} placeholder="Örn. Teklif dosyasını gönder" /></label><label>Açıklama<textarea name="description" defaultValue={editing?.description ?? ""} rows={3} maxLength={10000} placeholder="Görevin kapsamı ve gerekli notlar" /></label><div className="customer-form-row"><label>Son tarih<input name="dueAt" type="datetime-local" defaultValue={toLocalInput(editing?.dueAt ?? null)} /></label><label>Sorumlu<select name="assignedUserId" defaultValue={editing?.assignedUserId ?? ""}><option value="">Atanmamış</option>{team.map((member) => <option value={member.id} key={member.id}>{member.displayName}</option>)}</select></label></div><label>Bağlı ziyaret<select name="visitId" defaultValue={editing?.visitId ?? ""}><option value="">Ziyarete bağlı değil</option>{customerVisits.map((visit) => <option value={visit.id} key={visit.id}>{visit.title} · {dateTime(visit.scheduledAt)}</option>)}</select><small className="task-field-help">Yalnızca seçilen müşterinin ziyaretleri gösterilir.</small></label><footer><button type="button" onClick={() => setModalOpen(false)}>Vazgeç</button><button className="button button-primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Görevi kaydet"}</button></footer></form></section></div>}
    </>
  );
}
