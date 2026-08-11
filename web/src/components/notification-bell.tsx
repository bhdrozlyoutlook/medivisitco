"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  NotificationItem,
  NotificationPage,
  notificationClass,
  notificationDate,
  notificationIcon,
} from "./notification-types";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [count, setCount] = useState(0);

  async function load() {
    const [listResponse, countResponse] = await Promise.all([
      fetch("/api/crm/notifications?limit=5&unreadOnly=true", { cache: "no-store" }),
      fetch("/api/crm/notifications/unread-count", { cache: "no-store" }),
    ]);
    if (!listResponse.ok || !countResponse.ok) return;
    const list = await listResponse.json() as NotificationPage;
    const unread = await countResponse.json() as { count: number };
    setNotifications(list.data);
    setCount(unread.count);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/crm/notifications?limit=5&unreadOnly=true", { cache: "no-store" }),
      fetch("/api/crm/notifications/unread-count", { cache: "no-store" }),
    ])
      .then(async ([listResponse, countResponse]) => {
        if (!listResponse.ok || !countResponse.ok) return null;
        return {
          list: await listResponse.json() as NotificationPage,
          unread: await countResponse.json() as { count: number },
        };
      })
      .then((result) => {
        if (!result || cancelled) return;
        setNotifications(result.list.data);
        setCount(result.unread.count);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    function handleCount(event: Event) {
      const countEvent = event as CustomEvent<{ count: number }>;
      setCount(countEvent.detail.count);
      if (countEvent.detail.count === 0) setNotifications([]);
    }
    window.addEventListener("crm:notification-count", handleCount);
    return () => window.removeEventListener("crm:notification-count", handleCount);
  }, []);

  async function openTarget(notification: NotificationItem) {
    await fetch(`/api/crm/notifications/${notification.id}/read`, { method: "POST" });
    if (notification.targetUrl) window.location.assign(notification.targetUrl);
    else {
      setOpen(false);
      await load();
    }
  }

  return (
    <div className="notification-bell">
      <button className={open ? "active" : ""} onClick={() => { const next = !open; setOpen(next); if (next) void load(); }} aria-label={`Bildirimler${count ? `, ${count} okunmamış` : ""}`} aria-expanded={open}><span>♢</span>{count > 0 && <b>{count > 99 ? "99+" : count}</b>}</button>
      {open && <section className="notification-popover"><header><div><small>BİLDİRİMLER</small><h2>Yeni hatırlatmalar</h2></div><span>{count} okunmamış</span></header>{notifications.length ? <div className="notification-popover-list">{notifications.map((notification) => <button key={notification.id} onClick={() => openTarget(notification)}><i className={notificationClass(notification.type)}>{notificationIcon(notification.type)}</i><span><strong>{notification.title}</strong><small>{notification.message}</small><time>{notificationDate(notification.createdAt)}</time></span></button>)}</div> : <div className="notification-popover-empty"><i>✓</i><strong>Yeni bildirim yok</strong><p>Yaklaşan işler burada görünecek.</p></div>}<footer><Link href="/app/notifications" onClick={() => setOpen(false)}>Tüm bildirimleri gör →</Link></footer></section>}
    </div>
  );
}
