'use client';

import Link from 'next/link';
import Image from 'next/image';
import {
  ChangeEvent,
  FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

type Customer = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  externalRef: string | null;
  createdAt: string;
};
type TeamMember = { id: string; displayName: string; email: string };
type Visit = {
  id: string;
  title: string;
  notes: string | null;
  status: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  scheduledAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  assignedUser: { id: string; displayName: string } | null;
};
type Task = {
  id: string;
  customerId: string;
  visitId: string | null;
  assignedUserId: string | null;
  title: string;
  description: string | null;
  status: 'OPEN' | 'COMPLETED';
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignedUser: { id: string; displayName: string } | null;
  visit: { id: string; title: string; scheduledAt: string | null } | null;
};
type CustomerNote = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; displayName: string };
};
type CustomerAttachment = {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  author: { id: string; displayName: string };
};
type CustomerContact = {
  id: string;
  name: string;
  title: string | null;
  department: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
};
type Profile = {
  customer: Customer;
  stats: {
    visitCount: number;
    completedVisitCount: number;
    openTaskCount: number;
    completedTaskCount: number;
    noteCount: number;
    attachmentCount: number;
    contactCount: number;
  };
  visits: Visit[];
  tasks: Task[];
  notes: CustomerNote[];
  attachments: CustomerAttachment[];
  contacts: CustomerContact[];
  team: TeamMember[];
};

const visitLabels: Record<Visit['status'], string> = {
  PLANNED: 'Planlandı',
  IN_PROGRESS: 'Devam ediyor',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal',
};

function messageOf(payload: unknown, fallback: string) {
  if (payload && typeof payload === 'object' && 'message' in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === 'string') return message;
    if (
      Array.isArray(message) &&
      message.every((item) => typeof item === 'string')
    )
      return message.join(' ');
  }
  return fallback;
}

function dateTime(value: string | null) {
  if (!value) return 'Tarih belirtilmedi';
  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function toLocalInput(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function fileSize(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export function CustomerProfileWorkspace({
  customerId,
}: {
  customerId: string;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tab, setTab] = useState<
    'activity' | 'contacts' | 'visits' | 'tasks' | 'notes' | 'files'
  >('activity');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [taskModal, setTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [noteModal, setNoteModal] = useState(false);
  const [editingNote, setEditingNote] = useState<CustomerNote | null>(null);
  const [contactModal, setContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState<CustomerContact | null>(
    null,
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function loadProfile() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/crm/customers/${customerId}/profile`, {
        cache: 'no-store',
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(messageOf(payload, 'Müşteri profili alınamadı.'));
      setProfile(payload as Profile);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Müşteri profili alınamadı.',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/crm/customers/${customerId}/profile`, { cache: 'no-store' })
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok)
          throw new Error(messageOf(payload, 'Müşteri profili alınamadı.'));
        return payload as Profile;
      })
      .then((result) => {
        if (!cancelled) setProfile(result);
      })
      .catch((cause: unknown) => {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Müşteri profili alınamadı.',
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  const activity = useMemo(() => {
    if (!profile) return [];
    return [
      ...profile.visits.map((visit) => ({
        id: visit.id,
        type: 'visit' as const,
        date:
          visit.completedAt ??
          visit.startedAt ??
          visit.scheduledAt ??
          visit.createdAt,
        title: visit.title,
        detail: `${visitLabels[visit.status]}${visit.assignedUser ? ` · ${visit.assignedUser.displayName}` : ''}`,
        status: visit.status,
      })),
      ...profile.tasks.map((task) => ({
        id: task.id,
        type: 'task' as const,
        date: task.completedAt ?? task.dueAt ?? task.createdAt,
        title: task.title,
        detail: `${task.status === 'COMPLETED' ? 'Görev tamamlandı' : 'Açık görev'}${task.assignedUser ? ` · ${task.assignedUser.displayName}` : ''}`,
        status: task.status,
      })),
      ...profile.notes.map((note) => ({
        id: note.id,
        type: 'note' as const,
        date: note.createdAt,
        title: 'Müşteri notu eklendi',
        detail: `${note.body} · ${note.author.displayName}`,
        status: 'NOTE',
      })),
      ...profile.attachments.map((attachment) => ({
        id: attachment.id,
        type: 'file' as const,
        date: attachment.createdAt,
        title: attachment.originalName,
        detail: `Dosya eklendi · ${attachment.author.displayName}`,
        status: 'FILE',
      })),
      ...profile.contacts.map((contact) => ({
        id: contact.id,
        type: 'contact' as const,
        date: contact.createdAt,
        title: contact.name,
        detail: `${contact.title || contact.department || 'İletişim kişisi'}${contact.isPrimary ? ' · Birincil kişi' : ''}`,
        status: 'CONTACT',
      })),
    ].sort(
      (left, right) =>
        new Date(right.date).getTime() - new Date(left.date).getTime(),
    );
  }, [profile]);

  function openNote(note: CustomerNote | null) {
    setEditingNote(note);
    setNoteModal(true);
    setError('');
    setNotice('');
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const form = new FormData(event.currentTarget);
    const body = String(form.get('body') ?? '').trim();
    try {
      const response = await fetch(
        editingNote
          ? `/api/crm/customers/${customerId}/notes/${editingNote.id}`
          : `/api/crm/customers/${customerId}/notes`,
        {
          method: editingNote ? 'PATCH' : 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ body }),
        },
      );
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(messageOf(payload, 'Not kaydedilemedi.'));
      setNoteModal(false);
      setEditingNote(null);
      setNotice(editingNote ? 'Not güncellendi.' : 'Yeni not eklendi.');
      await loadProfile();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Not kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }

  async function removeNote(note: CustomerNote) {
    if (!window.confirm('Bu müşteri notunu silmek istiyor musunuz?')) return;
    setSaving(true);
    setError('');
    const response = await fetch(
      `/api/crm/customers/${customerId}/notes/${note.id}`,
      { method: 'DELETE' },
    );
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      setError(messageOf(payload, 'Not silinemedi.'));
      setSaving(false);
      return;
    }
    setNotice('Not silindi.');
    await loadProfile();
    setSaving(false);
  }

  async function uploadAttachment(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError("Dosya 10 MB'den büyük olamaz.");
      event.target.value = '';
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    const body = new FormData();
    body.append('file', file);
    try {
      const response = await fetch(
        `/api/crm/customers/${customerId}/attachments`,
        { method: 'POST', body },
      );
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(messageOf(payload, 'Dosya yüklenemedi.'));
      setNotice(`“${file.name}” yüklendi.`);
      setTab('files');
      await loadProfile();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Dosya yüklenemedi.');
    } finally {
      event.target.value = '';
      setSaving(false);
    }
  }

  async function removeAttachment(attachment: CustomerAttachment) {
    if (
      !window.confirm(
        `“${attachment.originalName}” dosyasını silmek istiyor musunuz?`,
      )
    )
      return;
    setSaving(true);
    setError('');
    const response = await fetch(
      `/api/crm/customers/${customerId}/attachments/${attachment.id}`,
      { method: 'DELETE' },
    );
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      setError(messageOf(payload, 'Dosya silinemedi.'));
      setSaving(false);
      return;
    }
    setNotice('Dosya silindi.');
    await loadProfile();
    setSaving(false);
  }

  function openContact(contact: CustomerContact | null) {
    setEditingContact(contact);
    setContactModal(true);
    setError('');
    setNotice('');
  }

  async function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim() || null;
    const payload = {
      name: String(form.get('name') ?? '').trim(),
      title: value('title'),
      department: value('department'),
      email: value('email'),
      phone: value('phone'),
      notes: value('notes'),
      isPrimary: form.get('isPrimary') === 'on',
    };
    try {
      const response = await fetch(
        editingContact
          ? `/api/crm/customers/${customerId}/contacts/${editingContact.id}`
          : `/api/crm/customers/${customerId}/contacts`,
        {
          method: editingContact ? 'PATCH' : 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(messageOf(result, 'İletişim kişisi kaydedilemedi.'));
      }
      setContactModal(false);
      setEditingContact(null);
      setNotice(
        editingContact
          ? 'İletişim kişisi güncellendi.'
          : 'Yeni iletişim kişisi eklendi.',
      );
      setTab('contacts');
      await loadProfile();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'İletişim kişisi kaydedilemedi.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeContact(contact: CustomerContact) {
    if (
      !window.confirm(
        `“${contact.name}” iletişim kişisini silmek istiyor musunuz?`,
      )
    )
      return;
    setSaving(true);
    setError('');
    const response = await fetch(
      `/api/crm/customers/${customerId}/contacts/${contact.id}`,
      { method: 'DELETE' },
    );
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      setError(messageOf(payload, 'İletişim kişisi silinemedi.'));
      setSaving(false);
      return;
    }
    setNotice('İletişim kişisi silindi.');
    await loadProfile();
    setSaving(false);
  }

  function openTask(task: Task | null) {
    setEditingTask(task);
    setTaskModal(true);
    setError('');
    setNotice('');
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const form = new FormData(event.currentTarget);
    const dueAt = String(form.get('dueAt') ?? '');
    const assignedUserId = String(form.get('assignedUserId') ?? '');
    const visitId = String(form.get('visitId') ?? '');
    const payload = {
      customerId,
      title: String(form.get('title') ?? '').trim(),
      description: String(form.get('description') ?? '').trim() || null,
      dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      assignedUserId: assignedUserId || null,
      visitId: visitId || null,
    };
    try {
      const response = await fetch(
        editingTask ? `/api/crm/tasks/${editingTask.id}` : '/api/crm/tasks',
        {
          method: editingTask ? 'PATCH' : 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(messageOf(result, 'Görev kaydedilemedi.'));
      setTaskModal(false);
      setEditingTask(null);
      setNotice(editingTask ? 'Görev güncellendi.' : 'Yeni görev oluşturuldu.');
      await loadProfile();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Görev kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }

  async function taskAction(task: Task, action: 'complete' | 'reopen') {
    setSaving(true);
    setError('');
    const response = await fetch(`/api/crm/tasks/${task.id}/${action}`, {
      method: 'POST',
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      setError(messageOf(payload, 'Görev durumu değiştirilemedi.'));
      setSaving(false);
      return;
    }
    setNotice(
      action === 'complete' ? 'Görev tamamlandı.' : 'Görev yeniden açıldı.',
    );
    await loadProfile();
    setSaving(false);
  }

  async function removeTask(task: Task) {
    if (!window.confirm(`“${task.title}” görevini silmek istiyor musunuz?`))
      return;
    setSaving(true);
    const response = await fetch(`/api/crm/tasks/${task.id}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      setError(messageOf(payload, 'Görev silinemedi.'));
      setSaving(false);
      return;
    }
    setNotice('Görev silindi.');
    await loadProfile();
    setSaving(false);
  }

  if (loading && !profile)
    return (
      <div className="profile-loading">
        Müşteri profili PostgreSQL’den yükleniyor…
      </div>
    );
  if (!profile)
    return (
      <>
        <Link className="profile-back" href="/app/customers">
          ← Müşterilere dön
        </Link>
        {error && <p className="customers-message error">{error}</p>}
      </>
    );

  const { customer, stats, visits, tasks, notes, attachments, contacts, team } =
    profile;
  const primaryContact = contacts.find((contact) => contact.isPrimary);
  return (
    <>
      <Link className="profile-back" href="/app/customers">
        ← Müşterilere dön
      </Link>
      <header className="customer-profile-header">
        <div className="profile-identity">
          <i>{customer.name.slice(0, 2).toUpperCase()}</i>
          <div>
            <small>MÜŞTERİ PROFİLİ</small>
            <h1>{customer.name}</h1>
            <p>{customer.externalRef || 'Referans kodu bulunmuyor'}</p>
          </div>
        </div>
        <div className="profile-header-actions">
          <Link href="/app/tasks">Tüm görevler</Link>
          {customer.phone && <a href={`tel:${customer.phone}`}>Telefon</a>}
          {customer.email && <a href={`mailto:${customer.email}`}>E-posta</a>}
          <button
            className="profile-note-button"
            onClick={() => openNote(null)}
          >
            + Not
          </button>
          <button
            className="profile-file-button"
            onClick={() => fileInputRef.current?.click()}
            disabled={saving}
          >
            Dosya ekle
          </button>
          <button
            className="button button-primary"
            onClick={() => openTask(null)}
          >
            + Yeni görev
          </button>
          <input
            ref={fileInputRef}
            className="profile-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,.doc,.docx,.xls,.xlsx"
            onChange={uploadAttachment}
          />
        </div>
      </header>
      {error && (
        <p className="customers-message error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="customers-message success" role="status">
          {notice}
        </p>
      )}

      <section className="profile-summary">
        <article>
          <span>Toplam ziyaret</span>
          <strong>{stats.visitCount}</strong>
          <small>{stats.completedVisitCount} tamamlandı</small>
        </article>
        <article>
          <span>Açık görev</span>
          <strong>{stats.openTaskCount}</strong>
          <small>{stats.completedTaskCount} tamamlandı</small>
        </article>
        <article>
          <span>Son temas</span>
          <strong>
            {visits[0]
              ? new Intl.DateTimeFormat('tr-TR', {
                  day: '2-digit',
                  month: 'short',
                }).format(
                  new Date(visits[0].scheduledAt ?? visits[0].createdAt),
                )
              : '—'}
          </strong>
          <small>{visits[0]?.title ?? 'Henüz ziyaret yok'}</small>
        </article>
      </section>

      <div className="customer-profile-layout">
        <aside className="profile-contact-card">
          <header>
            <h2>İletişim bilgileri</h2>
          </header>
          <dl>
            <div>
              <dt>E-posta</dt>
              <dd>
                {customer.email ? (
                  <a href={`mailto:${customer.email}`}>{customer.email}</a>
                ) : (
                  'Eklenmemiş'
                )}
              </dd>
            </div>
            <div>
              <dt>Telefon</dt>
              <dd>
                {customer.phone ? (
                  <a href={`tel:${customer.phone}`}>{customer.phone}</a>
                ) : (
                  'Eklenmemiş'
                )}
              </dd>
            </div>
            <div>
              <dt>Adres</dt>
              <dd>{customer.address || 'Eklenmemiş'}</dd>
            </div>
            <div>
              <dt>Birincil iletişim kişisi</dt>
              <dd>
                {primaryContact ? (
                  <button
                    className="profile-primary-contact"
                    onClick={() => {
                      setTab('contacts');
                      openContact(primaryContact);
                    }}
                  >
                    {primaryContact.name}
                    <span>
                      {primaryContact.title ||
                        primaryContact.department ||
                        'İletişim kişisi'}
                    </span>
                  </button>
                ) : (
                  'Eklenmemiş'
                )}
              </dd>
            </div>
            <div>
              <dt>Müşteri olma tarihi</dt>
              <dd>{dateTime(customer.createdAt)}</dd>
            </div>
          </dl>
        </aside>

        <section className="profile-workspace">
          <div className="team-tabs profile-tabs">
            <button
              className={tab === 'activity' ? 'active' : ''}
              onClick={() => setTab('activity')}
            >
              Aktivite <span>{activity.length}</span>
            </button>
            <button
              className={tab === 'contacts' ? 'active' : ''}
              onClick={() => setTab('contacts')}
            >
              Kişiler <span>{stats.contactCount}</span>
            </button>
            <button
              className={tab === 'visits' ? 'active' : ''}
              onClick={() => setTab('visits')}
            >
              Ziyaretler <span>{visits.length}</span>
            </button>
            <button
              className={tab === 'tasks' ? 'active' : ''}
              onClick={() => setTab('tasks')}
            >
              Görevler <span>{tasks.length}</span>
            </button>
            <button
              className={tab === 'notes' ? 'active' : ''}
              onClick={() => setTab('notes')}
            >
              Notlar <span>{stats.noteCount}</span>
            </button>
            <button
              className={tab === 'files' ? 'active' : ''}
              onClick={() => setTab('files')}
            >
              Dosyalar <span>{stats.attachmentCount}</span>
            </button>
          </div>

          {tab === 'activity' && (
            <div className="profile-timeline">
              {!activity.length ? (
                <div className="profile-empty">
                  Bu müşteri için henüz aktivite bulunmuyor.
                </div>
              ) : (
                activity.map((item) => (
                  <article key={`${item.type}-${item.id}`}>
                    <i className={item.type}>
                      {item.type === 'visit'
                        ? '◇'
                        : item.type === 'task'
                          ? '□'
                          : item.type === 'note'
                            ? '✎'
                            : item.type === 'file'
                              ? '↗'
                              : '◉'}
                    </i>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.detail}</p>
                    </div>
                    <time>{dateTime(item.date)}</time>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === 'contacts' && (
            <div className="profile-contacts">
              <div className="profile-tab-toolbar">
                <div>
                  <strong>Yetkili ve iletişim kişileri</strong>
                  <span>
                    Müşteride görüştüğünüz kişileri ve sorumluluklarını yönetin.
                  </span>
                </div>
                <button onClick={() => openContact(null)}>+ Kişi ekle</button>
              </div>
              {!contacts.length ? (
                <div className="profile-empty">
                  Henüz bir iletişim kişisi eklenmemiş.
                </div>
              ) : (
                <div className="profile-contact-grid">
                  {contacts.map((contact) => (
                    <article key={contact.id}>
                      <div className="profile-contact-avatar">
                        {contact.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="profile-contact-main">
                        <header>
                          <div>
                            <h3>{contact.name}</h3>
                            <p>
                              {[contact.title, contact.department]
                                .filter(Boolean)
                                .join(' · ') || 'Görev bilgisi eklenmemiş'}
                            </p>
                          </div>
                          {contact.isPrimary && <span>BİRİNCİL</span>}
                        </header>
                        <div className="profile-contact-links">
                          {contact.phone && (
                            <a href={`tel:${contact.phone}`}>{contact.phone}</a>
                          )}
                          {contact.email && (
                            <a href={`mailto:${contact.email}`}>
                              {contact.email}
                            </a>
                          )}
                          {!contact.phone && !contact.email && (
                            <span>İletişim bilgisi eklenmemiş</span>
                          )}
                        </div>
                        {contact.notes && (
                          <blockquote>{contact.notes}</blockquote>
                        )}
                      </div>
                      <div className="customer-actions">
                        <button onClick={() => openContact(contact)}>
                          Düzenle
                        </button>
                        <button
                          className="danger"
                          onClick={() => removeContact(contact)}
                        >
                          Sil
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'visits' && (
            <div className="profile-record-list">
              {!visits.length ? (
                <div className="profile-empty">Henüz ziyaret planlanmamış.</div>
              ) : (
                visits.map((visit) => (
                  <article key={visit.id}>
                    <div>
                      <span
                        className={`visit-status ${visit.status.toLowerCase()}`}
                      >
                        {visitLabels[visit.status]}
                      </span>
                      <h3>
                        <Link href={`/app/visits/${visit.id}`}>
                          {visit.title}
                        </Link>
                      </h3>
                      <p>{visit.notes || 'Ziyaret notu bulunmuyor.'}</p>
                      <small>
                        {visit.assignedUser?.displayName || 'Sorumlu atanmamış'}
                      </small>
                    </div>
                    <div className="profile-record-meta">
                      <time>
                        {dateTime(visit.scheduledAt ?? visit.createdAt)}
                      </time>
                      <Link href={`/app/visits/${visit.id}`}>Detayı aç →</Link>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === 'tasks' && (
            <div className="profile-task-list">
              {!tasks.length ? (
                <div className="profile-empty">Henüz görev oluşturulmamış.</div>
              ) : (
                tasks.map((task) => {
                  const overdue =
                    task.status === 'OPEN' &&
                    task.dueAt &&
                    new Date(task.dueAt) < new Date();
                  return (
                    <article
                      className={task.status === 'COMPLETED' ? 'completed' : ''}
                      key={task.id}
                    >
                      <button
                        className="task-check"
                        onClick={() =>
                          taskAction(
                            task,
                            task.status === 'OPEN' ? 'complete' : 'reopen',
                          )
                        }
                        disabled={saving}
                        aria-label={
                          task.status === 'OPEN'
                            ? 'Görevi tamamla'
                            : 'Görevi yeniden aç'
                        }
                      >
                        {task.status === 'COMPLETED' ? '✓' : ''}
                      </button>
                      <div>
                        <h3>{task.title}</h3>
                        <p>
                          {task.description || 'Görev açıklaması bulunmuyor.'}
                        </p>
                        <small className={overdue ? 'overdue' : ''}>
                          {overdue ? 'Gecikti · ' : ''}
                          {dateTime(task.dueAt)}
                          {task.assignedUser
                            ? ` · ${task.assignedUser.displayName}`
                            : ''}
                        </small>
                        {task.visit && (
                          <em>Bağlı ziyaret: {task.visit.title}</em>
                        )}
                      </div>
                      <div className="customer-actions">
                        <button onClick={() => openTask(task)}>Düzenle</button>
                        <button
                          className="danger"
                          onClick={() => removeTask(task)}
                        >
                          Sil
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}

          {tab === 'notes' && (
            <div className="profile-notes">
              <div className="profile-tab-toolbar">
                <div>
                  <strong>Müşteri notları</strong>
                  <span>Görüşme ve ilişki geçmişini ekip içinde paylaşın.</span>
                </div>
                <button onClick={() => openNote(null)}>+ Yeni not</button>
              </div>
              {!notes.length ? (
                <div className="profile-empty">
                  Henüz müşteri notu eklenmemiş.
                </div>
              ) : (
                notes.map((note) => (
                  <article key={note.id}>
                    <div className="profile-note-avatar">
                      {note.author.displayName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <header>
                        <strong>{note.author.displayName}</strong>
                        <time>{dateTime(note.createdAt)}</time>
                      </header>
                      <p>{note.body}</p>
                      {note.updatedAt !== note.createdAt && (
                        <small>Düzenlendi</small>
                      )}
                    </div>
                    <div className="customer-actions">
                      <button onClick={() => openNote(note)}>Düzenle</button>
                      <button
                        className="danger"
                        onClick={() => removeNote(note)}
                      >
                        Sil
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === 'files' && (
            <div className="profile-files">
              <div className="profile-tab-toolbar">
                <div>
                  <strong>Dosya ve fotoğraflar</strong>
                  <span>PDF, Office belgesi veya görsel · En fazla 10 MB</span>
                </div>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={saving}
                >
                  + Dosya yükle
                </button>
              </div>
              {!attachments.length ? (
                <div className="profile-empty">
                  Henüz dosya veya fotoğraf yüklenmemiş.
                </div>
              ) : (
                <div className="profile-file-grid">
                  {attachments.map((attachment) => (
                    <article key={attachment.id}>
                      {attachment.mimeType.startsWith('image/') ? (
                        <Image
                          className="profile-file-preview"
                          src={`/api/crm/customers/${customerId}/attachments/${attachment.id}/content`}
                          alt=""
                          width={120}
                          height={88}
                          unoptimized
                        />
                      ) : (
                        <div className="profile-file-preview document">
                          {attachment.mimeType === 'application/pdf'
                            ? 'PDF'
                            : 'DOC'}
                        </div>
                      )}
                      <div>
                        <a
                          href={`/api/crm/customers/${customerId}/attachments/${attachment.id}/content`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {attachment.originalName}
                        </a>
                        <span>
                          {fileSize(attachment.sizeBytes)} ·{' '}
                          {attachment.author.displayName}
                        </span>
                        <time>{dateTime(attachment.createdAt)}</time>
                      </div>
                      <button
                        className="danger"
                        onClick={() => removeAttachment(attachment)}
                        disabled={saving}
                        aria-label={`${attachment.originalName} dosyasını sil`}
                      >
                        Sil
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {contactModal && (
        <div className="customer-modal-backdrop">
          <section
            className="customer-modal contact-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="contact-modal-title"
          >
            <header>
              <div>
                <small>
                  {editingContact ? 'KİŞİYİ DÜZENLE' : 'YENİ İLETİŞİM KİŞİSİ'}
                </small>
                <h2 id="contact-modal-title">
                  {editingContact
                    ? 'İletişim kişisi bilgileri'
                    : 'Müşteriye kişi ekle'}
                </h2>
              </div>
              <button
                onClick={() => setContactModal(false)}
                aria-label="Pencereyi kapat"
              >
                ×
              </button>
            </header>
            <form key={editingContact?.id ?? 'new'} onSubmit={saveContact}>
              <label>
                Ad soyad
                <input
                  name="name"
                  defaultValue={editingContact?.name ?? ''}
                  required
                  maxLength={200}
                  autoFocus
                  placeholder="Örn. Dr. Ayşe Yılmaz"
                />
              </label>
              <div className="customer-form-row">
                <label>
                  Unvan / görev
                  <input
                    name="title"
                    defaultValue={editingContact?.title ?? ''}
                    maxLength={150}
                    placeholder="Örn. Satın Alma Müdürü"
                  />
                </label>
                <label>
                  Departman
                  <input
                    name="department"
                    defaultValue={editingContact?.department ?? ''}
                    maxLength={150}
                    placeholder="Örn. Satın Alma"
                  />
                </label>
              </div>
              <div className="customer-form-row">
                <label>
                  Telefon
                  <input
                    name="phone"
                    type="tel"
                    defaultValue={editingContact?.phone ?? ''}
                    maxLength={50}
                    placeholder="+90 5xx xxx xx xx"
                  />
                </label>
                <label>
                  E-posta
                  <input
                    name="email"
                    type="email"
                    defaultValue={editingContact?.email ?? ''}
                    maxLength={320}
                    placeholder="ayse@firma.com"
                  />
                </label>
              </div>
              <label>
                Kişi notu
                <textarea
                  name="notes"
                  defaultValue={editingContact?.notes ?? ''}
                  rows={3}
                  maxLength={5000}
                  placeholder="Tercihleri, sorumluluk alanı veya görüşme için önemli bilgi…"
                />
              </label>
              <label className="contact-primary-toggle">
                <input
                  name="isPrimary"
                  type="checkbox"
                  defaultChecked={editingContact?.isPrimary ?? false}
                />
                <span>
                  <strong>Birincil iletişim kişisi</strong>
                  <small>
                    Müşteri profilinde varsayılan kişi olarak öne çıkarılır.
                  </small>
                </span>
              </label>
              <footer>
                <button type="button" onClick={() => setContactModal(false)}>
                  Vazgeç
                </button>
                <button className="button button-primary" disabled={saving}>
                  {saving ? 'Kaydediliyor…' : 'Kişiyi kaydet'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {taskModal && (
        <div className="customer-modal-backdrop">
          <section
            className="customer-modal task-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="task-modal-title"
          >
            <header>
              <div>
                <small>{editingTask ? 'GÖREVİ DÜZENLE' : 'YENİ TAKİP'}</small>
                <h2 id="task-modal-title">
                  {editingTask ? 'Görev bilgileri' : 'Yeni görev oluştur'}
                </h2>
              </div>
              <button
                onClick={() => setTaskModal(false)}
                aria-label="Pencereyi kapat"
              >
                ×
              </button>
            </header>
            <form key={editingTask?.id ?? 'new'} onSubmit={saveTask}>
              <label>
                Görev başlığı
                <input
                  name="title"
                  defaultValue={editingTask?.title ?? ''}
                  required
                  maxLength={200}
                  autoFocus
                />
              </label>
              <label>
                Açıklama
                <textarea
                  name="description"
                  defaultValue={editingTask?.description ?? ''}
                  rows={3}
                  maxLength={10000}
                />
              </label>
              <div className="customer-form-row">
                <label>
                  Son tarih
                  <input
                    name="dueAt"
                    type="datetime-local"
                    defaultValue={toLocalInput(editingTask?.dueAt ?? null)}
                  />
                </label>
                <label>
                  Sorumlu
                  <select
                    name="assignedUserId"
                    defaultValue={editingTask?.assignedUserId ?? ''}
                  >
                    <option value="">Atanmamış</option>
                    {team.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.displayName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Bağlı ziyaret
                <select
                  name="visitId"
                  defaultValue={editingTask?.visitId ?? ''}
                >
                  <option value="">Ziyarete bağlı değil</option>
                  {visits.map((visit) => (
                    <option key={visit.id} value={visit.id}>
                      {visit.title} · {dateTime(visit.scheduledAt)}
                    </option>
                  ))}
                </select>
              </label>
              <footer>
                <button type="button" onClick={() => setTaskModal(false)}>
                  Vazgeç
                </button>
                <button className="button button-primary" disabled={saving}>
                  {saving ? 'Kaydediliyor…' : 'Görevi kaydet'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
      {noteModal && (
        <div className="customer-modal-backdrop">
          <section
            className="customer-modal note-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="note-modal-title"
          >
            <header>
              <div>
                <small>
                  {editingNote ? 'NOTU DÜZENLE' : 'YENİ MÜŞTERİ NOTU'}
                </small>
                <h2 id="note-modal-title">
                  {editingNote ? 'Not içeriği' : 'Müşteri notu ekle'}
                </h2>
              </div>
              <button
                onClick={() => setNoteModal(false)}
                aria-label="Pencereyi kapat"
              >
                ×
              </button>
            </header>
            <form key={editingNote?.id ?? 'new'} onSubmit={saveNote}>
              <label>
                Not
                <textarea
                  name="body"
                  defaultValue={editingNote?.body ?? ''}
                  rows={7}
                  required
                  maxLength={5000}
                  autoFocus
                  placeholder="Görüşme özeti, müşteri beklentisi veya ekip için önemli bilgi…"
                />
              </label>
              <small className="note-privacy">
                Bu not yalnızca firmanızdaki yetkili CRM kullanıcıları
                tarafından görülebilir.
              </small>
              <footer>
                <button type="button" onClick={() => setNoteModal(false)}>
                  Vazgeç
                </button>
                <button className="button button-primary" disabled={saving}>
                  {saving ? 'Kaydediliyor…' : 'Notu kaydet'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
