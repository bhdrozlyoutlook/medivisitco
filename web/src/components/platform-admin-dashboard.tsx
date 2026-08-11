"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Brand } from "./brand";

type Status = "PENDING" | "APPROVED" | "REJECTED";
type SignupRequest = {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string | null;
  sector: string | null;
  estimatedUserCount: number | null;
  message: string | null;
  status: Status;
  createdAt: string;
  adminNote: string | null;
};
type Organization = {
  id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "SUSPENDED";
  plan: string;
  userLimit: number;
  createdAt: string;
  _count: { users: number; customers: number; visits: number };
};
type Page<T> = { data: T[] };

function messageOf(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return fallback;
}

export function PlatformAdminDashboard() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [status, setStatus] = useState<Status>("PENDING");
  const [requests, setRequests] = useState<SignupRequest[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async (selectedStatus: Status) => {
    setLoading(true);
    setError("");
    try {
      const [requestResponse, organizationResponse] = await Promise.all([
        fetch(`/api/platform/signup-requests?status=${selectedStatus}&limit=100`, { cache: "no-store" }),
        fetch("/api/platform/organizations?limit=100", { cache: "no-store" }),
      ]);
      if (requestResponse.status === 401 || organizationResponse.status === 401) {
        setAuthenticated(false);
        return;
      }
      const requestPayload: unknown = await requestResponse.json().catch(() => null);
      const organizationPayload: unknown = await organizationResponse.json().catch(() => null);
      if (!requestResponse.ok) throw new Error(messageOf(requestPayload, "Başvurular alınamadı."));
      if (!organizationResponse.ok) throw new Error(messageOf(organizationPayload, "Firmalar alınamadı."));
      setRequests((requestPayload as Page<SignupRequest>).data);
      setOrganizations((organizationPayload as Page<Organization>).data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Veriler alınamadı.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/platform/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload: { authenticated: boolean }) => {
        setAuthenticated(payload.authenticated);
        if (payload.authenticated) void loadData("PENDING");
      })
      .catch(() => setAuthenticated(false));
  }, [loadData]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = event.currentTarget;
    const key = new FormData(form).get("key");
    const response = await fetch("/api/platform/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ key }),
    });
    const payload: unknown = await response.json().catch(() => null);
    setLoading(false);
    if (!response.ok) {
      setError(messageOf(payload, "Giriş yapılamadı."));
      return;
    }
    form.reset();
    setAuthenticated(true);
    await loadData(status);
  }

  function selectStatus(nextStatus: Status) {
    setStatus(nextStatus);
    void loadData(nextStatus);
  }

  async function review(id: string, action: "approve" | "reject") {
    const adminNote = action === "reject" ? window.prompt("Red notu (opsiyonel):") : undefined;
    if (action === "reject" && adminNote === null) return;
    if (action === "approve" && !window.confirm("Bu başvuruyu onaylayıp firma hesabını oluşturmak istiyor musunuz?")) return;
    setLoading(true);
    setError("");
    const response = await fetch(`/api/platform/signup-requests/${id}/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(action === "reject" ? { adminNote } : {}),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      setError(messageOf(payload, "İşlem tamamlanamadı."));
      setLoading(false);
      return;
    }
    await loadData(status);
  }

  async function toggleOrganization(organization: Organization) {
    const action = organization.status === "ACTIVE" ? "suspend" : "activate";
    if (!window.confirm(`${organization.name} için bu durum değişikliğini onaylıyor musunuz?`)) return;
    setLoading(true);
    const response = await fetch(`/api/platform/organizations/${organization.id}/${action}`, { method: "POST" });
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      setError(messageOf(payload, "Firma durumu değiştirilemedi."));
      setLoading(false);
      return;
    }
    await loadData(status);
  }

  async function logout() {
    await fetch("/api/platform/session", { method: "DELETE" });
    setAuthenticated(false);
    setRequests([]);
    setOrganizations([]);
  }

  if (authenticated === null) {
    return <main className="platform-admin-login"><p>Yönetim alanı hazırlanıyor…</p></main>;
  }

  if (!authenticated) {
    return (
      <main className="platform-admin-login">
        <section>
          <Brand />
          <span className="platform-admin-kicker">PLATFORM YÖNETİMİ</span>
          <h1>Yönetici girişi</h1>
          <p>Firma başvurularını incelemek için yerel platform yönetici anahtarınızı girin.</p>
          <form onSubmit={login}>
            <label>Yönetici anahtarı<input name="key" type="password" required autoComplete="current-password" /></label>
            <button className="button" disabled={loading}>{loading ? "Kontrol ediliyor…" : "Yönetim paneline gir"}</button>
          </form>
          {error && <p className="platform-admin-error" role="alert">{error}</p>}
          <Link href="/">← Siteye dön</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="platform-admin-shell">
      <aside>
        <Brand />
        <nav><a href="#basvurular">Başvurular</a><a href="#firmalar">Firmalar</a></nav>
        <button type="button" onClick={logout}>Güvenli çıkış</button>
      </aside>
      <section className="platform-admin-main">
        <header>
          <div><small>MEDIVISITCO</small><h1>Platform yönetimi</h1><p>Başvuruları onaylayın ve aktif firmaları yönetin.</p></div>
          <button className="platform-refresh" onClick={() => loadData(status)} disabled={loading}>↻ Yenile</button>
        </header>
        {error && <p className="platform-admin-error" role="alert">{error}</p>}

        <section id="basvurular" className="platform-panel">
          <div className="platform-panel-head"><div><h2>Firma başvuruları</h2><p>Kayıt formundan gelen talepler</p></div><b>{requests.length}</b></div>
          <div className="platform-tabs">
            {(["PENDING", "APPROVED", "REJECTED"] as Status[]).map((item) => (
              <button key={item} className={status === item ? "active" : ""} onClick={() => selectStatus(item)}>
                {item === "PENDING" ? "Bekleyen" : item === "APPROVED" ? "Onaylanan" : "Reddedilen"}
              </button>
            ))}
          </div>
          <div className="platform-list">
            {loading && !requests.length ? <p className="platform-empty">Yükleniyor…</p> : requests.length === 0 ? <p className="platform-empty">Bu durumda başvuru bulunmuyor.</p> : requests.map((request) => (
              <article key={request.id}>
                <div className="platform-company-mark">{request.companyName.slice(0, 2).toUpperCase()}</div>
                <div className="platform-request-info">
                  <h3>{request.companyName}</h3>
                  <p>{request.contactName} · <a href={`mailto:${request.email}`}>{request.email}</a></p>
                  <small>{request.sector || "Sektör belirtilmedi"} · {request.estimatedUserCount || "?"} kullanıcı · {new Intl.DateTimeFormat("tr-TR").format(new Date(request.createdAt))}</small>
                  {request.message && <blockquote>{request.message}</blockquote>}
                  {request.adminNote && <blockquote>Yönetici notu: {request.adminNote}</blockquote>}
                </div>
                {request.status === "PENDING" && <div className="platform-request-actions"><button className="approve" onClick={() => review(request.id, "approve")} disabled={loading}>Onayla</button><button className="reject" onClick={() => review(request.id, "reject")} disabled={loading}>Reddet</button></div>}
              </article>
            ))}
          </div>
        </section>

        <section id="firmalar" className="platform-panel">
          <div className="platform-panel-head"><div><h2>Kayıtlı firmalar</h2><p>Onaylanmış tenant hesapları</p></div><b>{organizations.length}</b></div>
          <div className="platform-org-grid">
            {organizations.map((organization) => (
              <article key={organization.id}>
                <span className={`platform-status ${organization.status.toLowerCase()}`}>{organization.status === "ACTIVE" ? "Aktif" : "Askıda"}</span>
                <h3>{organization.name}</h3><small>{organization.slug}</small>
                <dl><div><dt>Plan</dt><dd>{organization.plan}</dd></div><div><dt>Limit</dt><dd>{organization.userLimit}</dd></div><div><dt>Kullanıcı</dt><dd>{organization._count.users}</dd></div></dl>
                <button onClick={() => toggleOrganization(organization)} disabled={loading}>{organization.status === "ACTIVE" ? "Askıya al" : "Etkinleştir"}</button>
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
