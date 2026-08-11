"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";

type Customer = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  externalRef: string | null;
  createdAt: string;
};
type CustomerPage = {
  data: Customer[];
  page: { nextCursor: string | null; hasMore: boolean };
};

function messageOf(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return message.join(" ");
    }
  }
  return fallback;
}

function optional(form: FormData, name: string): string | undefined {
  const value = form.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function CustomersWorkspace() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/crm/customers?limit=20", { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(messageOf(payload, "Müşteriler alınamadı."));
        return payload as CustomerPage;
      })
      .then((page) => {
        if (cancelled) return;
        setCustomers(page.data);
        setNextCursor(page.page.nextCursor);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Müşteriler alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  async function loadCustomers(search: string, cursor?: string, append = false) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "20" });
    if (search) params.set("q", search);
    if (cursor) params.set("cursor", cursor);
    try {
      const response = await fetch(`/api/crm/customers?${params}`, { cache: "no-store" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload, "Müşteriler alınamadı."));
      const page = payload as CustomerPage;
      setCustomers((current) => append ? [...current, ...page.data] : page.data);
      setNextCursor(page.page.nextCursor);
      setActiveQuery(search);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Müşteriler alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadCustomers(query.trim());
  }

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
    setError("");
  }

  function openEdit(customer: Customer) {
    setEditing(customer);
    setModalOpen(true);
    setError("");
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") ?? "").trim(),
      email: optional(form, "email"),
      phone: optional(form, "phone"),
      address: optional(form, "address"),
      externalRef: optional(form, "externalRef"),
    };
    try {
      const response = await fetch(
        editing ? `/api/crm/customers/${editing.id}` : "/api/crm/customers",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(result, "Müşteri kaydedilemedi."));
      setModalOpen(false);
      setEditing(null);
      setNotice(editing ? "Müşteri bilgileri güncellendi." : "Yeni müşteri oluşturuldu.");
      await loadCustomers(activeQuery);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Müşteri kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function removeCustomer(customer: Customer) {
    if (!window.confirm(`${customer.name} kaydını silmek istediğinize emin misiniz?`)) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/crm/customers/${customer.id}`, { method: "DELETE" });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        throw new Error(messageOf(payload, "Müşteri silinemedi."));
      }
      setNotice("Müşteri kaydı silindi.");
      await loadCustomers(activeQuery);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Müşteri silinemedi.");
      setLoading(false);
    }
  }

  return (
    <>
      <header className="customers-header">
        <div><small>MÜŞTERİ YÖNETİMİ</small><h1>Müşteriler</h1><p>Firma kayıtlarını, iletişim bilgilerini ve ziyaret bağlamını yönetin.</p></div>
        <button className="button button-primary" onClick={openCreate}>+ Yeni müşteri</button>
      </header>

      <section className="customers-toolbar">
        <form onSubmit={search}>
          <span>⌕</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ad, e-posta veya telefon ara" aria-label="Müşteri ara" />
          <button type="submit">Ara</button>
        </form>
        <div><strong>{customers.length}</strong><span>görüntülenen kayıt</span></div>
      </section>

      {error && <p className="customers-message error" role="alert">{error}</p>}
      {notice && <p className="customers-message success" role="status">{notice}</p>}

      <section className="customers-panel">
        <div className="customers-table-head"><span>Firma / kişi</span><span>İletişim</span><span>Adres</span><span>Oluşturulma</span><span>İşlem</span></div>
        <div className="customers-table-body">
          {loading && customers.length === 0 ? (
            <div className="customers-empty"><b>Yükleniyor…</b><p>Müşteri kayıtları PostgreSQL’den alınıyor.</p></div>
          ) : customers.length === 0 ? (
            <div className="customers-empty"><i>◎</i><b>{activeQuery ? "Aramanızla eşleşen müşteri yok" : "Henüz müşteri eklenmedi"}</b><p>{activeQuery ? "Farklı bir arama ifadesi deneyin." : "İlk gerçek CRM kaydınızı oluşturarak başlayın."}</p>{!activeQuery && <button onClick={openCreate}>+ İlk müşteriyi ekle</button>}</div>
          ) : customers.map((customer) => (
            <article className="customer-row" key={customer.id}>
              <div className="customer-identity"><i>{customer.name.slice(0, 2).toUpperCase()}</i><span><strong>{customer.name}</strong><small>{customer.externalRef || "Referans kodu yok"}</small></span></div>
              <div className="customer-contact"><a href={customer.email ? `mailto:${customer.email}` : undefined}>{customer.email || "E-posta yok"}</a><small>{customer.phone || "Telefon yok"}</small></div>
              <p>{customer.address || "Adres bilgisi yok"}</p>
              <time>{new Intl.DateTimeFormat("tr-TR").format(new Date(customer.createdAt))}</time>
              <div className="customer-actions"><Link href={`/app/customers/${customer.id}`}>Detay</Link><button onClick={() => openEdit(customer)} aria-label={`${customer.name} kaydını düzenle`}>Düzenle</button><button className="danger" onClick={() => removeCustomer(customer)} aria-label={`${customer.name} kaydını sil`}>Sil</button></div>
            </article>
          ))}
        </div>
        {nextCursor && <button className="customers-load-more" onClick={() => loadCustomers(activeQuery, nextCursor, true)} disabled={loading}>{loading ? "Yükleniyor…" : "Daha fazla müşteri göster"}</button>}
      </section>

      {modalOpen && (
        <div className="customer-modal-backdrop" role="presentation">
          <section className="customer-modal" role="dialog" aria-modal="true" aria-labelledby="customer-modal-title">
            <header><div><small>{editing ? "KAYDI DÜZENLE" : "YENİ KAYIT"}</small><h2 id="customer-modal-title">{editing ? "Müşteri bilgileri" : "Yeni müşteri ekle"}</h2></div><button onClick={() => setModalOpen(false)} aria-label="Pencereyi kapat">×</button></header>
            <form key={editing?.id ?? "create"} onSubmit={saveCustomer}>
              <label>Firma veya kişi adı<input name="name" defaultValue={editing?.name} maxLength={200} required autoFocus /></label>
              <div className="customer-form-row"><label>E-posta<input name="email" type="email" defaultValue={editing?.email ?? ""} maxLength={320} /></label><label>Telefon<input name="phone" type="tel" defaultValue={editing?.phone ?? ""} maxLength={50} /></label></div>
              <label>Adres<textarea name="address" rows={3} defaultValue={editing?.address ?? ""} maxLength={1000} /></label>
              <label>Referans kodu<input name="externalRef" defaultValue={editing?.externalRef ?? ""} maxLength={120} placeholder="Örn. CRM-001" /></label>
              <footer><button type="button" onClick={() => setModalOpen(false)}>Vazgeç</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? "Kaydediliyor…" : editing ? "Değişiklikleri kaydet" : "Müşteriyi oluştur"}</button></footer>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
