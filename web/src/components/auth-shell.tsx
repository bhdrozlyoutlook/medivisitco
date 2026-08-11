import Link from "next/link";
import { Brand } from "./brand";

export function AuthShell({ children, title, description, footer }: { children: React.ReactNode; title: string; description: string; footer: React.ReactNode }) {
  return (
    <main className="auth-page">
      <section className="auth-side">
        <Brand />
        <div className="auth-side-copy">
          <span className="section-kicker light">SAHANIN RİTMİ SİZİNLE</span>
          <h2>Her müşteri temasını değerli bir adıma dönüştürün.</h2>
          <p>Ziyaret planından ekip görünürlüğüne kadar ihtiyacınız olan her şey tek platformda.</p>
        </div>
        <div className="auth-quote">
          <p>“Saha ekibinin gününü sadeleştiren, yöneticinin görünürlüğünü artıran bir çalışma alanı.”</p>
          <span><i>MV</i><b>Medivisitco ürün ekibi<small>İstanbul</small></b></span>
        </div>
        <div className="auth-pattern" aria-hidden="true"><i/><i/><i/></div>
      </section>
      <section className="auth-content">
        <Link href="/" className="auth-back">← Ana sayfaya dön</Link>
        <div className="auth-card">
          <div className="mobile-auth-brand"><Brand /></div>
          <h1>{title}</h1>
          <p>{description}</p>
          {children}
          <div className="auth-footer-line">{footer}</div>
        </div>
        <small className="auth-legal">© 2026 Medivisitco · Güvenli bağlantı</small>
      </section>
    </main>
  );
}
