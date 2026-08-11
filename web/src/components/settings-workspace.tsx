"use client";

import { FormEvent, useEffect, useState } from "react";

type Organization = {
  id: string;
  slug: string;
  name: string;
  businessEmail: string | null;
  phone: string | null;
  address: string | null;
  timeZone: string;
  status: "ACTIVE" | "SUSPENDED";
  plan: string;
  userLimit: number;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type AuditLog = {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: { fields?: string[]; permissionCodes?: string[] } | null;
  createdAt: string;
  actorUser: { id: string; displayName: string; email: string } | null;
};

type AuditPage = {
  data: AuditLog[];
  page: { nextCursor: string | null; hasMore: boolean };
};

const actionLabels: Record<string, { label: string; icon: string }> = {
  "organization.settings_updated": { label: "Firma ayarları güncellendi", icon: "⚙" },
  "user.created": { label: "Yeni kullanıcı oluşturuldu", icon: "+" },
  "user.updated": { label: "Kullanıcı güncellendi", icon: "◎" },
  "user.deleted": { label: "Kullanıcı ekipten kaldırıldı", icon: "−" },
  "role.created": { label: "Yeni rol oluşturuldu", icon: "+" },
  "role.updated": { label: "Rol ve yetkiler güncellendi", icon: "◇" },
  "task.created": { label: "Yeni görev oluşturuldu", icon: "+" },
  "task.updated": { label: "Görev güncellendi", icon: "□" },
  "task.completed": { label: "Görev tamamlandı", icon: "✓" },
  "task.reopened": { label: "Görev yeniden açıldı", icon: "↻" },
  "task.deleted": { label: "Görev silindi", icon: "−" },
  "visit.completed": { label: "Ziyaret sonuçlandırıldı", icon: "✓" },
  "visit.result_updated": { label: "Ziyaret sonucu güncellendi", icon: "◇" },
};

const fieldLabels: Record<string, string> = {
  name: "firma adı",
  businessEmail: "e-posta",
  phone: "telefon",
  address: "adres",
  timeZone: "zaman dilimi",
  displayName: "ad soyad",
  email: "e-posta",
  isActive: "erişim durumu",
  roleIds: "roller",
  permissionCodes: "yetkiler",
  description: "açıklama",
  outcome: "görüşme sonucu",
  resultSummary: "sonuç özeti",
  nextAction: "sonraki aksiyon",
  followUpAt: "takip tarihi",
};

const timeZones = [
  "Europe/Istanbul",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "Asia/Dubai",
  "UTC",
];

function messageOf(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) return message.join(" ");
  }
  return fallback;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(messageOf(payload, "Veriler alınamadı."));
  return payload as T;
}

function auditDetail(log: AuditLog) {
  const fields = log.metadata?.fields;
  if (fields?.length) return `${fields.map((field) => fieldLabels[field] ?? field).join(", ")} alanları değiştirildi.`;
  const permissions = log.metadata?.permissionCodes;
  if (permissions?.length) return `${permissions.length} yetki atandı.`;
  return `${log.entityType} kaydı üzerinde işlem yapıldı.`;
}

export function SettingsWorkspace() {
  const [tab, setTab] = useState<"organization" | "audit">("organization");
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getJson<Organization>("/api/crm/settings/organization"),
      getJson<AuditPage>("/api/crm/audit-logs?limit=25"),
    ])
      .then(([organizationResult, auditResult]) => {
        if (cancelled) return;
        setOrganization(organizationResult);
        setLogs(auditResult.data);
        setNextCursor(auditResult.page.nextCursor);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Firma ayarları alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  async function refreshAudit() {
    const result = await getJson<AuditPage>("/api/crm/audit-logs?limit=25");
    setLogs(result.data);
    setNextCursor(result.page.nextCursor);
  }

  async function saveOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") ?? "").trim(),
      businessEmail: String(form.get("businessEmail") ?? "").trim() || null,
      phone: String(form.get("phone") ?? "").trim() || null,
      address: String(form.get("address") ?? "").trim() || null,
      timeZone: String(form.get("timeZone") ?? "Europe/Istanbul"),
    };
    try {
      const response = await fetch("/api/crm/settings/organization", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(result, "Firma ayarları kaydedilemedi."));
      setOrganization(result as Organization);
      setNotice("Firma ayarları kaydedildi.");
      await refreshAudit();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Firma ayarları kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function loadMoreAudit() {
    if (!nextCursor) return;
    setLoading(true);
    setError("");
    try {
      const result = await getJson<AuditPage>(`/api/crm/audit-logs?limit=25&cursor=${encodeURIComponent(nextCursor)}`);
      setLogs((current) => [...current, ...result.data]);
      setNextCursor(result.page.nextCursor);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Denetim kayıtları alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <header className="customers-header settings-header">
        <div><small>YÖNETİM VE GÜVENLİK</small><h1>Firma Ayarları</h1><p>Kurumsal bilgileri ve yönetim işlemlerinin denetim geçmişini yönetin.</p></div>
      </header>

      <div className="team-tabs settings-tabs">
        <button className={tab === "organization" ? "active" : ""} onClick={() => setTab("organization")}>Firma bilgileri</button>
        <button className={tab === "audit" ? "active" : ""} onClick={() => setTab("audit")}>Denetim kayıtları <span>{logs.length}</span></button>
      </div>
      {error && <p className="customers-message error" role="alert">{error}</p>}
      {notice && <p className="customers-message success" role="status">{notice}</p>}

      {tab === "organization" ? (
        <div className="settings-layout">
          <section className="settings-panel">
            <header><div><h2>Kurumsal bilgiler</h2><p>CRM içinde kullanılan firma iletişim ve bölge bilgileri.</p></div></header>
            {loading && !organization ? <div className="settings-loading">Firma bilgileri yükleniyor…</div> : organization && (
              <form key={organization.updatedAt} onSubmit={saveOrganization}>
                <div className="settings-form-row"><label>Firma adı<input name="name" defaultValue={organization.name} required minLength={2} maxLength={200}/></label><label>Kurumsal e-posta<input name="businessEmail" type="email" defaultValue={organization.businessEmail ?? ""} maxLength={320} placeholder="info@firma.com"/></label></div>
                <div className="settings-form-row"><label>Telefon<input name="phone" defaultValue={organization.phone ?? ""} maxLength={50} placeholder="+90 212 000 00 00"/></label><label>Zaman dilimi<select name="timeZone" defaultValue={organization.timeZone}>{timeZones.map((zone) => <option key={zone} value={zone}>{zone}</option>)}</select></label></div>
                <label>Firma adresi<textarea name="address" defaultValue={organization.address ?? ""} rows={4} maxLength={1000} placeholder="Açık adres"/></label>
                <footer><small>Zaman dilimi, gösterge paneli ve rapor gün sınırlarında kullanılır.</small><button className="button button-primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Değişiklikleri kaydet"}</button></footer>
              </form>
            )}
          </section>

          <aside className="organization-summary">
            <header><span>ABONELİK ÖZETİ</span><h2>{organization?.plan ?? "—"}</h2><p>Plan ve limit değişiklikleri yalnızca platform yönetimi tarafından yapılır.</p></header>
            <dl><div><dt>Firma durumu</dt><dd className={organization?.status === "ACTIVE" ? "active" : "suspended"}>{organization?.status === "ACTIVE" ? "Aktif" : "Askıda"}</dd></div><div><dt>Kullanıcı limiti</dt><dd>{organization?.userLimit ?? "—"}</dd></div><div><dt>Firma kodu</dt><dd>{organization?.slug ?? "—"}</dd></div><div><dt>Onay tarihi</dt><dd>{organization?.approvedAt ? new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" }).format(new Date(organization.approvedAt)) : "—"}</dd></div></dl>
          </aside>
        </div>
      ) : (
        <section className="settings-panel audit-panel">
          <header><div><h2>Denetim geçmişi</h2><p>Firma ayarları, kullanıcılar ve roller üzerinde yapılan yönetim işlemleri.</p></div><span>Değiştirilemez kayıt</span></header>
          {!logs.length && !loading ? <div className="settings-loading">Henüz denetim kaydı oluşmadı.</div> : <div className="audit-list">{logs.map((log) => {
            const action = actionLabels[log.action] ?? { label: log.action, icon: "•" };
            return <article key={log.id}><i>{action.icon}</i><div><strong>{action.label}</strong><p>{auditDetail(log)}</p><small>{log.actorUser ? `${log.actorUser.displayName} · ${log.actorUser.email}` : "Sistem işlemi"}</small></div><time dateTime={log.createdAt}>{new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(log.createdAt))}</time></article>;
          })}</div>}
          {nextCursor && <button className="customers-load-more" onClick={loadMoreAudit} disabled={loading}>{loading ? "Yükleniyor…" : "Daha eski kayıtları göster"}</button>}
        </section>
      )}
    </>
  );
}
