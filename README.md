# Ziyaret Takip CRM API

Ziyaret Takip CRM için sade, production'a evrilebilir bir **modular monolith** başlangıç projesidir. NestJS REST API ve PostgreSQL kullanır. Ana CRM verisinin tek doğruluk kaynağı PostgreSQL'dir; Firestore kullanılmaz.

## Mimari kararlar

- **NestJS + TypeScript:** Domainler modül sınırlarıyla ayrılır, tek uygulama olarak deploy edilir.
- **PostgreSQL + Prisma:** Şema, tip güvenli sorgular ve sürümlü migration'lar tek yerde tutulur.
- **Multi-tenant:** Customer, Visit, User, Role ve ilişki tabloları `organization_id` taşır. Servis sorguları tenant filtresi uygular; kritik ilişkilerde composite foreign key farklı tenant kayıtlarının bağlanmasını veritabanı seviyesinde de engeller.
- **Authorization PostgreSQL'de:** Rol ve izinler CRM verisidir. Dış kimlik sağlayıcısı yalnızca kimliği doğrular.
- **Değiştirilebilir authentication provider:** Şimdilik geliştirme header'larını okuyan placeholder adapter vardır. Firebase Auth daha sonra aynı interface'in yeni implementasyonu olarak eklenebilir.
- **UUID:** Kimliği tahmin etmeyi zorlaştıran UUID v4 uyumlu ID'ler PostgreSQL tarafından üretilir.
- **Audit ve soft delete:** Domain kayıtlarında `created_at`, `updated_at`, `deleted_at`, `created_by` ve `updated_by` alanları bulunur.
- **Cursor pagination:** Liste endpointleri offset yerine indeks dostu cursor kullanır.
- **Idempotency:** Oluşturma ve visit action endpointleri isteğe bağlı `Idempotency-Key` header'ını destekler. Eşzamanlı tekrarlar rezervasyon kaydıyla engellenir; başarılı yanıt 24 saat saklanır.

## Modüller

```text
src/
├── common/       auth, database, idempotency, pagination, config
├── identity/     Organization, User, Role ve Permission sınırı
├── customers/    Customer CRUD, iletişim kişileri, notlar ve dosya metadata yönetimi
├── visits/       Visit CRUD ve durum aksiyonları
├── signup-requests/ public firma başvuruları
├── platform/      platform sahibine özel onay ve firma yönetimi
├── dashboard/     tenant zaman dilimine göre canlı özet
├── reports/       ziyaret ve ekip performans raporları
├── settings/      firma ayarları ve tenant denetim geçmişi
├── tasks/         müşteri takip görevleri ve hatırlatmalar
├── notifications/ kullanıcıya özel uygulama içi bildirimler
├── health/       liveness/readiness endpointi
└── me/           aktif CRM kullanıcısı
```

## Yerel çalıştırma

Şimdilik Docker zorunlu değildir. PostgreSQL'i Homebrew ile çalıştırıp API ve web uygulamasını iki ayrı terminalde açabilirsiniz.

### 1. PostgreSQL

```bash
brew services start postgresql@17
```

### 2. Backend API

```bash
cd /Users/bhdrozly/Documents/Codex/2026-08-07/medivisitco
cp .env.example .env
npm install
npm run db:deploy
npm run db:seed
npm run start:dev
```

API `http://localhost:3000` adresinde çalışır.

### 3. Web uygulaması

Yeni bir Terminal penceresinde:

```bash
cd /Users/bhdrozly/Documents/Codex/2026-08-07/medivisitco/web
npm install
npm run dev
```

Web uygulaması `http://localhost:3001` adresinde açılır. Tanıtım sayfası `/`, giriş `/login`, firma başvurusu `/register`, CRM panel başlangıcı `/app`, müşteri yönetimi `/app/customers`, müşteri profili `/app/customers/:id`, ziyaret yönetimi `/app/visits`, ziyaret sonucu ve takip görevleri `/app/visits/:id`, merkezi görev yönetimi `/app/tasks`, uygulama içi bildirim merkezi `/app/notifications`, aylık saha takvimi `/app/calendar`, performans raporları `/app/reports`, firma ekibi/roller `/app/users` ve firma ayarları/denetim geçmişi `/app/settings` yolundadır.

Firebase Auth bağlanana kadar CRM web proxy'si yalnızca yerel geliştirmede seed kullanıcısının `CRM_DEV_ORGANIZATION_ID` ve `CRM_DEV_USER_ID` değerlerini backend'e iletir. Production ortamında bu varsayılanlar kapalıdır; gerçek authentication tamamlanmadan CRM paneli production'a açılmamalıdır.

Platform yönetim paneli `http://localhost:3001/platform-admin` adresindedir. Yerel yönetici anahtarı backend `.env` dosyasındaki `PLATFORM_ADMIN_KEY` ve isteğe bağlı `web/.env.local` dosyasındaki `PLATFORM_ADMIN_API_KEY` ile belirlenebilir. İki uygulamanın değeri aynı olmalıdır. Geliştirme varsayılanı:

```text
medivisitco-local-admin-2026
```

Production ortamında bu değeri uzun, rastgele ve gizli bir anahtarla değiştirin. Web uygulaması anahtarı tarayıcıya göndermez; başarılı girişten sonra sekiz saatlik `HttpOnly` yönetici oturumu kullanır.

Docker dosyaları gelecekte ekip veya otomatik deployment ihtiyacı için repoda tutulur; günlük yerel geliştirmede kullanmanız gerekmez.

Müşteri dosyaları yerel geliştirmede varsayılan olarak proje içindeki `uploads/` dizinine yazılır ve Git'e eklenmez. Konum `CUSTOMER_FILE_STORAGE_PATH` ile değiştirilebilir. Dosya metadata'sı, tenant ilişkisi ve audit kayıtları PostgreSQL'de kalır; dosyanın kendisi storage adapter'ında tutulur. Cloud Run'a geçerken kalıcı olmayan yerel disk yerine aynı interface'in Google Cloud Storage adapter'ı kullanılmalıdır.

Seed işlemi aşağıdaki geliştirme kimliğini oluşturur:

```text
x-organization-id: 11111111-1111-4111-8111-111111111111
x-user-id:         22222222-2222-4222-8222-222222222222
```

Bu kullanıcı Customer ve Visit okuma/yazma izinlerine sahip `Admin` rolündedir.

## API

| Method | Path | Açıklama |
|---|---|---|
| `GET` | `/health` | PostgreSQL bağlantısı dahil sağlık kontrolü; auth istemez |
| `GET` | `/v1/me` | Aktif kullanıcı, roller ve izinler |
| `GET` | `/v1/customers` | Cursor ile müşteri listesi; `cursor`, `limit`, `q` |
| `POST` | `/v1/customers` | Müşteri oluşturma |
| `GET` | `/v1/customers/:id` | Müşteri detayı |
| `GET` | `/v1/customers/:id/profile` | Müşteri, iletişim kişileri, ziyaretler, görevler, ekip ve profil istatistikleri |
| `GET/POST` | `/v1/customers/:id/contacts` | Cursor sayfalı yetkili/iletişim kişileri ve yeni kişi oluşturma |
| `PATCH/DELETE` | `/v1/customers/:id/contacts/:contactId` | İletişim kişisini güncelleme veya soft delete; birincil kişi otomatik korunur |
| `GET/POST` | `/v1/customers/:id/notes` | Cursor sayfalı müşteri notları ve yeni not oluşturma |
| `PATCH/DELETE` | `/v1/customers/:id/notes/:noteId` | Müşteri notunu güncelleme veya soft delete |
| `GET/POST` | `/v1/customers/:id/attachments` | Dosya metadata listesi ve en fazla 10 MB multipart dosya yükleme |
| `GET` | `/v1/customers/:id/attachments/:attachmentId/content` | Yetki ve tenant kontrolünden sonra dosya içeriğini indirme/görüntüleme |
| `DELETE` | `/v1/customers/:id/attachments/:attachmentId` | Dosya metadata'sını soft delete ve storage içeriğini kaldırma |
| `PATCH` | `/v1/customers/:id` | Müşteri güncelleme |
| `DELETE` | `/v1/customers/:id` | Soft delete |
| `GET` | `/v1/visits` | Cursor ile ziyaret listesi; tenant-aware filtreler |
| `POST` | `/v1/visits` | Ziyaret oluşturma |
| `GET` | `/v1/visits/:id` | Müşteri, sorumlu, sonuç ve bağlı görevlerle ziyaret detayı |
| `PATCH` | `/v1/visits/:id` | Ziyaret bilgilerini güncelleme |
| `DELETE` | `/v1/visits/:id` | Soft delete |
| `POST` | `/v1/visits/:id/start` | `PLANNED → IN_PROGRESS` |
| `POST` | `/v1/visits/:id/complete` | Sonuç alanları ve isteğe bağlı takip göreviyle `IN_PROGRESS → COMPLETED` |
| `PATCH` | `/v1/visits/:id/result` | Tamamlanan ziyaretin sonucu, aksiyonu ve takip tarihini güncelleme |
| `GET/POST` | `/v1/tasks` | Cursor ile görev listeleme ve müşteriye takip görevi oluşturma |
| `GET/PATCH/DELETE` | `/v1/tasks/:id` | Tenant'a bağlı görev detayı, güncelleme ve soft delete |
| `POST` | `/v1/tasks/:id/complete` | Açık görevi tamamlandı olarak işaretleme |
| `POST` | `/v1/tasks/:id/reopen` | Tamamlanmış görevi yeniden açma |
| `GET` | `/v1/notifications` | Kullanıcıya özel, cursor sayfalı bildirim listesi |
| `GET` | `/v1/notifications/unread-count` | Okunmamış bildirim sayısı |
| `POST` | `/v1/notifications/:id/read` | Bildirimi okundu olarak işaretleme |
| `POST` | `/v1/notifications/read-all` | Kullanıcının tüm bildirimlerini okundu olarak işaretleme |
| `GET` | `/v1/dashboard/overview` | Tenant müşterileri ve ziyaretlerinden canlı dashboard özeti |
| `GET/POST` | `/v1/users` | Tenant kullanıcılarını listeleme ve oluşturma |
| `PATCH/DELETE` | `/v1/users/:id` | Kullanıcı, erişim ve rol atamalarını yönetme |
| `GET/POST` | `/v1/roles` | Firma rolleri ve izin kataloğunu yönetme |
| `PATCH` | `/v1/roles/:id` | Rol adı, açıklaması ve CRM yetkilerini güncelleme |
| `GET` | `/v1/reports/overview` | En fazla 366 günlük ziyaret, müşteri ve ekip performans raporu |
| `GET/PATCH` | `/v1/settings/organization` | Firma bilgileri ve raporlarda kullanılan IANA zaman dilimi |
| `GET` | `/v1/audit-logs` | Tenant'a özel cursor sayfalı kullanıcı, rol ve ayar denetim geçmişi |
| `POST` | `/v1/signup-requests` | Public firma başvurusu oluşturma |
| `GET` | `/v1/platform/signup-requests` | Platform yöneticisi başvuru listesi |
| `POST` | `/v1/platform/signup-requests/:id/approve` | Firma, ilk yönetici, Admin rolü ve izinleri oluşturma |
| `POST` | `/v1/platform/signup-requests/:id/reject` | Başvuruyu yönetici notuyla reddetme |
| `GET` | `/v1/platform/organizations` | Kayıtlı firmaları listeleme |
| `POST` | `/v1/platform/organizations/:id/suspend` | Firma erişimini askıya alma |
| `POST` | `/v1/platform/organizations/:id/activate` | Firma erişimini yeniden etkinleştirme |

### Örnek istekler

```bash
curl http://localhost:3000/health

curl http://localhost:3000/v1/me \
  -H 'x-organization-id: 11111111-1111-4111-8111-111111111111' \
  -H 'x-user-id: 22222222-2222-4222-8222-222222222222'

curl -X POST http://localhost:3000/v1/customers \
  -H 'content-type: application/json' \
  -H 'idempotency-key: customer-demo-001' \
  -H 'x-organization-id: 11111111-1111-4111-8111-111111111111' \
  -H 'x-user-id: 22222222-2222-4222-8222-222222222222' \
  -d '{"name":"Acme A.Ş.","email":"info@acme.example"}'
```

Liste yanıtı şu formdadır:

```json
{
  "data": [],
  "page": {
    "hasMore": false,
    "nextCursor": null
  }
}
```

Sonraki sayfa için dönen `nextCursor` değeri aynen `?cursor=...` olarak gönderilir. `limit` varsayılan 25, en fazla 100'dür.

## Geliştirme komutları

```bash
npm run lint
npm test
npm run build
npm run db:migrate -- --name migration_name
npm run db:deploy
```

Şema değişikliklerinde geliştirme ortamında `db:migrate`, CI/CD veya production release adımında `db:deploy` kullanılır.

## Cloud Run / Cloud SQL'e geçiş

`Dockerfile` production image üretir ve uygulama Cloud Run'ın verdiği `PORT` değerini dinler. Cloud SQL bağlantısı `DATABASE_URL` üzerinden verilir. Production migration uygulama başlangıcında çalıştırılmaz; release pipeline veya tek seferlik Cloud Run Job içinde `npm run db:deploy` çalıştırılmalıdır.

Firebase Auth entegrasyonunda yapılacak temel değişiklik `AuthenticationProvider` interface'i için Firebase token doğrulayan bir adapter eklemek ve `AUTHENTICATION_PROVIDER` binding'ini değiştirmektir. User, Role ve Permission sorguları PostgreSQL'de kalır. FCM, Crashlytics ve Analytics bu backend başlangıcının kapsamına bilerek alınmamıştır.

Bildirim merkezi şu aşamada uygulama içidir. Kullanıcı bildirim listesini veya okunmamış sayısını istediğinde sistem; gecikmiş/yaklaşan açık görevleri ve önümüzdeki 24 saat içindeki planlı ziyaretleri tenant ve kullanıcı sınırları içinde üretir. Aynı hatırlatma tekrar oluşturulmaz; artık geçerli olmayan okunmamış hatırlatmalar otomatik kapatılır. E-posta veya FCM teslimatı ileride ayrı bir provider olarak eklenebilir.

## Bilinçli sınırlar

- Microservice, Kubernetes, event bus ve ayrı cache servisi yoktur.
- Placeholder header auth yalnızca yerel geliştirme içindir; public ortama açılmamalıdır.
- Platform yönetim paneli firma başvurusu onaylama/reddetme ve firma askıya alma işlemlerini kapsar. Firma yöneticisi kullanıcı, rol, yetki ve firma ayarlarını yönetebilir; e-posta davetinin gerçek kullanıcı hesabına bağlanması Firebase Auth entegrasyonuyla tamamlanacaktır.
- Idempotency kaydıyla business mutation aynı transaction içinde değildir. Bu yapı tekrar eden normal ve eşzamanlı istekleri engeller; ödeme benzeri daha katı exactly-once akışlar eklenirse domain transaction/outbox tasarımı ayrıca yapılmalıdır.
