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
├── customers/    Customer CRUD
├── visits/       Visit CRUD ve durum aksiyonları
├── health/       liveness/readiness endpointi
└── me/           aktif CRM kullanıcısı
```

## Yerel çalıştırma

Gerekenler: Docker ve Docker Compose.

```bash
docker compose up --build
```

İlk açılışta migration ve seed otomatik çalışır. API `http://localhost:3000`, PostgreSQL `localhost:5432` adresindedir.

Docker kullanmadan API çalıştırmak için:

```bash
cp .env.example .env
npm install
npm run db:deploy
npm run db:seed
npm run start:dev
```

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
| `PATCH` | `/v1/customers/:id` | Müşteri güncelleme |
| `DELETE` | `/v1/customers/:id` | Soft delete |
| `GET` | `/v1/visits` | Cursor ile ziyaret listesi; tenant-aware filtreler |
| `POST` | `/v1/visits` | Ziyaret oluşturma |
| `GET` | `/v1/visits/:id` | Ziyaret detayı |
| `PATCH` | `/v1/visits/:id` | Ziyaret bilgilerini güncelleme |
| `DELETE` | `/v1/visits/:id` | Soft delete |
| `POST` | `/v1/visits/:id/start` | `PLANNED → IN_PROGRESS` |
| `POST` | `/v1/visits/:id/complete` | `IN_PROGRESS → COMPLETED` |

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

## Bilinçli sınırlar

- Microservice, Kubernetes, event bus ve ayrı cache servisi yoktur.
- Placeholder header auth yalnızca yerel geliştirme içindir; public ortama açılmamalıdır.
- Admin UI ve Organization/User/Role yönetim endpointleri henüz yoktur; veri modeli ve modül sınırı hazırdır.
- Idempotency kaydıyla business mutation aynı transaction içinde değildir. Bu yapı tekrar eden normal ve eşzamanlı istekleri engeller; ödeme benzeri daha katı exactly-once akışlar eklenirse domain transaction/outbox tasarımı ayrıca yapılmalıdır.
