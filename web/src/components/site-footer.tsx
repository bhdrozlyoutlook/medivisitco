import Link from "next/link";
import { Brand } from "./brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-container footer-main">
        <div><Brand /><p>Saha ziyaretlerini daha anlamlı müşteri ilişkilerine dönüştüren yeni nesil CRM.</p></div>
        <div className="footer-links"><strong>Ürün</strong><a href="#ozellikler">Özellikler</a><a href="#nasil-calisir">Nasıl çalışır?</a><a href="#guvenlik">Güvenlik</a></div>
        <div className="footer-links"><strong>Hesap</strong><Link href="/login">Giriş yap</Link><Link href="/register">Erken erişim</Link></div>
        <div className="footer-links"><strong>İletişim</strong><a href="mailto:hello@medivisitco.com">hello@medivisitco.com</a><span>İstanbul, Türkiye</span></div>
      </div>
      <div className="site-container footer-bottom"><span>© 2026 Medivisitco. Tüm hakları saklıdır.</span><div><a href="#">Gizlilik</a><a href="#">KVKK</a><a href="#">Kullanım koşulları</a></div></div>
    </footer>
  );
}
