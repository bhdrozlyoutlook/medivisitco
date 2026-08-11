import Link from "next/link";
import { Brand } from "./brand";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-container header-inner">
        <Brand />
        <nav aria-label="Ana menü">
          <a href="#ozellikler">Özellikler</a>
          <a href="#nasil-calisir">Nasıl çalışır?</a>
          <a href="#guvenlik">Güvenlik</a>
        </nav>
        <div className="header-actions">
          <Link className="text-link" href="/login">Giriş yap</Link>
          <Link className="button button-small" href="/register">Erken erişim <span>→</span></Link>
        </div>
      </div>
    </header>
  );
}
