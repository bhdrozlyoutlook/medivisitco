"use client";

import { FormEvent, useState } from "react";

type Notice = { kind: "success" | "error"; message: string } | null;

function apiMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return message.join(" ");
    }
  }
  return fallback;
}

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [notice, setNotice] = useState<Notice>(null);
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const register = mode === "register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!register) {
      setNotice({ kind: "success", message: "Güvenli giriş Firebase bağlantısıyla etkinleştirilecek." });
      return;
    }

    setSubmitting(true);
    setNotice(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    const estimatedUserCount = Number(data.get("estimatedUserCount"));
    const payload = {
      contactName: data.get("contactName"),
      companyName: data.get("companyName"),
      email: data.get("email"),
      phone: data.get("phone") || undefined,
      sector: data.get("sector") || undefined,
      estimatedUserCount: Number.isFinite(estimatedUserCount) ? estimatedUserCount : undefined,
      message: data.get("message") || undefined,
    };

    try {
      const response = await fetch("/api/signup-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(apiMessage(result, "Başvuru gönderilemedi. Lütfen tekrar deneyin."));
      }
      form.reset();
      setNotice({
        kind: "success",
        message: "Başvurunuz alındı. İnceleme tamamlandığında iş e-posta adresiniz üzerinden bilgi vereceğiz.",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Başvuru gönderilemedi.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      {register ? (
        <>
          <div className="auth-field-row">
            <label>
              Adınız ve soyadınız
              <input name="contactName" autoComplete="name" placeholder="Burak Aydın" required />
            </label>
            <label>
              Firma adı
              <input name="companyName" autoComplete="organization" placeholder="Firmanızın adı" required />
            </label>
          </div>
          <label>
            İş e-postası
            <input name="email" type="email" autoComplete="email" placeholder="ad@firma.com" required />
          </label>
          <div className="auth-field-row">
            <label>
              Telefon <small>Opsiyonel</small>
              <input name="phone" type="tel" autoComplete="tel" placeholder="+90 5xx xxx xx xx" />
            </label>
            <label>
              Sektör <small>Opsiyonel</small>
              <select name="sector" defaultValue="">
                <option value="">Seçiniz</option>
                <option value="Sağlık">Sağlık</option>
                <option value="İlaç">İlaç</option>
                <option value="Medikal">Medikal</option>
                <option value="Hizmet">Hizmet</option>
                <option value="Diğer">Diğer</option>
              </select>
            </label>
          </div>
          <label>
            Tahmini kullanıcı sayısı
            <select name="estimatedUserCount" defaultValue="10" required>
              <option value="5">1–5 kişi</option>
              <option value="10">6–10 kişi</option>
              <option value="25">11–25 kişi</option>
              <option value="50">26–50 kişi</option>
              <option value="100">51+ kişi</option>
            </select>
          </label>
          <label>
            Kısa not <small>Opsiyonel</small>
            <textarea name="message" rows={3} maxLength={2000} placeholder="Ekibiniz ve ihtiyacınız hakkında kısa bir bilgi" />
          </label>
          <label className="consent-row">
            <input type="checkbox" required />
            <span><a href="#">Kullanım Koşulları</a> ve <a href="#">KVKK Aydınlatma Metni</a>’ni okudum.</span>
          </label>
        </>
      ) : (
        <>
          <label>
            İş e-postası
            <input name="email" type="email" autoComplete="email" placeholder="ad@firma.com" required />
          </label>
          <label>
            <span className="label-row">Şifre <a href="#">Şifremi unuttum</a></span>
            <span className="password-field">
              <input name="password" type={visible ? "text" : "password"} autoComplete="current-password" placeholder="En az 8 karakter" minLength={8} required />
              <button type="button" onClick={() => setVisible((value) => !value)} aria-label={visible ? "Şifreyi gizle" : "Şifreyi göster"}>{visible ? "Gizle" : "Göster"}</button>
            </span>
          </label>
        </>
      )}
      <button className="button auth-submit" type="submit" disabled={submitting}>
        {submitting ? "Gönderiliyor…" : register ? "Başvuruyu gönder" : "Giriş yap"} {!submitting && <span>→</span>}
      </button>
      {notice && <p className={`form-notice ${notice.kind}`} role="status">{notice.message}</p>}
    </form>
  );
}
