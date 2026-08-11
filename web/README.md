# Medivisitco Web

Medivisitco'nun Next.js tabanlı web uygulamasıdır. Tanıtım sayfası, giriş/kayıt ekranları ve CRM panel başlangıcını içerir.

## Çalıştırma

```bash
cd /Users/bhdrozly/Documents/Codex/2026-08-07/medivisitco/web
npm install
npm run dev
```

Web uygulaması `http://localhost:3001` adresinde açılır. Backend API ayrı terminalde `http://localhost:3000` adresinde çalışmalıdır.

## Sayfalar

- `/` — ürün tanıtım sayfası
- `/login` — giriş ekranı
- `/register` — erken erişim/kayıt ekranı
- `/app` — CRM panel başlangıcı

Giriş ve kayıt şu an görsel akıştır; gerçek kimlik doğrulama ileride Firebase Auth adapter'ı bağlandığında etkinleştirilecektir.

## Kontroller

```bash
npm run lint
npm run build
```
