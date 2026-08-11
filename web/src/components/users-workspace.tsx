"use client";

import { FormEvent, useEffect, useState } from "react";

type Role = {
  id: string;
  name: string;
  description: string | null;
  rolePermissions: Array<{ permission: Permission }>;
  _count: { userRoles: number };
};
type Permission = { id: string; code: string; description: string | null };
type User = {
  id: string;
  email: string;
  displayName: string;
  isActive: boolean;
  externalAuthId: string | null;
  createdAt: string;
  userRoles: Array<{ role: { id: string; name: string; deletedAt: string | null } }>;
};
type UsersPage = { data: User[]; page: { nextCursor: string | null; hasMore: boolean } };
type RolesResponse = { data: Role[]; permissions: Permission[] };

const permissionLabels: Record<string, string> = {
  "customers.read": "Müşterileri görüntüle",
  "customers.write": "Müşterileri yönet",
  "visits.read": "Ziyaretleri görüntüle",
  "visits.write": "Ziyaretleri yönet",
  "tasks.read": "Görevleri görüntüle",
  "tasks.write": "Görevleri yönet",
  "users.read": "Ekibi görüntüle",
  "users.write": "Ekibi yönet",
  "settings.manage": "Firma ayarlarını yönet",
};

function messageOf(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) return message.join(" ");
  }
  return fallback;
}

export function UsersWorkspace() {
  const [tab, setTab] = useState<"users" | "roles">("users");
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [userModal, setUserModal] = useState(false);
  const [roleModal, setRoleModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editingRole, setEditingRole] = useState<Role | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/crm/users?limit=50", { cache: "no-store" }),
      fetch("/api/crm/roles", { cache: "no-store" }),
    ])
      .then(async ([usersResponse, rolesResponse]) => {
        const usersPayload: unknown = await usersResponse.json().catch(() => null);
        const rolesPayload: unknown = await rolesResponse.json().catch(() => null);
        if (!usersResponse.ok) throw new Error(messageOf(usersPayload, "Kullanıcılar alınamadı."));
        if (!rolesResponse.ok) throw new Error(messageOf(rolesPayload, "Roller alınamadı."));
        return { users: usersPayload as UsersPage, roles: rolesPayload as RolesResponse };
      })
      .then((result) => {
        if (cancelled) return;
        setUsers(result.users.data);
        setNextCursor(result.users.page.nextCursor);
        setRoles(result.roles.data);
        setPermissions(result.roles.permissions);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Ekip verileri alınamadı.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  async function loadUsers(search = activeQuery, cursor?: string, append = false) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "50" });
    if (search) params.set("q", search);
    if (cursor) params.set("cursor", cursor);
    try {
      const response = await fetch(`/api/crm/users?${params}`, { cache: "no-store" });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(payload, "Kullanıcılar alınamadı."));
      const page = payload as UsersPage;
      setUsers((current) => append ? [...current, ...page.data] : page.data);
      setNextCursor(page.page.nextCursor);
      setActiveQuery(search);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kullanıcılar alınamadı.");
    } finally {
      setLoading(false);
    }
  }

  async function loadRoles() {
    const response = await fetch("/api/crm/roles", { cache: "no-store" });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new Error(messageOf(payload, "Roller alınamadı."));
    const result = payload as RolesResponse;
    setRoles(result.data);
    setPermissions(result.permissions);
  }

  function searchUsers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void loadUsers(query.trim());
  }

  function openUser(user: User | null) {
    setEditingUser(user);
    setUserModal(true);
    setError("");
  }

  function openRole(role: Role | null) {
    setEditingRole(role);
    setRoleModal(true);
    setError("");
  }

  async function saveUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const payload = {
      displayName: String(form.get("displayName") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      isActive: form.get("isActive") === "on",
      roleIds: form.getAll("roleIds").map(String),
    };
    try {
      const response = await fetch(
        editingUser ? `/api/crm/users/${editingUser.id}` : "/api/crm/users",
        { method: editingUser ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(result, "Kullanıcı kaydedilemedi."));
      setUserModal(false);
      setEditingUser(null);
      setNotice(editingUser ? "Kullanıcı bilgileri güncellendi." : "Yeni ekip üyesi oluşturuldu.");
      await loadUsers();
      await loadRoles();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Kullanıcı kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function saveRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") ?? "").trim(),
      description: String(form.get("description") ?? "").trim(),
      permissionCodes: form.getAll("permissionCodes").map(String),
    };
    try {
      const response = await fetch(
        editingRole ? `/api/crm/roles/${editingRole.id}` : "/api/crm/roles",
        { method: editingRole ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) throw new Error(messageOf(result, "Rol kaydedilemedi."));
      setRoleModal(false);
      setEditingRole(null);
      setNotice(editingRole ? "Rol ve yetkiler güncellendi." : "Yeni rol oluşturuldu.");
      await loadRoles();
      await loadUsers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Rol kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  }

  async function removeUser(user: User) {
    if (!window.confirm(`${user.displayName} kullanıcısını ekipten kaldırmak istiyor musunuz?`)) return;
    setLoading(true);
    setError("");
    const response = await fetch(`/api/crm/users/${user.id}`, { method: "DELETE" });
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      setError(messageOf(payload, "Kullanıcı kaldırılamadı."));
      setLoading(false);
      return;
    }
    setNotice("Kullanıcı ekipten kaldırıldı.");
    await loadUsers();
    await loadRoles();
  }

  return (
    <>
      <header className="customers-header team-header">
        <div><small>FİRMA YÖNETİMİ</small><h1>Ekip ve Roller</h1><p>Kullanıcı erişimlerini, görev rollerini ve CRM yetkilerini yönetin.</p></div>
        <button className="button button-primary" onClick={() => tab === "users" ? openUser(null) : openRole(null)}>+ {tab === "users" ? "Ekip üyesi" : "Yeni rol"}</button>
      </header>

      <div className="team-tabs"><button className={tab === "users" ? "active" : ""} onClick={() => setTab("users")}>Kullanıcılar <span>{users.length}</span></button><button className={tab === "roles" ? "active" : ""} onClick={() => setTab("roles")}>Roller ve yetkiler <span>{roles.length}</span></button></div>
      {error && <p className="customers-message error" role="alert">{error}</p>}
      {notice && <p className="customers-message success" role="status">{notice}</p>}

      {tab === "users" ? (
        <>
          <section className="customers-toolbar team-toolbar"><form onSubmit={searchUsers}><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ad veya e-posta ara" aria-label="Kullanıcı ara"/><button>Ara</button></form><div><strong>{users.filter((user) => user.isActive).length}</strong><span>aktif kullanıcı</span></div></section>
          <section className="team-list">
            {loading && !users.length ? <div className="customers-empty"><b>Yükleniyor…</b></div> : !users.length ? <div className="customers-empty"><i>◉</i><b>Henüz ekip üyesi yok</b><p>İlk kullanıcıyı ekleyerek görev paylaşımına başlayın.</p></div> : users.map((user) => (
              <article className="team-user-row" key={user.id}><i>{user.displayName.slice(0, 2).toUpperCase()}</i><div><strong>{user.displayName}</strong><small>{user.email}</small></div><div className="team-role-tags">{user.userRoles.filter(({ role }) => !role.deletedAt).map(({ role }) => <span key={role.id}>{role.name}</span>)}{!user.userRoles.length && <small>Rol atanmamış</small>}</div><span className={`team-user-status ${user.isActive ? "active" : "pending"}`}>{user.isActive ? "Erişim açık" : "Erişim kapalı"}</span><small className="firebase-state">{user.externalAuthId ? "Kimlik bağlı" : "Firebase bekliyor"}</small><div className="customer-actions"><button onClick={() => openUser(user)}>Düzenle</button><button className="danger" onClick={() => removeUser(user)}>Kaldır</button></div></article>
            ))}
            {nextCursor && <button className="customers-load-more" onClick={() => loadUsers(activeQuery, nextCursor, true)} disabled={loading}>Daha fazla kullanıcı göster</button>}
          </section>
        </>
      ) : (
        <section className="roles-grid">
          {roles.map((role) => <article key={role.id}><header><div><span>ROL</span><h2>{role.name}</h2></div><button onClick={() => openRole(role)}>Düzenle</button></header><p>{role.description || "Bu rol için açıklama eklenmemiş."}</p><div className="role-permissions">{role.rolePermissions.map(({ permission }) => <span key={permission.id}>✓ {permissionLabels[permission.code] || permission.code}</span>)}</div><footer><strong>{role._count.userRoles}</strong> kullanıcıya atanmış</footer></article>)}
          {!roles.length && <div className="customers-empty"><i>□</i><b>Henüz rol yok</b><p>Yetki grupları oluşturup kullanıcılara atayın.</p></div>}
        </section>
      )}

      {userModal && <div className="customer-modal-backdrop"><section className="customer-modal team-modal" role="dialog" aria-modal="true"><header><div><small>{editingUser ? "KULLANICIYI DÜZENLE" : "YENİ EKİP ÜYESİ"}</small><h2>{editingUser ? "Kullanıcı bilgileri" : "Ekibe kullanıcı ekle"}</h2></div><button onClick={() => setUserModal(false)}>×</button></header><form key={editingUser?.id ?? "create"} onSubmit={saveUser}><label>Ad ve soyad<input name="displayName" defaultValue={editingUser?.displayName ?? ""} required maxLength={200} autoFocus/></label><label>İş e-postası<input name="email" type="email" defaultValue={editingUser?.email ?? ""} required maxLength={320}/></label><fieldset><legend>Roller</legend>{roles.map((role) => <label className="team-check" key={role.id}><input type="checkbox" name="roleIds" value={role.id} defaultChecked={editingUser?.userRoles.some(({ role: current }) => current.id === role.id)}/><span><strong>{role.name}</strong><small>{role.description || "Rol açıklaması yok"}</small></span></label>)}</fieldset><label className="team-switch"><input type="checkbox" name="isActive" defaultChecked={editingUser?.isActive ?? true}/><span><strong>CRM erişimi açık</strong><small>Firebase bağlandığında kimlik doğrulama ayrıca etkinleştirilecek.</small></span></label><footer><button type="button" onClick={() => setUserModal(false)}>Vazgeç</button><button className="button button-primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Kullanıcıyı kaydet"}</button></footer></form></section></div>}

      {roleModal && <div className="customer-modal-backdrop"><section className="customer-modal team-modal" role="dialog" aria-modal="true"><header><div><small>{editingRole ? "ROLÜ DÜZENLE" : "YENİ YETKİ GRUBU"}</small><h2>{editingRole ? "Rol ve yetkiler" : "Yeni rol oluştur"}</h2></div><button onClick={() => setRoleModal(false)}>×</button></header><form key={editingRole?.id ?? "create"} onSubmit={saveRole}><label>Rol adı<input name="name" defaultValue={editingRole?.name ?? ""} required maxLength={100} autoFocus/></label><label>Açıklama<textarea name="description" defaultValue={editingRole?.description ?? ""} rows={2} maxLength={500}/></label><fieldset><legend>CRM yetkileri</legend><div className="permission-grid">{permissions.map((permission) => <label className="team-check" key={permission.id}><input type="checkbox" name="permissionCodes" value={permission.code} defaultChecked={editingRole?.rolePermissions.some(({ permission: current }) => current.code === permission.code)}/><span><strong>{permissionLabels[permission.code] || permission.code}</strong><small>{permission.code}</small></span></label>)}</div></fieldset><footer><button type="button" onClick={() => setRoleModal(false)}>Vazgeç</button><button className="button button-primary" disabled={saving}>{saving ? "Kaydediliyor…" : "Rolü kaydet"}</button></footer></form></section></div>}
    </>
  );
}
