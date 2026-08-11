"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const A = "/reference-assets/";

const toolIcons = [
  "040-674190c4b420a7037162cb8d_logo-03.png",
  "041-674190c4e9582b81cc4217e6_logo-02.png",
  "042-674190c5e07a9c6e752c3ac1_logo-04.png",
  "043-674190c448f890ca073507e8_logo-14.png",
  "044-674190c49a63909d7b018ced_logo-13.png",
  "045-674190c4b2fb09ccc5151143_logo-12.png",
  "046-674190c5b3ba584321db5012_logo-15.png",
  "047-674190c49a63909d7b018cb1_logo-18.png",
];

const testimonials = [
  ["Ayşe Kaya", "Bölge Müdürü", "Ekibin sahadaki temposunu ilk kez bu kadar net görebiliyoruz. Haftalık rapor hazırlama süremiz ciddi biçimde azaldı.", "059-67375a154df79eac48824a83_Client-20Photo-203-p-500.webp"],
  ["Mert Demir", "Satış Uzmanı", "Müşteri geçmişi ve ziyaret notları tek yerde olunca görüşmelere çok daha hazırlıklı giriyorum.", "064-67375a154df79eac48824a81_Client-20Photo-205-p-500.webp"],
  ["Selin Yılmaz", "Operasyon Yöneticisi", "Planlama, saha takibi ve sonuçlar aynı akışta. Dağınık tablolarla uğraşmayı bıraktık.", "065-67375a154df79eac48824a85_Client-20Photo-202-p-500.webp"],
  ["Emre Çelik", "Takım Lideri", "Mobil kullanım sade ve hızlı. Ekip uygulamayı eğitim almadan kullanmaya başladı.", "067-67375a154df79eac48824a80_Client-20Photo-204-p-500.webp"],
  ["Elif Aksoy", "Müşteri Deneyimi", "Rol ve organizasyon yapısı sayesinde herkes yalnızca görmesi gereken veriye ulaşıyor.", "059-67375a154df79eac48824a83_Client-20Photo-203-p-500.webp"],
  ["Can Arslan", "Saha Satış", "Günün rotasını ve tamamlanacak işleri tek ekranda görmek sahada büyük rahatlık sağlıyor.", "064-67375a154df79eac48824a81_Client-20Photo-205-p-500.webp"],
];

const blogs = [
  ["Saha Yönetimi", "Başarılı bir ziyaret planının 5 temel adımı", "068-666554312a38a8a633070f92_Blog-Image-05.png", "Ayşe Kaya"],
  ["Müşteri Deneyimi", "CRM verisini ekip kültürüne dönüştürmek", "071-67375a154df79eac48824bc2_Blog-Image-4-p-500.jpg", "Mert Demir"],
  ["Verimlilik", "Saha ekipleri için ölçülebilir hedefler", "073-665af5ee798a95c3f13a62b6_Blog-Image-3.jpg", "Selin Yılmaz"],
];

export function ReferenceLanding() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    const elements = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    root.classList.add("motion-ready");

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      elements.forEach((element) => element.classList.add("is-visible"));
      return () => root.classList.remove("motion-ready");
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -7% 0px" },
    );

    elements.forEach((element) => observer.observe(element));
    return () => {
      observer.disconnect();
      root.classList.remove("motion-ready");
    };
  }, []);

  return (
    <main className="clone-page">
      <div className="syncly-loader" aria-hidden="true">
        <div className="syncly-loader-lockup">
          <span className="syncly-loader-brand"><span className="clone-logo-mark">M</span><strong>MediVisitco</strong></span>
          <span className="syncly-loader-copy">Sahayı tek yerden<br/>kolayca yönetin</span>
        </div>
      </div>
      <header className="clone-nav">
        <div className="clone-container clone-nav-inner">
          <Link href="/" className="clone-logo" aria-label="Medivisitco ana sayfa">
            <span className="clone-logo-mark">M</span><strong>MediVisitco</strong>
          </Link>
          <nav className={menuOpen ? "clone-menu open" : "clone-menu"} aria-label="Ana menü">
            <a href="#hakkimizda" onClick={() => setMenuOpen(false)}>Hakkımızda</a>
            <a href="#ozellikler" onClick={() => setMenuOpen(false)}>Özellikler</a>
            <div className="clone-dropdown">
              <button onClick={() => setPagesOpen((value) => !value)} aria-expanded={pagesOpen}>Sayfalar <span>⌄</span></button>
              {pagesOpen && <div className="clone-dropdown-panel"><Link href="/app">CRM Paneli</Link><Link href="/login">Giriş</Link><Link href="/register">Kayıt</Link></div>}
            </div>
            <a href="#kullanim">Kullanım Alanları</a>
            <a href="#iletisim">İletişim</a>
          </nav>
          <div className="clone-nav-actions">
            <Link className="clone-login" href="/login">Giriş</Link>
            <Link className="clone-button small" href="/register">Hemen Başla <span>→</span></Link>
            <button className="clone-menu-button" onClick={() => setMenuOpen((value) => !value)} aria-label="Menüyü aç veya kapat" aria-expanded={menuOpen}><span/><span/><span/></button>
          </div>
        </div>
      </header>

      <section className="syncly-hero" id="hakkimizda">
        <div className="syncly-hero-container">
          <div className="syncly-hero-header">
            <Link className="syncly-app-pill" href="/register">
              <span>Uygulamayı</span>
              <span className="syncly-material-icon">download</span>
            </Link>
            <h1>
              <span>Sahayı tek yerde</span>
              <span>kolayca <span className="syncly-word-rotator" aria-label="yönetin"><em>Yönetin</em><em aria-hidden="true">Planlayın</em><em aria-hidden="true">İzleyin</em></span></span>
            </h1>
          </div>

          <div className="syncly-phone-stage">
            <div className="syncly-phone syncly-phone-left">
              <div className="syncly-trust-card">
                <strong>15B+ kullanıcı güveniyor</strong>
                <div className="syncly-avatar-row">
                  {["persona-12.avif", "persona-02.avif", "persona-05.avif", "persona-07.avif"].map((avatar) => <Image key={avatar} src={`/syncly-assets/${avatar}`} alt="" width={36} height={36}/>) }
                  <span className="syncly-avatar-icon syncly-material-icon">rocket_launch</span>
                </div>
              </div>
              <Image src="/syncly-assets/mockup-left-medivisitco-v3.png" alt="Medivisitco mobil uygulama açılış ekranı" width={304} height={722} priority/>
            </div>

            <div className="syncly-phone syncly-phone-right">
              <div className="syncly-notification-stack">
                <span className="syncly-notification accent"><i className="syncly-material-icon">chat</i>4 yeni mesaj</span>
                <span className="syncly-notification dark"><i className="syncly-material-icon">check</i>2 yeni görev</span>
              </div>
              <Image src="/syncly-assets/mockup-right.avif" alt="Medivisitco mobil çalışma alanı" width={304} height={722} priority/>
            </div>

            <div className="syncly-floating-actions" aria-label="Hızlı işlemler">
              <Link href="/" aria-label="Ana sayfa"><span className="syncly-material-icon">home</span></Link>
              <a href="#iletisim" aria-label="İletişim"><span className="syncly-material-icon">chat</span></a>
              <Link href="/register">Hemen başla</Link>
            </div>
          </div>

          <div className="syncly-hero-content">
            <div className="syncly-hero-cta">
              <h2>Planlayın, yönetin ve sonucu görün;<br/>Medivisitco ile sahada önde olun.</h2>
              <div className="syncly-hero-buttons">
                <Link href="/register">Hemen başla</Link>
                <a href="#iletisim">Demo isteyin</a>
              </div>
            </div>
            <div className="syncly-hero-description">
              <h3>Akıllı. Sade. Güçlü.</h3>
              <p>Müşterilerinizi, ziyaretlerinizi ve ekibinizi tek yerde buluşturun. Planları paylaşın, sahayı takip edin ve her sonucu güvenle yönetin.</p>
            </div>
          </div>

          <div className="syncly-partner-marquee" aria-label="Birlikte çalıştığımız markalar">
            <div className="syncly-partner-track">
              {[1,2,3,4,5,1,2,3,4,5].map((logo, index) => <Image key={`${logo}-${index}`} src={`/syncly-assets/partner-${logo}.svg`} alt="" width={160} height={36}/>) }
            </div>
          </div>
        </div>
      </section>

      <section className="clone-section clone-features" id="ozellikler">
        <SectionTitle badge="Temel özellikler" title={<>Öne Çıkan<br/><span>Özellikleri Keşfedin</span></>} />
        <div className="clone-container clone-feature-layout">
          <div className="clone-feature-left">
            <div className="clone-feature-top-grid">
              <article className="clone-feature-card feature-purple" data-reveal="up">
                <h3>Saha ekibinizle<br/>anında etkileşim</h3>
                <Image src={`${A}019-673829ffa5741ddf296690a5_assset-1.avif`} alt="Mobil CRM ekranı" width={401} height={457}/>
              </article>
              <article className="clone-feature-card feature-ownership" data-reveal="up" style={{"--reveal-delay":"80ms"} as React.CSSProperties}>
                <Image src={`${A}020-6739642a6ccbf2bcc15f652d_asset-2.avif`} alt="Ziyaret performansı" width={401} height={367}/>
                <div><h3>Ziyaret hedeflerinizi<br/>tek bakışta yönetin</h3><p>Planları, sonuçları ve ekip performansını anlaşılır bir çalışma alanında takip edin.</p></div>
              </article>
            </div>
            <div className="clone-feature-bottom-grid">
              <article className="clone-feature-card feature-photo" data-reveal="up" style={{"--reveal-delay":"80ms"} as React.CSSProperties}><Image src={`${A}021-6739642a04bcc00824e07709_card-03.avif`} alt="Saha ziyareti" width={299} height={328}/></article>
              <article className="clone-feature-card feature-graph" data-reveal="up" style={{"--reveal-delay":"160ms"} as React.CSSProperties}><Image src={`${A}022-6739642af0694f8a0b2aabd8_Graph.avif`} alt="Performans grafiği" width={259} height={289}/></article>
              <article className="clone-feature-card feature-technology" data-reveal="up" style={{"--reveal-delay":"240ms"} as React.CSSProperties}><div><span>SAHA TEKNOLOJİSİ</span><h3>Medivisitco ekip yönetimini kolaylaştırır</h3></div><Image src={`${A}023-6739642ab0f7e2eae3b1896c_asset-6.avif`} alt="Rapor özeti" width={209} height={185}/></article>
            </div>
          </div>
          <div className="clone-feature-right">
            <article className="clone-feature-card feature-qr" data-reveal="up" style={{"--reveal-delay":"160ms"} as React.CSSProperties}><Image src={`${A}024-67472d40ca1ad8229c233e87_asset-4-p-500.png`} alt="Mobil uygulama bağlantısı" width={276} height={234}/></article>
            <a className="clone-feature-card feature-download" href="/register" data-reveal="right" style={{"--reveal-delay":"200ms"} as React.CSSProperties}><strong>Mobil uygulamayı<br/>indirin</strong><Image src={`${A}025-673965aeebf91b07fc2acca3_Frame-1618874049.svg`} alt="" width={22} height={23}/></a>
            <article className="clone-feature-card feature-phone" data-reveal="up" style={{"--reveal-delay":"260ms"} as React.CSSProperties}><Image src={`${A}026-6739d23fa6ff68067b527fd8_iPhone-14-Pro-Max.avif`} alt="Medivisitco mobil uygulama ekranı" width={316} height={434}/></article>
          </div>
        </div>
      </section>

      <section className="clone-section clone-future">
        <SectionTitle badge="Avantajlar" title={<>Saha Yönetiminin<br/><span>Geleceğini Deneyimleyin</span></>} />
        <div className="clone-tabs" role="tablist" data-reveal="up">{["Daha Az Stres", "Planlı Büyüme", "Güvenli Veri"].map((tab, i) => <button key={tab} onClick={() => setActiveTab(i)} className={activeTab === i ? "active" : ""} role="tab" aria-selected={activeTab === i}>{tab}</button>)}</div>
        <div className="clone-container clone-benefit-grid">
          <div className="clone-benefit-copy" data-reveal="left"><h3>{["Zaman kazanın ve saha yükünü azaltın", "Ekibinizle ölçülebilir şekilde büyüyün", "Her organizasyonun verisini koruyun"][activeTab]}</h3><p>{["Günün programını, müşteri geçmişini ve ziyaret sonuçlarını tek yerde tutun. Ekibiniz sahaya, siz büyümeye odaklanın.", "Ziyaret sonuçlarını görün, hedefleri izleyin ve güçlü müşteri ilişkilerini sürdürülebilir bir sisteme dönüştürün.", "Organizasyon bazlı veri izolasyonu, rol ve izinlerle güvenli ve profesyonel bir çalışma alanı oluşturun."][activeTab]}</p><Link className="clone-button" href="/register">Hemen Başla <span>→</span></Link></div>
          <div className="clone-benefit-art" data-reveal="right"><Image src={`${A}030-6741d93e166458858af2a0e3_img-2-p-800.png`} alt="Mobil ziyaret yönetimi" width={780} height={748}/></div>
        </div>
        <div className="clone-container clone-trust-line" data-reveal="up"><p>500.000&apos;den fazla saha çalışanının sevdiği güvenilir deneyim.</p>{[["4.7","App Store"],["4.6","Google"],["4.8","Güven"]].map(([score,label])=><div key={label}><strong>{score} ★</strong><small>{label}</small></div>)}</div>
      </section>

      <section className="clone-section clone-dark" id="kullanim">
        <div className="clone-container clone-dark-card" data-reveal="scale">
          <h2>Medivisitco&apos;yu<br/>Kullandığınız Araçlarla Birleştirin</h2>
          <p>Web uygulaması • iOS ve Android • Güvenli API</p>
          <div className="clone-tool-icons" aria-hidden="true">{toolIcons.map((icon, i) => <Image key={icon} className={`clone-tool-icon icon-${i + 1}`} src={`${A}${icon}`} alt="" width={56} height={56} style={{"--float-delay":`${i * -0.45}s`} as React.CSSProperties}/>)}</div>
          <div className="clone-dark-art"><Image src={`${A}037-67382d69e460f410acb6d491_assset-5.avif`} alt="Müşteri ekranı" width={260} height={534}/><Image src={`${A}038-67382d6970127bc2692dc5a8_assset-6.avif`} alt="Ziyaret ekranı" width={400} height={822}/><Image src={`${A}039-67382d69e5de7d9524f60ec2_assset-4.avif`} alt="Rapor ekranı" width={260} height={534}/></div>
        </div>
      </section>

      <section className="clone-section clone-product-showcase">
        <div className="clone-container clone-showcase-heading"><div data-reveal="left"><span className="clone-badge">Her yerde erişim</span><h2>Öne Çıkan<br/><span>Deneyimleri Keşfedin</span></h2></div><p data-reveal="right">Müşteri bilgileri, ziyaret akışı ve ekip performansı web ve mobil uygulamalarda aynı sade deneyimle yanınızda.</p></div>
        <div className="clone-container clone-showcase-gallery"><div className="clone-showcase-left" data-reveal="left"><Image src={`${A}049-673b2ff8e3411db2d55f188a_asset.avif`} alt="Medivisitco mobil müşteri ekranı" width={420} height={760}/></div><div className="clone-showcase-middle" data-reveal="up"><div className="clone-visit-photo"><Image src={`${A}050-673bedad885417cb82968f35_Rectangle-6988.avif`} alt="Saha ekibi müşteri ziyareti" width={640} height={420}/><Image className="bubble one" src={`${A}051-673beee4885417cb8297c69a_asset-4.avif`} alt="Ziyaret bildirimi" width={280} height={120}/><Image className="bubble two" src={`${A}052-673bf11e9c334d22ddadb3dc_Frame-1215873785-1-.avif`} alt="Müşteri notu" width={280} height={120}/></div><Image className="clone-middle-card" src={`${A}053-673b2ff74662058061818fbe_Group-1071.avif`} alt="Medivisitco uygulama kartı" width={620} height={260}/></div><div className="clone-showcase-right" data-reveal="right"><Image src={`${A}054-673b2ff8e93fb7a05a4dee12_Group-1064.avif`} alt="Medivisitco web ve mobil deneyimi" width={420} height={760}/></div></div>
      </section>

      <section className="clone-section clone-automation">
        <SectionTitle badge="Akıllı süreçler" title={<>Ekibiniz İçin<br/><span>Güçlü Özellikler</span></>} subtitle="Ziyaretten rapora kadar saha operasyonunuzun ihtiyaç duyduğu bütün araçlar." />
        <div className="clone-container clone-automation-grid"><div className="clone-automation-art" data-reveal="left"><Image src={`${A}055-673841e20036ea328216ae15_Display-Content-2x.avif`} alt="CRM özellik ekranları" width={870} height={589}/></div><article data-reveal="right"><span className="clone-round-icon">✓</span><h3>Müşterilerinizi ve ziyaretlerinizi bağlayın</h3><p>Her ziyaret doğru müşteriyle, sorumlu kullanıcıyla ve organizasyonla ilişkilensin. Ekibiniz daima güncel bağlamla çalışsın.</p><ul><li>Hızlı ve kolay başlangıç</li><li>Ekipler için ölçeklenebilir</li><li>Güvenli tenant yapısı</li></ul></article></div>
      </section>

      <section className="clone-section clone-testimonials">
        <SectionTitle badge="Kullanıcı yorumları" title={<>Başkaları Bizim İçin<br/><span>Neler Söylüyor?</span></>} subtitle="Sahada daha düzenli, ölçülebilir ve ortak bir çalışma biçimi kuran ekiplerin deneyimleri." />
        <div className="clone-container clone-testimonial-grid">{testimonials.map(([name,role,quote,avatar],i)=><article data-reveal="up" style={{"--reveal-delay":`${(i % 3) * 90}ms`} as React.CSSProperties} className={i===2||i===3?"featured":""} key={`${name}-${i}`}><div className="clone-person"><Image src={`${A}${avatar}`} alt="" width={44} height={44}/><div><strong>{name}</strong><small>{role}</small></div></div><p>“{quote}”</p><time>Ağustos 2026</time></article>)}</div>
      </section>

      <section className="clone-section clone-blogs">
        <SectionTitle badge="Blog" title={<>Son Yazılarımızı Okuyun</>} subtitle="Saha ekipleri, müşteri ilişkileri ve verimli ziyaret yönetimi üzerine pratik içerikler." />
        <div className="clone-container clone-blog-grid">{blogs.map(([category,title,image,author],i)=><article key={title} data-reveal="up" style={{"--reveal-delay":`${i * 90}ms`} as React.CSSProperties}><Image src={`${A}${image}`} alt="" width={500} height={340}/><span>{category}</span><h3>{title}</h3><div className="clone-author"><b>{author}</b><small>Medivisitco Ekibi</small><i>→</i></div></article>)}</div>
      </section>

      <section className="clone-section clone-cta" id="iletisim">
        <div className="clone-container clone-cta-card" data-reveal="scale"><Image className="left" src={`${A}076-67380291685377b8db6feb32_Vertical-container-p-500.avif`} alt="" width={420} height={600}/><div><h2>Daha Güçlü Müşteri<br/>İlişkileri Burada Başlar</h2><p>Ekibinizin saha operasyonunu bugün tek akışta toplamaya başlayın.</p><Link className="clone-button" href="/register">Hemen Başla <span>→</span></Link></div><Image className="right" src={`${A}077-673802917ef0810b3f770985_Image.avif`} alt="" width={420} height={600}/></div>
      </section>

      <footer className="clone-footer">
        <div className="clone-container clone-footer-grid"><div><Link href="/" className="clone-logo"><span className="clone-logo-mark">M</span><strong>MediVisitco</strong></Link><p>Saha ekipleri için müşteri ve ziyaret yönetimini tek, güvenli ve kolay kullanımlı platformda buluşturur.</p><form onSubmit={(e)=>e.preventDefault()}><input type="email" placeholder="İş e-postanız" aria-label="İş e-postanız"/><button>Gönder</button></form></div><div><strong>Ürün</strong><a href="#ozellikler">Özellikler</a><a href="#kullanim">Kullanım Alanları</a><Link href="/app">CRM Paneli</Link></div><div><strong>Hesap</strong><Link href="/login">Giriş</Link><Link href="/register">Kayıt</Link><a href="#iletisim">İletişim</a></div><div><strong>Şirket</strong><a href="#hakkimizda">Hakkımızda</a><a href="#">Gizlilik</a><a href="#">Koşullar</a></div></div>
        <div className="clone-container clone-footer-bottom"><span>© 2026 Medivisitco</span><div><a href="#">LinkedIn</a><a href="#">X</a><a href="#">Instagram</a></div></div>
      </footer>
    </main>
  );
}

function SectionTitle({badge,title,subtitle}:{badge:string;title:React.ReactNode;subtitle?:string}) {
  return <div className="clone-container clone-section-title" data-reveal="up"><span className="clone-badge">{badge}</span><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>;
}
