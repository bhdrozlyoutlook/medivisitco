"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  NotificationItem,
  NotificationPage,
  notificationClass,
  notificationDate,
  notificationIcon,
  notificationMessage,
} from "./notification-types";

export function NotificationsWorkspace() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load(onlyUnread = unreadOnly) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/crm/notifications?limit=100${onlyUnread ? "&unreadOnly=true" : ""}`, { cache: "no-store" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(notificationMessage(payload, "Bildirimler alınamadı."));
      setNotifications((payload as NotificationPage).data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bildirimler alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    fetch("/api/crm/notifications?limit=100", { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json().catch(() => null);
        if (!response.ok) throw new Error(notificationMessage(payload, "Bildirimler alınamadı."));
        return payload as NotificationPage;
      })
      .then((page) => {
        if (!cancelled) setNotifications(page.data);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Bildirimler alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  function changeFilter(next: boolean) {
    setUnreadOnly(next);
    void load(next);
  }

  async function markRead(notification: NotificationItem) {
    if (notification.readAt) {
      if (notification.targetUrl) window.location.assign(notification.targetUrl);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/crm/notifications/${notification.id}/read`, { method: "POST" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(notificationMessage(payload, "Bildirim güncellenemedi."));
      if (notification.targetUrl) window.location.assign(notification.targetUrl);
      else await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bildirim güncellenemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function markAllRead() {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/crm/notifications/read-all", { method: "POST" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(notificationMessage(payload, "Bildirimler güncellenemedi."));
      setNotice("Tüm bildirimler okundu olarak işaretlendi.");
      window.dispatchEvent(new CustomEvent("crm:notification-count", { detail: { count: 0 } }));
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bildirimler güncellenemedi.");
    } finally {
      setSaving(false);
    }
  }

  const unreadCount = notifications.filter((notification) => !notification.readAt).length;

  return (
    <>
      <header className="customers-header notifications-header"><div><small>KİŞİSEL AKIŞ</small><h1>Bildirim Merkezi</h1><p>Yaklaşan ziyaretleri, geciken görevleri ve önemli aksiyonları tek akıştan takip edin.</p></div><button className="button notification-read-all" onClick={markAllRead} disabled={saving || unreadCount === 0}>✓ Tümünü okundu yap</button></header>
      <section className="notifications-summary"><article><span>Bu görünüm</span><strong>{notifications.length}</strong><small>bildirim</small></article><article><span>Okunmamış</span><strong>{unreadCount}</strong><small>aksiyon bekliyor</small></article><article><span>Hatırlatma aralığı</span><strong>24 saat</strong><small>görev ve ziyaretler</small></article></section>
      <section className="notifications-toolbar"><div><button className={!unreadOnly ? "active" : ""} onClick={() => changeFilter(false)}>Tümü</button><button className={unreadOnly ? "active" : ""} onClick={() => changeFilter(true)}>Okunmamış</button></div><Link href="/app/tasks">Görev merkezine git →</Link></section>
      {error && <p className="customers-message error" role="alert">{error}</p>}
      {notice && <p className="customers-message success" role="status">{notice}</p>}
      <section className="notifications-panel"><header><div><h2>{unreadOnly ? "Okunmamış bildirimler" : "Tüm bildirimler"}</h2><span>{notifications.length} kayıt</span></div><small>En yeni bildirimler üstte</small></header>{loading && !notifications.length ? <div className="notifications-empty"><i>◇</i><strong>Bildirimler yükleniyor…</strong><p>Yaklaşan görev ve ziyaretler kontrol ediliyor.</p></div> : !notifications.length ? <div className="notifications-empty"><i>✓</i><strong>{unreadOnly ? "Okunmamış bildirim yok" : "Henüz bildirim bulunmuyor"}</strong><p>24 saat içinde yaklaşan görev veya ziyaret olduğunda burada görünecek.</p></div> : <div className="notifications-list">{notifications.map((notification) => <article className={notification.readAt ? "read" : "unread"} key={notification.id}><i className={notificationClass(notification.type)}>{notificationIcon(notification.type)}</i><div><div><strong>{notification.title}</strong>{!notification.readAt && <span>Yeni</span>}</div><p>{notification.message}</p><small>{notification.scheduledFor ? `Planlanan zaman: ${notificationDate(notification.scheduledFor)}` : notificationDate(notification.createdAt)}</small></div><time>{notificationDate(notification.createdAt)}</time><button onClick={() => markRead(notification)} disabled={saving}>{notification.targetUrl ? "Detaya git →" : notification.readAt ? "Okundu" : "Okundu yap"}</button></article>)}</div>}</section>
    </>
  );
}
