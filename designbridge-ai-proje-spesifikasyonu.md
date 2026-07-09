# DesignBridge AI — Tam Kapsamlı Proje Spesifikasyonu ve Geliştirme Promptu

**Doküman Amacı:** Bu doküman, "DesignBridge AI" adlı ürünü sıfırdan üretim seviyesinde inşa etmek için bir AI kodlama ajanına (Claude Code, Cursor, Windsurf vb.) veya bir insan geliştirme ekibine verilecek eksiksiz teknik ve ürünsel spesifikasyondur. Doküman; vizyon, mimari, veri modelleri, API sözleşmeleri, CLI komutları, güvenlik, fiyatlandırma, yol haritası ve operasyonel detayları içerir. Bu dokümanı okuyan bir geliştirici veya AI ajan, hiçbir ek soruya ihtiyaç duymadan projeyi baştan sona kodlayabilmelidir.

**Versiyon:** 1.0
**Tarih:** 2026-07-08
**Hedef Ortam:** Web (SaaS Dashboard) + CLI (Node.js/Go tabanlı binary) + REST/GraphQL API + Figma Entegrasyonu

---

## İçindekiler

1. Proje Vizyonu ve Misyon
2. Problem Tanımı ve Pazar Analizi
3. Hedef Kitle ve Kullanıcı Personaları
4. Ürün Kapsamı (MVP / Faz 2 / Faz 3)
5. Detaylı Özellik Listesi
6. Sistem Mimarisi
7. Teknoloji Yığını (Tech Stack)
8. Veritabanı Şeması
9. REST API Spesifikasyonu
10. CLI Komut Spesifikasyonu
11. Figma Entegrasyon Detayları
12. Agent-Readable Format Standardı (DESIGN.md / design.json)
13. Kimlik Doğrulama ve Güvenlik
14. Fiyatlandırma ve Monetizasyon Modeli
15. Monorepo Klasör Yapısı
16. DevOps, CI/CD ve Deployment
17. Test Stratejisi
18. UI/UX Tasarım Rehberi (Dashboard)
19. Geliştirme Yol Haritası (Sprint Planı)
20. Başarı Metrikleri (KPI'lar)
21. Risk Analizi
22. Yasal ve Uyumluluk Notları
23. Sonuç ve İlk Adımlar

---

## 1. Proje Vizyonu ve Misyon

### 1.1 Tek Cümlelik Vizyon

DesignBridge AI, AI kodlama ajanlarının insan aracılığı olmadan tasarım dosyalarını (öncelikle Figma) okuyabilmesini, anlayabilmesini, sorgulayabilmesini ve tutarlı, üretime hazır koda dönüştürebilmesini sağlayan agent-native bir altyapı katmanıdır.

### 1.2 Neden Bu Proje?

AI kodlama ajanları (Claude Code, Cursor, GitHub Copilot Workspace, Windsurf vb.) son iki yılda muazzam bir hızla geliştirici iş akışına entegre oldu. Ancak bu ajanların en zayıf olduğu alanlardan biri **tasarım tutarlılığı**dır:

- Bir ajan bir bileşen ürettiğinde, şirketin marka renklerini, spacing sistemini, tipografi ölçeğini bilmez.
- Figma dosyaları insan gözü için tasarlanmıştır; JSON/REST API çıktısı ham, aşırı gürültülü ve token израф edicidir (bir orta ölçekli Figma dosyasının API çıktısı yüz binlerce token tutabilir).
- Tasarımcı bir değişiklik yaptığında, bu değişikliğin koda yansıması hâlâ manuel, yavaş ve hataya açık bir süreçtir ("tasarımcı Slack'te ekran görüntüsü atar, geliştirici gözle kodlar").
- Şu anda pazarda AI ajanlarının **tüketebileceği** formatta (küçük, yapılandırılmış, token-verimli, anlamsal olarak zengin) tasarım verisi üreten hazır bir araç yok.

### 1.3 Misyon

Tasarım ile kod arasındaki, insan gözüyle kapatılan boşluğu, AI ajanlarının makine hızıyla kapatabileceği bir protokole dönüştürmek. "DESIGN.md" tarzı insan-okunur + ajan-okunur hibrit dosya standardını endüstri standardı hâline getirmek.

### 1.4 Ürünün Bir Cümlelik Tanıtımı (Pitch)

"DesignBridge AI, Figma dosyanızı AI kodlama ajanınızın anlayacağı, token-verimli, her zaman güncel bir tasarım sistemi diline çevirir — böylece ajanınız her bileşeni sıfırdan tahmin etmek yerine markanıza uygun kodu ilk seferde doğru yazar."

### 1.5 Uzun Vadeli Vizyon (3-5 Yıl)

- Figma'nın ötesine geçip Sketch, Adobe XD, Penpot gibi diğer tasarım araçlarını da desteklemek.
- Sadece "okuma" değil, ajanların Figma dosyasına **geri yazma** (component güncelleme, otomatik varyant üretme) yapabilmesini sağlamak.
- Kendi editör-ajanı arası protokolünü (DesignBridge Protocol - DBP) açık kaynak bir standart hâline getirmek; MCP (Model Context Protocol) uyumlu resmi bir sunucu olarak konumlanmak.
- Kurumsal müşteriler için "Design System Governance" katmanı: tasarım sistemi ihlallerini otomatik tespit eden CI/CD entegrasyonu sunmak.

---

## 2. Problem Tanımı ve Pazar Analizi

### 2.1 Somut Problem Senaryoları

**Senaryo A:** Bir geliştirici Claude Code'a "Bana ayarlar sayfası için bir toggle switch komponenti yaz" der. Ajan, projenin tasarım sistemini bilmediği için generic bir toggle üretir. Renkler, border-radius, animasyon eğrisi (easing) şirketin diğer bileşenleriyle uyuşmaz. Tasarımcı bunu fark eder, PR'ı reddeder, geliştirici tekrar tekrar prompt yazar.

**Senaryo B:** Bir şirket, tasarım sistemini Figma'da günceller (örneğin brand rengini #4F46E5'ten #6366F1'e değiştirir). Bu değişikliğin koda yansıması için ya bir geliştirici manuel olarak tüm dosyaları tarar ya da hiç yansımaz ve tasarım-kod arasında sürüklenme (drift) oluşur.

**Senaryo C:** Bir freelance geliştirici bir müşterinin Figma dosyasını alır. Dosya 200+ frame, 50+ component içerir. Ajanına "bu tasarımı koda çevir" dediğinde, ham Figma API çıktısı bağlam penceresini (context window) doldurur, ajan yarım yamalak bir yorum yapar.

### 2.2 Pazar Büyüklüğü ve Trend Sinyalleri

- Figma'nın 2025 sonu itibarıyla 4 milyonun üzerinde aktif takım kullanıcısı olduğu kamuya açık verilerde belirtilmektedir (bu rakamı canlı doğrulamak gerekir, spesifik ve güncel resmi rakam için Figma'nın yatırımcı raporlarına bakılmalı).
- AI kodlama ajanı pazarı (Cursor, Claude Code, Windsurf, GitHub Copilot) 2025-2026 arasında patlama yaşadı; "agent skill" ve "MCP server" ekosistemi GitHub'da en hızlı büyüyen kategorilerden biri hâline geldi.
- GitHub trend analizimizde gördüğümüz "DESIGN.md dosyaları" ve "tasarım sistemini agent-okur hâle getirme" repoları, bu ihtiyacın organik olarak zaten ortaya çıktığının kanıtı; ancak bunlar dağınık, standartsız, tek seferlik scriptler seviyesinde kalıyor.
- Rakip/benzer alan: `figma-to-code` araçları (örn. Anima, Builder.io Visual Copilot, Locofy) var ama bunların hedefi **insan geliştiriciye tam kod üretmek**, DesignBridge AI'ın hedefi ise **AI ajanına verimli bağlam sağlamak**. Bu önemli bir konumlandırma farkıdır — rakip değil, tamamlayıcı bir katmandır.

### 2.3 Rekabet Farklılaştırması

| Boyut | Mevcut figma-to-code araçları | DesignBridge AI |
|---|---|---|
| Hedef kullanıcı | İnsan geliştirici | AI kodlama ajanı |
| Çıktı | Tam, hazır component kodu | Token-verimli, yapılandırılmış bağlam (JSON/MD) |
| Güncellik | Manuel export | Webhook ile otomatik senkron |
| Entegrasyon | IDE eklentisi | MCP sunucu + CLI + API |
| Governance | Yok | Tasarım sistemi ihlali tespiti (CI/CD) |

### 2.4 İş Modeli Uygunluğu

B2B SaaS + Developer Tool hibriti. Freemium CLI (bireysel geliştiriciler ücretsiz), takım/kurumsal katmanlarda API kullanım bazlı ve koltuk (seat) bazlı fiyatlandırma. Bu, sürdürülebilir gelir modeli için ideal bir yapıdır (bkz. Bölüm 14).

---

## 3. Hedef Kitle ve Kullanıcı Personaları

### 3.1 Persona 1: "Bağımsız Full-Stack Geliştirici — Mert, 28"

- Küçük bir SaaS ürünü üzerinde tek başına çalışıyor.
- Claude Code veya Cursor kullanıyor, günün büyük kısmını ajanla birlikte kod yazarak geçiriyor.
- Tasarımcı değil, kendi tasarım kararlarını Figma community dosyalarından veya basit bir Figma dosyasından alıyor.
- İhtiyacı: Ajanının "tahmin etmek" yerine gerçek tasarım tokenlarını kullanmasını istiyor.
- Ödeme isteği: Düşük, ücretsiz katmanla başlar, değer görürse aylık 10-20$ öder.

### 3.2 Persona 2: "Orta Ölçekli Ürün Takımı — Startup CTO'su Ayşe, 34"

- 8 kişilik mühendislik ekibi, 2 tasarımcı.
- Tasarım sistemi Figma'da yaşıyor, kod tarafında React + Tailwind kullanılıyor.
- Tasarım-kod senkronizasyon sorunu ciddi bir sürtünme kaynağı.
- İhtiyacı: Ekip genelinde tutarlı bir "tek doğruluk kaynağı" (single source of truth) ve CI/CD'de tasarım ihlallerini yakalayan bir kontrol mekanizması.
- Ödeme isteği: Takım planı, koltuk başına 15-30$/ay.

### 3.3 Persona 3: "Ürün Ajansı / Freelance Stüdyo — Deniz, 30"

- Birden fazla müşteri projesi yürütüyor, her müşterinin kendi Figma dosyası var.
- Hızlı teslimat baskısı altında, AI ajanlarını yoğun kullanıyor.
- İhtiyacı: Proje bazlı hızlı context switching, her müşteri için ayrı workspace.
- Ödeme isteği: Proje/workspace bazlı fiyatlandırma, orta-yüksek bütçe.

### 3.4 Persona 4: "Kurumsal Design System Ekibi — Büyük Şirket, Tasarım Sistemi Lideri Can, 39"

- 50+ geliştiricinin kullandığı merkezi bir tasarım sistemi yönetiyor.
- İhtiyacı: Governance, denetim (audit) logları, SSO, on-premise/self-hosted seçenek.
- Ödeme isteği: Enterprise plan, yıllık sözleşme, 10.000$+ /yıl.

---

## 4. Ürün Kapsamı (MVP / Faz 2 / Faz 3)

### 4.1 MVP Kapsamı (İlk 8-10 Hafta)

MVP'nin tek ve net hedefi: **Bir geliştiricinin Figma dosyasını bağlayıp, CLI ile tek komutta agent-okur bir `design.json` + `DESIGN.md` çifti üretebilmesi.**

Dahil olanlar:
- Figma OAuth ile hesap bağlama
- Tek bir Figma dosyasından: renk paleti, tipografi ölçeği, spacing sistemi, component listesi ve temel property'lerini çıkarma
- CLI aracı: `designbridge init`, `designbridge sync`, `designbridge query`
- Web dashboard: Basit — bağlı dosyaları listeleme, senkron durumu, API key yönetimi
- Ücretsiz katman: Ayda 1 proje, 100 sync işlemi

Dahil OLMAYANLAR (MVP dışı, bilinçli olarak ertelenen):
- Figma'ya geri yazma
- MCP sunucu resmi entegrasyonu (Faz 2'de)
- Sketch/Adobe XD desteği
- Governance/CI-CD kontrolleri
- Takım/koltuk yönetimi (MVP tek kullanıcı odaklı)

### 4.2 Faz 2 Kapsamı (Hafta 11-20)

- Resmi MCP (Model Context Protocol) sunucusu: Claude Code, Cursor gibi araçların doğrudan bağlanabilmesi
- Webhook tabanlı otomatik senkronizasyon (Figma dosyası değiştiğinde otomatik güncelleme)
- Takım/workspace yönetimi, çoklu üye, rol bazlı erişim (RBAC)
- GitHub Action / CI entegrasyonu: PR'larda tasarım sapması (drift) uyarısı
- Component varyant ve auto-layout mantığının derinlemesine çıkarımı
- Değişiklik geçmişi (versioning) ve diff görüntüleme

### 4.3 Faz 3 Kapsamı (Hafta 21+)

- Figma'ya sınırlı geri yazma (agent'ın önerdiği yeni bir varyantı Figma'da taslak olarak oluşturma)
- Sketch, Adobe XD, Penpot desteği
- Enterprise: SSO (SAML/OIDC), audit log, on-premise deployment seçeneği
- Design System Governance Dashboard: ihlal analitikleri, trend grafikleri
- Genel API pazarı: üçüncü parti geliştiricilerin kendi entegrasyonlarını (Framer, Webflow vb.) ekleyebilmesi

---

## 5. Detaylı Özellik Listesi

### 5.1 Kimlik Doğrulama ve Hesap Yönetimi
- E-posta/şifre ile kayıt, e-posta doğrulama
- GitHub OAuth ile giriş (geliştirici kitlesi için doğal tercih)
- Figma OAuth 2.0 ile hesap bağlama (ayrı, ikinci bir OAuth akışı)
- Çoklu workspace desteği (Faz 2)
- API key üretimi, rotasyonu, kapsam (scope) bazlı izinler

### 5.2 Figma Dosya Bağlama ve Ayrıştırma (Parsing)
- Figma dosya URL'si veya dosya key'i ile bağlama
- Figma REST API üzerinden dosya ağacının çekilmesi
- Renk stillerinin (fills, strokes) çıkarımı ve isimlendirme normalizasyonu
- Tipografi stillerinin (font family, size, weight, line-height, letter-spacing) çıkarımı
- Spacing/grid sisteminin auto-layout verilerinden çıkarımı (padding, gap değerleri kümelenerek bir "spacing scale" önerisi üretilir — örn. 4, 8, 12, 16, 24, 32, 48, 64)
- Component ve component set'lerinin (varyantlarıyla birlikte) çıkarımı
- Border-radius, shadow (effect) stillerinin çıkarımı
- İkon/asset envanterinin çıkarımı (SVG export linkleriyle)

### 5.3 Token-Verimli Çıktı Üretimi
- Ham Figma JSON'unun (genelde yüzbinlerce token) %90+ oranında küçültülerek anlamsal öze indirgenmesi
- İki çıktı formatı üretimi:
  - `design.json`: Makine-öncelikli, şema doğrulanabilir (JSON Schema ile), programatik tüketim için
  - `DESIGN.md`: İnsan-öncelikli ama agent-dostu, markdown tablolar ve kod blokları ile
- Çıktı boyutu hedefı: Ortalama bir tasarım sistemi için 3.000-8.000 token aralığında (ham API çıktısının çoğu zaman %95'inden fazla küçültülmüş)

### 5.4 Sorgulama (Query) Katmanı
- CLI üzerinden doğal dilde sorgu: `designbridge query "buton bileşeninin hover rengi nedir?"`
- Yapılandırılmış sorgu: `designbridge get colors --category=primary`
- Bileşen arama: isim, kategori, kullanım sıklığına göre filtreleme

### 5.5 Senkronizasyon ve Güncellik
- Manuel senkron: `designbridge sync`
- Webhook tabanlı otomatik senkron (Figma "file update" webhook event'i dinlenir)
- Değişiklik özetleme: Son senkrondan bu yana neyin değiştiğinin insan-okunur özeti
- Sürüm geçmişi: Her senkron bir snapshot olarak saklanır, geriye dönük karşılaştırma yapılabilir

### 5.6 MCP Sunucu Entegrasyonu (Faz 2)
- Claude Code, Cursor gibi MCP-uyumlu ajanların doğrudan bağlanabileceği resmi bir MCP sunucusu
- MCP tool'ları: `get_design_tokens`, `get_component_spec`, `search_components`, `check_design_compliance`

### 5.7 Governance ve CI/CD Entegrasyonu (Faz 2-3)
- GitHub Action: PR'larda kullanılan renk/spacing değerlerinin tasarım sistemine uygunluğunu kontrol eden bot
- Slack/Discord bildirimleri: Tasarım dosyası değiştiğinde ilgili kanala otomatik özet mesajı
- Uyumluluk skoru (compliance score) dashboard'da gösterimi

### 5.8 Takım ve İzin Yönetimi (Faz 2)
- Workspace içinde üye davet etme
- Roller: Owner, Admin, Developer, Viewer
- Proje bazlı erişim kısıtlama

### 5.9 Faturalandırma ve Kullanım Takibi
- Stripe entegrasyonu ile abonelik yönetimi
- Kullanım bazlı sayaçlar: sync sayısı, API çağrı sayısı, saklanan proje sayısı
- Kullanım limitine yaklaşıldığında e-posta uyarısı

---

## 6. Sistem Mimarisi

### 6.1 Yüksek Seviye Mimari Bileşenler

```
┌─────────────────────────────────────────────────────────────────┐
│                         İSTEMCİ KATMANI                          │
│  ┌──────────────┐   ┌──────────────┐   ┌────────────────────┐   │
│  │  Web Dashboard│   │  CLI (npm/Go) │   │  AI Ajan (MCP İstemcisi)│
│  │  (Next.js)    │   │  binary       │   │  Claude Code / Cursor│  │
│  └──────┬───────┘   └──────┬───────┘   └──────────┬─────────┘   │
└─────────┼───────────────────┼──────────────────────┼─────────────┘
          │  HTTPS/REST        │  HTTPS/REST           │  MCP (stdio/SSE)
          ▼                    ▼                        ▼
┌─────────────────────────────────────────────────────────────────┐
│                        API GATEWAY KATMANI                       │
│         (Kimlik doğrulama, rate limiting, request routing)       │
└───────────────────────────┬───────────────────────────────────────┘
                             │
        ┌────────────────────┼────────────────────────┐
        ▼                    ▼                          ▼
┌───────────────┐   ┌─────────────────┐      ┌─────────────────────┐
│  Auth Service   │   │  Core API        │      │  MCP Server          │
│  (JWT, OAuth)   │   │  Service         │      │  Service              │
│                 │   │  (Express/Fastify)│     │  (MCP SDK)            │
└───────┬─────────┘   └────────┬─────────┘      └──────────┬───────────┘
        │                      │                             │
        └──────────┬───────────┴──────────────┬──────────────┘
                    ▼                          ▼
        ┌───────────────────────┐   ┌──────────────────────────┐
        │   PostgreSQL (Ana DB)  │   │  Redis (Cache + Queue)    │
        └───────────────────────┘   └──────────────────────────┘
                    │
                    ▼
        ┌───────────────────────────────────────────┐
        │        Arka Plan İş Kuyruğu (BullMQ)        │
        │  - Figma senkron işleri                      │
        │  - Webhook işleme                             │
        │  - Ağır ayrıştırma (parsing) işleri           │
        └───────────────────┬───────────────────────┘
                             ▼
              ┌───────────────────────────┐
              │   Figma REST API (Dış Servis) │
              │   + Figma Webhooks             │
              └───────────────────────────┘
                             │
                             ▼
              ┌───────────────────────────┐
              │   Nesne Depolama (S3/R2)      │
              │   - design.json snapshot'ları  │
              │   - DESIGN.md dosyaları        │
              │   - Asset/SVG exportları       │
              └───────────────────────────┘
```

### 6.2 Bileşen Sorumlulukları

**Web Dashboard (Next.js):** Kullanıcı arayüzü — proje yönetimi, senkron geçmişi, faturalandırma, takım yönetimi, API key yönetimi. Sunucu tarafı render (SSR) ile hızlı ilk yükleme.

**CLI Aracı:** Node.js tabanlı (npm ile dağıtılan) veya Go tabanlı (tek binary, bağımlılıksız) — geliştiricinin terminalinden `designbridge` komutlarını çalıştırır. Yerel bir config dosyası (`.designbridge/config.json`) ile hangi API key ve hangi proje ile çalışıldığını takip eder.

**MCP Server Service:** Model Context Protocol standardını implemente eden ayrı bir servis; AI ajanlarının doğrudan "tool call" yaparak tasarım verisine erişmesini sağlar. Hem stdio (yerel) hem SSE/HTTP (uzak) transport modlarını destekler.

**Core API Service:** İş mantığının merkezi; Figma API ile konuşur, ayrıştırma algoritmalarını çalıştırır, veritabanı ile etkileşir, kullanım sayaçlarını günceller.

**Auth Service:** JWT tabanlı oturum yönetimi, OAuth akışları (GitHub, Figma), API key doğrulama.

**Arka Plan İş Kuyruğu (BullMQ + Redis):** Figma API çağrıları ve büyük dosya ayrıştırma işlemleri senkron HTTP isteği içinde yapılmaz; kuyruğa atılır, işlenir, sonuç webhooks/polling ile istemciye bildirilir.

**PostgreSQL:** Ana ilişkisel veritabanı — kullanıcılar, projeler, senkron geçmişi, faturalandırma verileri.

**Redis:** Hem cache (sık sorgulanan design.json'lar için) hem de BullMQ kuyruk altyapısı için kullanılır.

**S3/Cloudflare R2:** Büyük ikili/JSON dosyaların (snapshot'lar, asset export'ları) saklanması; PostgreSQL'de sadece meta veri ve referans path tutulur.

### 6.3 Veri Akışı: "Kullanıcı Sync Başlattığında Ne Olur?"

1. Kullanıcı CLI'da `designbridge sync` çalıştırır veya dashboard'dan "Sync Now" butonuna basar.
2. İstek Core API'ye gider, API bir "sync job" kaydı oluşturur (status: `pending`) ve BullMQ kuyruğuna iş ekler, kullanıcıya `job_id` döner.
3. Worker süreç kuyruktan işi alır, Figma REST API'sinden dosya verisini çeker (`GET /v1/files/:key`).
4. Ayrıştırma motoru (parsing engine) ham JSON'u işler: renkleri, tipografiyi, spacing'i, componentleri çıkarır.
5. Çıkarılan veri normalize edilir (örn. tekrarlayan renkler birleştirilir, isimlendirme tutarlılığı sağlanır).
6. `design.json` ve `DESIGN.md` üretilir, S3/R2'ye yazılır, PostgreSQL'e meta veri (versiyon, boyut, path, checksum) kaydedilir.
7. Job status `completed` olarak güncellenir.
8. CLI polling ile veya webhook ile durumu kontrol eder, tamamlandığında dosyaları yerel `.designbridge/` klasörüne indirir.
9. Kullanıcının AI ajanı artık bu yerel dosyaları (veya MCP üzerinden canlı sorguyu) kullanarak kod üretebilir.

---

## 7. Teknoloji Yığını (Tech Stack)

### 7.1 Frontend (Web Dashboard)
- **Framework:** Next.js 15+ (App Router)
- **Dil:** TypeScript (strict mode)
- **Stil:** Tailwind CSS + shadcn/ui component kütüphanesi
- **State Yönetimi:** TanStack Query (server state) + Zustand (client state)
- **Form Yönetimi:** React Hook Form + Zod (şema doğrulama)
- **Grafik/Görselleştirme:** Recharts (kullanım grafikleri için)
- **Deployment:** Vercel (öneri) veya kendi altyapınızda Docker + Kubernetes

### 7.2 Backend (Core API + Auth + MCP Server)
- **Runtime:** Node.js 22 LTS
- **Framework:** Fastify (Express'e göre daha performanslı, şema tabanlı doğrulama yerleşik)
- **Dil:** TypeScript (strict mode)
- **ORM:** Prisma (PostgreSQL ile)
- **Kimlik Doğrulama:** JWT (access + refresh token modeli), OAuth için `arctic` veya benzeri kütüphane
- **İş Kuyruğu:** BullMQ (Redis tabanlı)
- **MCP SDK:** `@modelcontextprotocol/sdk` (resmi TypeScript SDK)
- **Şema Doğrulama:** Zod (hem API hem MCP tool input'ları için)

### 7.3 CLI Aracı
- **Seçenek A (MVP için önerilen):** Node.js + TypeScript, `commander` veya `oclif` framework'ü, npm üzerinden `npm install -g designbridge-cli` ile dağıtım. Hızlı geliştirme, geniş ekosistem.
- **Seçenek B (Faz 2/3, performans/dağıtım kolaylığı için):** Go dilinde yeniden yazım — tek binary, bağımlılıksız, `go install` veya doğrudan binary indirme ile kurulum. OfficeCLI ve benzeri "agent-native" araçların tercih ettiği model.
- MVP'de Seçenek A ile başlanması, hız ve iterasyon kolaylığı açısından önerilir; kullanıcı tabanı büyüdükçe Go'ya geçiş değerlendirilebilir.

### 7.4 Veritabanı ve Depolama
- **Ana Veritabanı:** PostgreSQL 16+ (Neon, Supabase veya kendi yönetilen instance'ı)
- **Cache/Kuyruk:** Redis 7+ (Upstash veya kendi yönetilen instance)
- **Nesne Depolama:** Cloudflare R2 (S3 uyumlu, egress ücretsiz — maliyet avantajı) veya AWS S3
- **Arama (Faz 2, component arama için):** PostgreSQL full-text search yeterli olabilir; ölçek büyürse Meilisearch değerlendirilebilir

### 7.5 Üçüncü Parti Entegrasyonlar
- **Figma REST API + Webhooks:** Ana veri kaynağı
- **Stripe:** Abonelik ve kullanım bazlı faturalandırma
- **Resend veya Postmark:** Transactional e-posta (doğrulama, faturalandırma bildirimleri)
- **PostHog:** Ürün analitiği (self-hosted seçeneği de olduğu için gizlilik dostu)
- **Sentry:** Hata izleme (frontend + backend)

### 7.6 DevOps ve Altyapı
- **Konteynerizasyon:** Docker (her servis için ayrı Dockerfile)
- **Orkestrasyon:** Başlangıçta Docker Compose (tek sunucu); ölçek büyüdükçe Kubernetes veya Railway/Render gibi PaaS
- **CI/CD:** GitHub Actions
- **IaC (Infrastructure as Code):** Terraform (Faz 2+, altyapı büyüdükçe)
- **Monitoring:** Grafana + Prometheus (self-hosted) veya Better Uptime (basit başlangıç)

### 7.7 Monorepo Aracı
- **Turborepo** — frontend, backend, CLI ve paylaşılan tip tanımlarını (`packages/shared-types`) tek repoda, verimli cache'leme ile yönetmek için.

---

## 8. Veritabanı Şeması

Aşağıdaki şema Prisma formatında verilmiştir; PostgreSQL üzerinde çalışacak şekilde tasarlanmıştır.

```prisma
// schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ==================== KULLANICI VE KİMLİK ====================

model User {
  id            String    @id @default(cuid())
  email         String    @unique
  passwordHash  String?   // OAuth ile giriş yapanlarda null olabilir
  fullName      String?
  avatarUrl     String?
  emailVerified Boolean   @default(false)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  githubId      String?   @unique
  githubAccessToken String? // şifrelenmiş saklanmalı

  workspaces    WorkspaceMember[]
  apiKeys       ApiKey[]
  figmaConnections FigmaConnection[]

  @@index([email])
}

// ==================== WORKSPACE / TAKIM ====================

model Workspace {
  id          String   @id @default(cuid())
  name        String
  slug        String   @unique
  plan        Plan     @default(FREE)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  members     WorkspaceMember[]
  projects    Project[]
  subscription Subscription?
  usageCounters UsageCounter[]

  @@index([slug])
}

enum Plan {
  FREE
  PRO
  TEAM
  ENTERPRISE
}

model WorkspaceMember {
  id          String   @id @default(cuid())
  workspaceId String
  userId      String
  role        MemberRole @default(DEVELOPER)
  invitedAt   DateTime @default(now())
  joinedAt    DateTime?

  workspace   Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([workspaceId, userId])
  @@index([userId])
}

enum MemberRole {
  OWNER
  ADMIN
  DEVELOPER
  VIEWER
}

// ==================== FIGMA BAĞLANTISI ====================

model FigmaConnection {
  id            String   @id @default(cuid())
  userId        String
  figmaUserId   String
  accessToken   String   // şifrelenmiş saklanmalı (AES-256)
  refreshToken  String   // şifrelenmiş saklanmalı
  tokenExpiresAt DateTime
  createdAt     DateTime @default(now())

  user          User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

// ==================== PROJE ====================

model Project {
  id            String   @id @default(cuid())
  workspaceId   String
  name          String
  figmaFileKey  String
  figmaFileName String?
  webhookId     String?  // Figma webhook ID, otomatik senkron için
  lastSyncedAt  DateTime?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  workspace     Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
  syncJobs      SyncJob[]
  designSnapshots DesignSnapshot[]

  @@unique([workspaceId, figmaFileKey])
  @@index([workspaceId])
}

// ==================== SENKRON İŞLERİ ====================

model SyncJob {
  id          String   @id @default(cuid())
  projectId   String
  status      JobStatus @default(PENDING)
  triggeredBy TriggerSource @default(MANUAL)
  startedAt   DateTime?
  completedAt DateTime?
  errorMessage String?
  createdAt   DateTime @default(now())

  project     Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@index([projectId])
  @@index([status])
}

enum JobStatus {
  PENDING
  RUNNING
  COMPLETED
  FAILED
}

enum TriggerSource {
  MANUAL
  WEBHOOK
  SCHEDULED
  API
}

// ==================== TASARIM SNAPSHOT'LARI ====================

model DesignSnapshot {
  id            String   @id @default(cuid())
  projectId     String
  version       Int
  designJsonUrl String   // S3/R2 path
  designMdUrl   String   // S3/R2 path
  tokenCount    Int      // üretilen çıktının yaklaşık token sayısı (izleme için)
  checksum      String
  createdAt     DateTime @default(now())

  project       Project @relation(fields: [projectId], references: [id], onDelete: Cascade)

  @@unique([projectId, version])
  @@index([projectId])
}

// ==================== API KEY ====================

model ApiKey {
  id          String   @id @default(cuid())
  userId      String
  name        String
  keyHash     String   @unique // hash'lenmiş saklanır, ham key sadece oluşturulduğunda gösterilir
  keyPrefix   String   // örn. "db_live_abcd" — kullanıcının hangi key olduğunu tanıması için
  scopes      String[] // örn. ["read:designs", "write:sync"]
  lastUsedAt  DateTime?
  createdAt   DateTime @default(now())
  revokedAt   DateTime?

  user        User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([keyHash])
  @@index([userId])
}

// ==================== KULLANIM SAYAÇLARI ====================

model UsageCounter {
  id           String   @id @default(cuid())
  workspaceId  String
  periodStart  DateTime
  periodEnd    DateTime
  syncCount    Int      @default(0)
  apiCallCount Int      @default(0)
  mcpCallCount Int      @default(0)

  workspace    Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)

  @@unique([workspaceId, periodStart])
  @@index([workspaceId])
}

// ==================== FATURALANDIRMA ====================

model Subscription {
  id                String   @id @default(cuid())
  workspaceId       String   @unique
  stripeCustomerId  String   @unique
  stripeSubscriptionId String? @unique
  status            SubscriptionStatus @default(ACTIVE)
  currentPeriodEnd  DateTime?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  workspace         Workspace @relation(fields: [workspaceId], references: [id], onDelete: Cascade)
}

enum SubscriptionStatus {
  ACTIVE
  PAST_DUE
  CANCELED
  TRIALING
}

// ==================== DENETİM (AUDIT) LOGU — Faz 3 için hazır ====================

model AuditLog {
  id          String   @id @default(cuid())
  workspaceId String
  userId      String?
  action      String   // örn. "project.sync", "member.invite"
  metadata    Json?
  createdAt   DateTime @default(now())

  @@index([workspaceId])
  @@index([createdAt])
}
```

### 8.1 Şema Tasarım Kararlarının Gerekçeleri

- **`DesignSnapshot` tablosunda versiyon numarası:** Her senkron yeni bir satır olarak saklanır (immutable), böylece geçmişe dönük diff/karşılaştırma yapılabilir; eski snapshot'lar üzerine yazma yapılmaz.
- **Ham JSON/MD dosyaları veritabanında değil, nesne depolamada:** PostgreSQL büyük blob'lar için optimize değildir; sadece referans (URL/path) ve meta veri tutulur — bu maliyet ve performans açısından standart bir mimari karardır.
- **API key'ler hash'lenerek saklanır:** Ham key hiçbir zaman veritabanında düz metin olarak tutulmaz (bcrypt veya SHA-256 + salt), sadece oluşturma anında kullanıcıya bir kere gösterilir.
- **Figma access/refresh token'ları şifrelenmiş saklanır:** Uygulama seviyesinde AES-256-GCM ile şifrelenip veritabanına öyle yazılmalı; şifreleme anahtarı ortam değişkeninde (örn. AWS KMS/Secrets Manager) tutulmalı, asla kod tabanında olmamalı.

---

## 9. REST API Spesifikasyonu

Tüm endpoint'ler `https://api.designbridge.ai/v1` base URL'i altındadır. Kimlik doğrulama, `Authorization: Bearer <token>` header'ı ile yapılır (JWT için oturum token'ı, CLI/programatik erişim için API key).

### 9.1 Kimlik Doğrulama Endpoint'leri

```
POST /v1/auth/register
Body: { "email": string, "password": string, "fullName": string }
Response 201: { "userId": string, "message": "Doğrulama e-postası gönderildi" }

POST /v1/auth/login
Body: { "email": string, "password": string }
Response 200: { "accessToken": string, "refreshToken": string, "user": {...} }

POST /v1/auth/refresh
Body: { "refreshToken": string }
Response 200: { "accessToken": string }

GET /v1/auth/oauth/github
Response: 302 redirect → GitHub OAuth consent ekranı

GET /v1/auth/oauth/github/callback?code=...
Response: 302 redirect → dashboard, oturum cookie/token set edilir

GET /v1/auth/oauth/figma
Response: 302 redirect → Figma OAuth consent ekranı

GET /v1/auth/oauth/figma/callback?code=...
Response: 302 redirect → dashboard, FigmaConnection kaydı oluşturulur/güncellenir
```

### 9.2 Workspace Endpoint'leri

```
GET /v1/workspaces
Response 200: { "workspaces": [ { "id", "name", "slug", "plan", "role" } ] }

POST /v1/workspaces
Body: { "name": string }
Response 201: { "id": string, "slug": string }

GET /v1/workspaces/:workspaceId
Response 200: { workspace detayları + üye listesi }

POST /v1/workspaces/:workspaceId/members
Body: { "email": string, "role": "ADMIN" | "DEVELOPER" | "VIEWER" }
Response 201: { davet gönderildi }

DELETE /v1/workspaces/:workspaceId/members/:memberId
Response 204
```

### 9.3 Proje Endpoint'leri

```
GET /v1/workspaces/:workspaceId/projects
Response 200: { "projects": [ { "id", "name", "figmaFileKey", "lastSyncedAt" } ] }

POST /v1/workspaces/:workspaceId/projects
Body: { "name": string, "figmaFileUrl": string }
  // figmaFileUrl'den fileKey otomatik parse edilir
Response 201: { "id": string, "figmaFileKey": string }

GET /v1/projects/:projectId
Response 200: { proje detayları + son snapshot bilgisi }

DELETE /v1/projects/:projectId
Response 204

PATCH /v1/projects/:projectId
Body: { "name"?: string }
Response 200: { güncellenmiş proje }
```

### 9.4 Senkronizasyon Endpoint'leri

```
POST /v1/projects/:projectId/sync
Body: {} (opsiyonel: { "force": boolean })
Response 202: { "jobId": string, "status": "PENDING" }
  // Asenkron işlem — job kuyruğa eklenir

GET /v1/sync-jobs/:jobId
Response 200: { "id", "status", "startedAt", "completedAt", "errorMessage" }

GET /v1/projects/:projectId/snapshots
Response 200: { "snapshots": [ { "version", "createdAt", "tokenCount" } ] }

GET /v1/projects/:projectId/snapshots/latest
Response 200: {
  "version": number,
  "designJson": { ... tam design.json içeriği ... },
  "designMdUrl": string  // indirilebilir markdown linki
}

GET /v1/projects/:projectId/snapshots/:version/diff/:otherVersion
Response 200: { "added": [...], "removed": [...], "changed": [...] }
```

### 9.5 Sorgu (Query) Endpoint'leri

```
GET /v1/projects/:projectId/query/colors?category=primary
Response 200: { "colors": [ { "name", "hex", "usage_count" } ] }

GET /v1/projects/:projectId/query/typography
Response 200: { "typeScale": [ { "name", "fontFamily", "fontSize", "fontWeight", "lineHeight" } ] }

GET /v1/projects/:projectId/query/spacing
Response 200: { "spacingScale": [4, 8, 12, 16, 24, 32, 48, 64] }

GET /v1/projects/:projectId/query/components?search=button
Response 200: { "components": [ { "name", "variants": [...], "props": {...} } ] }

POST /v1/projects/:projectId/query/ask
Body: { "question": string }  // doğal dil sorgusu, LLM destekli
Response 200: { "answer": string, "sourceRefs": [...] }
```

### 9.6 API Key Yönetimi

```
GET /v1/api-keys
Response 200: { "keys": [ { "id", "name", "keyPrefix", "createdAt", "lastUsedAt" } ] }

POST /v1/api-keys
Body: { "name": string, "scopes": string[] }
Response 201: { "id": string, "key": "db_live_xxxxxxxxxxxx" }
  // Bu, ham key'in gösterildiği TEK andır, sonra bir daha gösterilmez

DELETE /v1/api-keys/:keyId
Response 204
```

### 9.7 Figma Webhook Alıcı Endpoint'i

```
POST /v1/webhooks/figma
Headers: { "X-Figma-Signature": string }  // imza doğrulaması yapılmalı
Body: { Figma'nın gönderdiği webhook payload'ı, örn. "file_update" event'i }
Response 200: { "received": true }
  // İç mekanizma: İlgili projeye ait yeni bir SyncJob (triggeredBy: WEBHOOK) kuyruğa eklenir
```

### 9.8 Faturalandırma Endpoint'leri

```
GET /v1/workspaces/:workspaceId/billing
Response 200: { "plan", "status", "currentPeriodEnd", "usage": {...} }

POST /v1/workspaces/:workspaceId/billing/checkout-session
Body: { "targetPlan": "PRO" | "TEAM" }
Response 200: { "checkoutUrl": string }  // Stripe Checkout'a yönlendirme

POST /v1/webhooks/stripe
  // Stripe'ın abonelik olaylarını dinleyen endpoint, imza doğrulaması zorunlu
```

### 9.9 Hata Yanıt Formatı (Standart)

Tüm hata yanıtları aşağıdaki tutarlı formatta döner:

```json
{
  "error": {
    "code": "PROJECT_NOT_FOUND",
    "message": "Belirtilen ID ile bir proje bulunamadı.",
    "requestId": "req_a1b2c3d4"
  }
}
```

HTTP durum kodları standart REST konvansiyonlarına uyar: 400 (geçersiz istek), 401 (kimlik doğrulanmadı), 403 (yetkisiz), 404 (bulunamadı), 409 (çakışma), 422 (doğrulama hatası), 429 (rate limit), 500 (sunucu hatası).

### 9.10 Rate Limiting Kuralları

| Plan | API çağrı limiti (dakika başına) | Sync işlemi limiti (ay başına) |
|---|---|---|
| FREE | 30 | 100 |
| PRO | 120 | 1.000 |
| TEAM | 300 | 5.000 |
| ENTERPRISE | Özel anlaşma | Özel anlaşma |

Rate limit aşıldığında `429 Too Many Requests` döner, `Retry-After` header'ı ile birlikte.

---

## 10. CLI Komut Spesifikasyonu

CLI aracı `designbridge` komutuyla çağrılır. Aşağıda tüm komutlar, flag'leri ve örnek çıktılarıyla detaylandırılmıştır.

### 10.1 `designbridge login`

```
designbridge login

# Tarayıcı açılır, kullanıcı hesabına giriş yapar (veya kayıt olur)
# Başarılı girişte terminal token'ı yakalar ve ~/.designbridge/credentials.json içine kaydeder

Çıktı:
✔ Tarayıcıda giriş sayfası açıldı...
✔ Giriş başarılı! Hoş geldin, Mert.
```

### 10.2 `designbridge init`

```
designbridge init [--workspace <slug>]

# Mevcut klasörde bir .designbridge/config.json dosyası oluşturur
# Kullanıcıya hangi Figma dosyasını bağlamak istediğini interaktif olarak sorar

Çıktı:
? Hangi workspace ile çalışmak istersin? (Mert'in Workspace'i)
? Figma dosya linkini yapıştır: https://figma.com/file/abc123/Design-System
✔ Proje oluşturuldu: "Design-System" (project_id: proj_x7y8z9)
✔ .designbridge/config.json oluşturuldu.

Sonraki adım: `designbridge sync` komutunu çalıştır.
```

### 10.3 `designbridge sync`

```
designbridge sync [--force] [--watch]

Flags:
  --force   Son senkrondan bu yana değişiklik olmasa bile yeniden çeker
  --watch   Webhook yerine belirli aralıklarla (varsayılan 5dk) otomatik kontrol eder (yerel geliştirme için)

Çıktı:
⠋ Figma dosyası çekiliyor...
⠙ 247 node ayrıştırılıyor...
⠹ Renkler normalize ediliyor... (18 benzersiz renk bulundu)
⠸ Tipografi ölçeği çıkarılıyor... (6 stil bulundu)
⠼ Spacing sistemi tespit ediliyor... (8 değerli ölçek önerildi: 4,8,12,16,24,32,48,64)
⠴ Component'ler işleniyor... (34 component, 89 varyant)
✔ Senkron tamamlandı! (v12)
  → .designbridge/design.json (4.2 KB, ~3.100 token)
  → .designbridge/DESIGN.md (6.8 KB, ~5.400 token)

İpucu: AI ajanına şunu söyleyebilirsin:
  "Proje kökündeki DESIGN.md dosyasını oku ve ona göre kodla."
```

### 10.4 `designbridge query`

```
designbridge query "<doğal dil soru>"
designbridge query --json "<soru>"   # makine-okunur JSON çıktı

Örnek:
$ designbridge query "primary butonun hover durumundaki rengi nedir?"

Çıktı:
Primary buton hover rengi: #4338CA (indigo-700)
Kaynak: Button/Primary component'i, "hover" varyantı
İlgili token: color.primary.hover
```

### 10.5 `designbridge get`

```
designbridge get colors [--category <ad>] [--format json|table]
designbridge get typography [--format json|table]
designbridge get spacing [--format json|table]
designbridge get components [--search <terim>]

Örnek:
$ designbridge get colors --format table

┌─────────────────┬──────────┬──────────────┐
│ İsim              │ Hex      │ Kullanım Sayısı│
├─────────────────┼──────────┼──────────────┤
│ primary          │ #4F46E5  │ 142            │
│ primary-hover    │ #4338CA  │ 38             │
│ neutral-900      │ #111827  │ 210            │
│ ...              │ ...      │ ...            │
└─────────────────┴──────────┴──────────────┘
```

### 10.6 `designbridge diff`

```
designbridge diff [--from <versiyon>] [--to <versiyon>]

# Varsayılan olarak son iki senkron arasındaki farkı gösterir

Çıktı:
Değişiklikler (v11 → v12):

  Eklendi:
    + color.accent.pink (#EC4899)
    + Component: "Badge/Success"

  Değişti:
    ~ color.primary: #4F46E5 → #6366F1
    ~ spacing.md: 12px → 16px

  Silindi:
    - Component: "Alert/Legacy"

3 ekleme, 2 değişiklik, 1 silme.
```

### 10.7 `designbridge mcp-server`

```
designbridge mcp-server [--port <port>]

# Yerel bir MCP sunucusu başlatır (stdio transport, varsayılan)
# Claude Code / Cursor gibi araçların MCP config dosyasına eklenmesi için tasarlanmıştır

Örnek Claude Code MCP config (~/.claude/mcp.json):
{
  "mcpServers": {
    "designbridge": {
      "command": "designbridge",
      "args": ["mcp-server"]
    }
  }
}
```

### 10.8 `designbridge status`

```
designbridge status

Çıktı:
Workspace: Mert'in Workspace'i (FREE plan)
Proje: Design-System
Son senkron: 2 saat önce (v12)
Bu ay kullanım: 14 / 100 sync

Bağlı Figma hesabı: mert@example.com ✔
```

### 10.9 Global Flag'ler

```
--help, -h       Yardım metni gösterir
--version, -v    CLI versiyonunu gösterir
--json           Çıktıyı JSON formatında verir (script'lerde kullanım için)
--quiet, -q      Sadece hata/sonuç çıktısı, spinner/log gösterme
--config <path>  Alternatif config dosyası yolu belirt
```

### 10.10 Çıkış (Exit) Kodları

| Kod | Anlamı |
|---|---|
| 0 | Başarılı |
| 1 | Genel hata |
| 2 | Kimlik doğrulama hatası (login gerekli) |
| 3 | Figma API hatası (dosya bulunamadı/izin yok) |
| 4 | Rate limit / kullanım limiti aşıldı |
| 5 | Ağ bağlantı hatası |

---

## 11. Figma Entegrasyon Detayları

### 11.1 OAuth 2.0 Akışı

1. Kullanıcı dashboard'da "Figma Hesabını Bağla" butonuna tıklar.
2. `GET /v1/auth/oauth/figma` çağrılır, kullanıcı Figma'nın consent ekranına yönlendirilir.
3. İstenen scope'lar: `file_read` (dosya okuma için minimum gerekli izin — Faz 3'te geri yazma için `file_write` eklenecek).
4. Kullanıcı onay verince Figma, `redirect_uri`'ye bir `code` ile geri döner.
5. Backend bu `code`'u Figma'nın token endpoint'ine gönderip `access_token` + `refresh_token` alır.
6. Token'lar AES-256-GCM ile şifrelenip `FigmaConnection` tablosuna kaydedilir.
7. `access_token` süresi dolduğunda (Figma token'ları belirli bir süre sonra expire olur), `refresh_token` ile otomatik yenileme yapılır — bu mantık bir middleware/interceptor katmanında merkezi olarak yönetilmelidir.

### 11.2 Figma REST API Kullanım Noktaları

- `GET /v1/files/:file_key` — Dosyanın tam node ağacını çeker (ana veri kaynağı)
- `GET /v1/files/:file_key/nodes?ids=...` — Belirli node'ları hedefli çekmek için (büyük dosyalarda performans optimizasyonu)
- `GET /v1/files/:file_key/styles` — Tanımlı stilleri (renk, metin, efekt) çeker
- `GET /v1/files/:file_key/components` — Component ve component set metadata'sı
- `POST /v1/webhooks` — Webhook kaydı oluşturma (`file_update` event tipi için)
- `GET /v1/images/:file_key?ids=...&format=svg` — Asset export linkleri

### 11.3 Ayrıştırma (Parsing) Algoritması — Yüksek Seviye Mantık

**Renk Çıkarımı:**
1. Dosyadaki tüm `PAINT` stillerini topla (fills/strokes).
2. Hex değerlerini normalize et (örn. rgba değerlerini hex+opacity'e çevir).
3. Aynı/çok yakın (delta-E < 2) renkleri kümele — tasarımcılar genelde kazayla neredeyse aynı rengi birden fazla kez tanımlar.
4. Figma'da tanımlı stil isimlerini kullan (`primary/500` gibi); isim yoksa en yakın bilinen renk adını (Tailwind renk paletine göre) öner.
5. Her rengin kaç node'da kullanıldığını say (kullanım sıklığı — hangi renklerin "gerçek" tasarım sistemi rengi, hangilerinin tek seferlik istisna olduğunu ayırt etmek için sinyal).

**Tipografi Çıkarımı:**
1. Tüm `TEXT` node'larının `fontFamily`, `fontSize`, `fontWeight`, `lineHeightPx`, `letterSpacing` özelliklerini topla.
2. Benzersiz kombinasyonları kümele, kullanım sıklığına göre sırala.
3. En sık kullanılan 5-8 kombinasyonu "tip ölçeği" (type scale) olarak öner, isimlendir (örn. `heading-xl`, `body-md`, `caption`).

**Spacing Çıkarımı:**
1. Auto-layout kullanan frame'lerin `paddingLeft/Right/Top/Bottom` ve `itemSpacing` değerlerini topla.
2. Bu değerlerin frekans dağılımını çıkar, en sık geçen değerleri bir "spacing scale" olarak öner (genelde 4'ün katları bir kalıp oluşturur — 4, 8, 12, 16, 24, 32, 48, 64).
3. Kalıba uymayan aykırı (outlier) değerleri ayrı bir "tutarsızlık uyarısı" listesinde raporla — bu, governance özelliğinin temelini oluşturur.

**Component Çıkarımı:**
1. `COMPONENT_SET` node'larını bul, her birinin varyant özelliklerini (`variantProperties`, örn. `state: default/hover/pressed`, `size: sm/md/lg`) çıkar.
2. Her component'in içerdiği metin, renk, spacing referanslarını yukarıda çıkarılan token'larla ilişkilendir (örn. "Button/Primary component'i `color.primary` ve `spacing.md` kullanıyor").
3. Component'in "props" tahminini üret: varyant özellikleri doğrudan prop adayı olarak işaretlenir.

### 11.4 Token Optimizasyon Stratejisi

Ham Figma API çıktısı genelde şu gürültüleri içerir ve bunlar ayrıştırma sırasında elenir:
- Geometrik koordinat verileri (x, y, width, height — kod üretimi için genelde gereksiz, sadece layout niyeti önemli)
- Figma'ya özgü iç kimlikler (node ID'leri, plugin verileri)
- Görünmez/kullanılmayan katmanlar
- Tekrarlayan, birleştirilebilir stil tanımları

Bu eleme sayesinde MVP hedefimiz olan **%90+ token küçültme** oranına ulaşılması hedeflenir.

### 11.5 Webhook İşleme Akışı

1. Figma, dosyada değişiklik olduğunda kayıtlı webhook URL'imize (`POST /v1/webhooks/figma`) bir `file_update` event'i gönderir.
2. Backend, `X-Figma-Signature` header'ını, webhook oluşturulurken alınan `passcode` ile HMAC doğrulayarak isteğin gerçekten Figma'dan geldiğini teyit eder.
3. Doğrulama başarılıysa, ilgili `Project` bulunur ve yeni bir `SyncJob` (triggeredBy: `WEBHOOK`) kuyruğa eklenir.
4. Not: Figma webhook'ları "debounce" edilmelidir — bir tasarımcı art arda hızlı değişiklik yaparsa her biri için ayrı sync tetiklenmemeli; en az 60 saniyelik bir bekleme penceresi (debounce window) uygulanmalı.

---

## 12. Agent-Readable Format Standardı (DESIGN.md / design.json)

Bu bölüm, ürünün kalbi olan çıktı formatının tam şemasını tanımlar.

### 12.1 `design.json` Şeması (Özet)

```json
{
  "$schema": "https://designbridge.ai/schema/v1/design.json",
  "meta": {
    "projectName": "Design-System",
    "figmaFileKey": "abc123",
    "generatedAt": "2026-07-08T10:00:00Z",
    "version": 12,
    "sourceNodeCount": 1847,
    "approxTokenCount": 3120
  },
  "colors": [
    {
      "name": "primary",
      "hex": "#4F46E5",
      "rgba": "rgba(79, 70, 229, 1)",
      "usageCount": 142,
      "category": "brand"
    }
  ],
  "typography": {
    "scale": [
      {
        "name": "heading-xl",
        "fontFamily": "Inter",
        "fontSize": 32,
        "fontWeight": 700,
        "lineHeight": 40,
        "letterSpacing": -0.02
      }
    ]
  },
  "spacing": {
    "scale": [4, 8, 12, 16, 24, 32, 48, 64],
    "inconsistencies": [
      { "value": 14, "occurrences": 3, "suggestion": "16'ya yuvarlanması önerilir" }
    ]
  },
  "borderRadius": [
    { "name": "sm", "value": 4 },
    { "name": "md", "value": 8 },
    { "name": "full", "value": 9999 }
  ],
  "shadows": [
    { "name": "elevation-1", "value": "0 1px 2px rgba(0,0,0,0.05)" }
  ],
  "components": [
    {
      "name": "Button/Primary",
      "variants": [
        { "state": "default", "size": "md" },
        { "state": "hover", "size": "md" }
      ],
      "usedTokens": {
        "color": ["primary", "primary-hover"],
        "spacing": ["md"],
        "borderRadius": ["md"]
      },
      "estimatedProps": ["size", "state", "disabled"]
    }
  ]
}
```

### 12.2 `DESIGN.md` Formatı (Özet Örnek)

````markdown
# Design-System — Agent-Okur Tasarım Referansı

> Bu dosya DesignBridge AI tarafından otomatik üretilmiştir (v12, 2026-07-08).
> AI ajanlar: Kod yazarken aşağıdaki token'ları kullanın, tahmin etmeyin.

## Renkler

| Token | Hex | Kullanım |
|---|---|---|
| `color.primary` | `#4F46E5` | Ana marka rengi, CTA butonları |
| `color.primary-hover` | `#4338CA` | Primary buton hover durumu |
| `color.neutral-900` | `#111827` | Ana metin rengi |

## Tipografi Ölçeği

| İsim | Font | Boyut | Ağırlık | Satır Yüksekliği |
|---|---|---|---|---|
| `heading-xl` | Inter | 32px | 700 | 40px |
| `body-md` | Inter | 16px | 400 | 24px |

## Spacing Ölçeği

`4, 8, 12, 16, 24, 32, 48, 64` (px)

## Component: Button/Primary

- Varyantlar: `default`, `hover`, `pressed`, `disabled` × `sm`, `md`, `lg`
- Kullanılan token'lar: `color.primary`, `color.primary-hover`, `spacing.md`, `radius.md`
- Tahmini prop'lar: `size`, `state`, `disabled`

```tsx
// Örnek kullanım kalıbı (ajan referansı için)
<Button variant="primary" size="md">Kaydet</Button>
```
````

### 12.3 Neden İki Format Birden?

- `design.json`: Programatik erişim, MCP tool response'u, CI/CD script'lerinde parse edilmesi için.
- `DESIGN.md`: Doğrudan AI ajanın context'ine (system prompt veya proje dosyası olarak) dahil edilmesi için — markdown formatı LLM'lerin en doğal tükettiği format olduğundan tercih edilir.

---

## 13. Kimlik Doğrulama ve Güvenlik

### 13.1 Kullanıcı Kimlik Doğrulama

- Şifreler `bcrypt` (cost factor 12+) ile hash'lenir, asla düz metin saklanmaz.
- JWT access token ömrü: 15 dakika. Refresh token ömrü: 30 gün, rotasyonlu (her kullanımda yenisi verilir, eskisi geçersiz kılınır — refresh token reuse detection uygulanmalı).
- E-posta doğrulama zorunlu; doğrulanmamış hesaplar sınırlı işlev görür (sync yapamaz).

### 13.2 API Key Güvenliği

- API key formatı: `db_live_<32 karakter rastgele>` (prod) / `db_test_<...>` (test ortamı).
- Key'ler veritabanında sadece SHA-256 hash olarak saklanır.
- Her key'e kapsam (scope) atanabilir: `read:designs`, `write:sync`, `admin:workspace`.
- Key'ler workspace bazlı rate limit'e tabidir.

### 13.3 Figma Token Güvenliği

- Figma access/refresh token'ları AES-256-GCM ile, uygulama seviyesinde şifrelenip veritabanına yazılır.
- Şifreleme anahtarı bir Secrets Manager'da (AWS Secrets Manager, HashiCorp Vault veya en azından ortam değişkeni + düzenli rotasyon) tutulur, asla kod tabanına gömülmez.

### 13.4 Webhook Güvenliği

- Figma webhook payload'ları HMAC-SHA256 imzasıyla doğrulanır (Figma'nın sağladığı `passcode` secret ile).
- Stripe webhook'ları da benzer şekilde Stripe'ın imza doğrulama mekanizmasıyla kontrol edilir.

### 13.5 Genel Güvenlik Önlemleri

- Tüm API trafiği HTTPS zorunlu (HSTS header ile).
- SQL injection riski Prisma ORM'in parametrize sorguları sayesinde minimize edilir; asla ham SQL string concatenation kullanılmaz.
- Rate limiting hem IP hem de hesap/API-key bazında uygulanır (Redis tabanlı sliding window algoritması).
- CORS politikası sadece bilinen origin'lere (dashboard domaini) izin verir; CLI/API-key trafiği için CORS zaten geçerli değildir (server-to-server).
- Bağımlılık güvenlik taraması: `npm audit` / `Snyk` CI pipeline'ında zorunlu adım olarak koşulur.
- Kullanıcı verisi izolasyonu: Her sorguda workspace/kullanıcı ID'si middleware seviyesinde doğrulanır, "başka bir workspace'in verisine erişim" mimari seviyede imkânsız kılınır (her Prisma sorgusu workspaceId filtresiyle scope'lanır).

### 13.6 Veri Saklama ve Gizlilik

- Kullanıcılar hesaplarını sildiğinde, ilişkili tüm veriler (projeler, snapshot'lar, API key'ler) 30 gün içinde kalıcı olarak silinir (soft-delete + cron job ile hard-delete).
- KVKK/GDPR uyumluluğu için "verilerimi indir" ve "hesabımı sil" özellikleri MVP sonrası öncelikli olarak eklenmelidir.

---

## 14. Fiyatlandırma ve Monetizasyon Modeli

### 14.1 Plan Yapısı

| Özellik | FREE | PRO ($12/ay) | TEAM ($29/koltuk/ay) | ENTERPRISE (özel) |
|---|---|---|---|---|
| Proje sayısı | 1 | 5 | Sınırsız | Sınırsız |
| Aylık sync | 100 | 1.000 | 5.000 | Özel |
| MCP sunucu erişimi | ✔ | ✔ | ✔ | ✔ |
| Webhook otomatik senkron | ✘ | ✔ | ✔ | ✔ |
| Takım üyeliği | ✘ | ✘ | ✔ (min 3 koltuk) | ✔ |
| CI/CD governance kontrolü | ✘ | ✘ | ✔ | ✔ |
| SSO (SAML/OIDC) | ✘ | ✘ | ✘ | ✔ |
| Self-hosted seçeneği | ✘ | ✘ | ✘ | ✔ |
| Öncelikli destek | ✘ | E-posta | Slack Connect | Özel CSM |

### 14.2 Gelir Modeli Mantığı

- **Freemium huni:** Bireysel geliştiriciler ücretsiz katmanla değeri deneyimler, viral yayılım (CLI paylaşımı, "designbridge.ai ile üretildi" attribution) organik büyüme sağlar.
- **PRO katman:** Bağımsız geliştiriciler ve küçük projeler için düşük sürtünmeli yükseltme.
- **TEAM katman:** Asıl gelir motoru — koltuk bazlı fiyatlandırma, takım büyüdükçe gelir organik olarak büyür (expansion revenue).
- **ENTERPRISE:** Yıllık sözleşme, özel SLA, self-hosted seçeneği — yüksek ACV (Annual Contract Value), düşük hacim.

### 14.3 Ek Gelir Kaynakları (Faz 2-3)

- **Kullanım aşımı ücretlendirmesi:** Plan limitini aşan sync/API çağrıları için kullanım bazlı ek ücret (örn. 1.000 sync üstü her 100 sync için $2).
- **MCP Marketplace komisyonu (Faz 3):** Üçüncü parti geliştiricilerin DesignBridge altyapısı üzerine kurduğu entegrasyonlardan (örn. Framer, Webflow konektörleri) küçük bir işlem komisyonu.

### 14.4 Sürdürülebilirlik Notu

Bu modelin sürdürülebilir olmasının nedeni: (1) düşük marjinal maliyetli bir SaaS ürünü olması (Figma API çağrıları ve LLM sorgu maliyetleri dışında değişken maliyet düşük), (2) B2B developer tool pazarının kanıtlanmış "koltuk + kullanım" hibrit modeliyle uyumlu olması (Vercel, Linear, Sentry gibi başarılı örneklerin izlediği model), (3) network etkisi taşıması — bir workspace'te ne kadar çok kişi kullanırsa, tasarım-kod tutarlılığı değeri o kadar artar, bu da doğal olarak koltuk genişlemesini teşvik eder.

---

## 15. Monorepo Klasör Yapısı

```
designbridge-ai/
├── apps/
│   ├── web/                      # Next.js dashboard
│   │   ├── src/
│   │   │   ├── app/               # App Router sayfaları
│   │   │   │   ├── (auth)/
│   │   │   │   │   ├── login/
│   │   │   │   │   └── register/
│   │   │   │   ├── (dashboard)/
│   │   │   │   │   ├── projects/
│   │   │   │   │   ├── settings/
│   │   │   │   │   └── billing/
│   │   │   │   └── layout.tsx
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── lib/
│   │   │   └── styles/
│   │   ├── public/
│   │   ├── package.json
│   │   └── next.config.ts
│   │
│   ├── api/                      # Fastify Core API
│   │   ├── src/
│   │   │   ├── routes/
│   │   │   │   ├── auth.routes.ts
│   │   │   │   ├── workspaces.routes.ts
│   │   │   │   ├── projects.routes.ts
│   │   │   │   ├── sync.routes.ts
│   │   │   │   ├── query.routes.ts
│   │   │   │   ├── webhooks.routes.ts
│   │   │   │   └── billing.routes.ts
│   │   │   ├── services/
│   │   │   │   ├── figma.service.ts
│   │   │   │   ├── parsing/
│   │   │   │   │   ├── color-extractor.ts
│   │   │   │   │   ├── typography-extractor.ts
│   │   │   │   │   ├── spacing-extractor.ts
│   │   │   │   │   └── component-extractor.ts
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── billing.service.ts
│   │   │   │   └── storage.service.ts
│   │   │   ├── workers/
│   │   │   │   └── sync.worker.ts
│   │   │   ├── middleware/
│   │   │   │   ├── auth.middleware.ts
│   │   │   │   └── rate-limit.middleware.ts
│   │   │   ├── db/
│   │   │   │   └── prisma.ts
│   │   │   └── server.ts
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   └── package.json
│   │
│   ├── mcp-server/                # MCP protokol sunucusu
│   │   ├── src/
│   │   │   ├── tools/
│   │   │   │   ├── get-design-tokens.tool.ts
│   │   │   │   ├── get-component-spec.tool.ts
│   │   │   │   ├── search-components.tool.ts
│   │   │   │   └── check-design-compliance.tool.ts
│   │   │   └── index.ts
│   │   └── package.json
│   │
│   └── cli/                       # designbridge CLI
│       ├── src/
│       │   ├── commands/
│       │   │   ├── login.command.ts
│       │   │   ├── init.command.ts
│       │   │   ├── sync.command.ts
│       │   │   ├── query.command.ts
│       │   │   ├── get.command.ts
│       │   │   ├── diff.command.ts
│       │   │   ├── mcp-server.command.ts
│       │   │   └── status.command.ts
│       │   ├── lib/
│       │   │   ├── api-client.ts
│       │   │   └── config.ts
│       │   └── index.ts
│       ├── bin/
│       │   └── designbridge
│       └── package.json
│
├── packages/
│   ├── shared-types/               # Frontend/backend/CLI arasında paylaşılan TS tipleri
│   │   └── src/
│   │       ├── design-schema.ts
│   │       └── api-contracts.ts
│   ├── ui/                         # Paylaşılan React bileşenleri (dashboard için)
│   └── eslint-config/
│
├── infra/
│   ├── docker/
│   │   ├── Dockerfile.api
│   │   ├── Dockerfile.web
│   │   └── Dockerfile.mcp-server
│   ├── docker-compose.yml
│   └── terraform/                  # Faz 2+
│
├── .github/
│   └── workflows/
│       ├── ci.yml
│       ├── deploy-api.yml
│       ├── deploy-web.yml
│       └── publish-cli.yml
│
├── turbo.json
├── package.json
└── README.md
```

---

## 16. DevOps, CI/CD ve Deployment

### 16.1 CI Pipeline (GitHub Actions) — `ci.yml`

Her PR açıldığında sırasıyla:
1. **Lint:** ESLint + Prettier kontrolü (tüm workspace'ler için Turborepo cache'i kullanılarak).
2. **Type Check:** `tsc --noEmit` tüm paketlerde.
3. **Unit Testler:** Vitest ile servis katmanı testleri.
4. **Entegrasyon Testleri:** Testcontainers ile geçici PostgreSQL + Redis instance'ı ayağa kaldırılıp API endpoint testleri çalıştırılır.
5. **Güvenlik Taraması:** `npm audit --audit-level=high`, Snyk taraması.
6. **Build:** Tüm uygulamaların (`web`, `api`, `mcp-server`, `cli`) build alınabildiği doğrulanır.

### 16.2 Deployment Stratejisi

- **Web Dashboard:** Vercel'e otomatik deploy (main branch → production, PR'lar → preview deployment).
- **Core API + MCP Server:** Docker imajı olarak build edilir, container registry'ye (GitHub Container Registry) push edilir, ardından Railway/Render/Fly.io veya kendi Kubernetes cluster'ına deploy edilir. Blue-green deployment stratejisi ile sıfır kesintili güncelleme hedeflenir.
- **CLI:** `npm publish` ile npm registry'ye yayınlanır; versiyon `apps/cli/package.json`'daki semver'e göre otomatik tag'lenir (semantic-release kullanımı önerilir).
- **Veritabanı Migrasyonları:** `prisma migrate deploy` deployment pipeline'ının bir adımı olarak, uygulama başlamadan önce çalıştırılır; geri alınabilir (rollback-safe) migration pratiklerine uyulur (örn. kolon silme iki aşamalı yapılır: önce kullanılmaz işaretle, sonraki deployment'ta sil).

### 16.3 Ortam (Environment) Yönetimi

- `development`, `staging`, `production` olmak üzere 3 ortam.
- Her ortamın kendi Figma OAuth uygulaması, Stripe test/live anahtarları ve izole veritabanı olur.
- Secrets, GitHub Actions Secrets + deployment platformunun kendi secret yönetimi (örn. Vercel Environment Variables, Railway Variables) üzerinden yönetilir; asla `.env` dosyaları repoya commit edilmez (`.gitignore`'da zorunlu).

### 16.4 Monitoring ve Alerting

- **Uygulama Hataları:** Sentry, hem frontend hem backend için entegre edilir; kritik hata oranı belirli bir eşiği aştığında Slack'e otomatik alert gider.
- **Uptime İzleme:** Better Uptime veya benzeri bir servis ile `api.designbridge.ai/health` endpoint'i her 1 dakikada kontrol edilir.
- **İş Kuyruğu İzleme:** BullMQ Dashboard (Bull Board) ile kuyruktaki iş sayısı, başarısız işler görselleştirilir.
- **Metrikler:** Prometheus + Grafana ile API response time, hata oranı, aktif kullanıcı sayısı gibi metrikler dashboard'a yansıtılır.

---

## 17. Test Stratejisi

### 17.1 Test Piramidi

- **Birim Testler (%60):** Her ayrıştırma fonksiyonu (renk/tipografi/spacing/component çıkarımı) izole, saf fonksiyonlar olarak yazılmalı ve kapsamlı unit testlerle doğrulanmalı — bu proje için en kritik test katmanı budur, çünkü ürünün değeri doğrudan ayrıştırma algoritmalarının doğruluğuna bağlıdır.
- **Entegrasyon Testleri (%30):** API endpoint'lerinin gerçek (test) veritabanı ve mock Figma API yanıtlarıyla uçtan uca çalıştığının doğrulanması.
- **E2E Testler (%10):** Playwright ile dashboard'da kritik kullanıcı akışlarının (kayıt ol → Figma bağla → proje oluştur → sync et → sonucu görüntüle) test edilmesi.

### 17.2 Kritik Test Senaryoları

- Farklı büyüklükte ve karmaşıklıkta örnek Figma dosyaları (küçük: 50 node, orta: 500 node, büyük: 5.000+ node) için ayrıştırma sonuçlarının snapshot testleriyle doğrulanması.
- Token küçültme oranının (ham JSON boyutu vs. üretilen design.json boyutu) belirli bir eşiğin (%85+) altına düşmediğinin regresyon testleriyle sürekli izlenmesi.
- Webhook imza doğrulamasının hem geçerli hem geçersiz imzalarla test edilmesi (güvenlik kritik).
- Rate limiting mantığının, sınır değerlerde (tam limit, limit+1) doğru davrandığının test edilmesi.
- CLI komutlarının farklı işletim sistemlerinde (macOS, Linux, Windows/WSL) çalıştığının doğrulanması.

### 17.3 Test Verisi Yönetimi

Figma API'sine gerçek çağrı yapmadan test edebilmek için, gerçekçi örnek Figma API yanıtlarından oluşan bir "fixture" kütüphanesi (`apps/api/test/fixtures/figma-responses/`) oluşturulmalı ve tüm ayrıştırma testleri bu fixture'lar üzerinden çalışmalıdır. Bu hem testleri hızlandırır hem de Figma API rate limit'ine takılma riskini ortadan kaldırır.

---

## 18. UI/UX Tasarım Rehberi (Dashboard)

### 18.1 Tasarım Prensipleri

- **Geliştirici-öncelikli estetik:** Koyu tema varsayılan (developer tool kullanıcı kitlesinin beklentisi), monospace font kod/token gösterimlerinde kullanılmalı.
- **Bilgi yoğunluğu dengesi:** Dashboard, boş ve süslü değil, veri-yoğun ama düzenli olmalı (Linear, Vercel dashboard'larının izlediği çizgi referans alınabilir).
- **Anında geri bildirim:** Sync işlemleri gerçek zamanlı ilerleme göstermeli (WebSocket veya polling ile), kullanıcı hiçbir zaman "acaba çalışıyor mu" belirsizliğinde kalmamalı.

### 18.2 Ana Ekranlar

1. **Onboarding Akışı:** Kayıt → e-posta doğrulama → Figma hesabı bağlama → ilk proje oluşturma → ilk sync → "AI ajanına nasıl söyleyeceğin" gösterimi (bu son adım kritik — kullanıcı ürünün değerini somut olarak görmeli).
2. **Proje Listesi:** Kart görünümünde her proje, son sync zamanı, durum rozeti (güncel/bekliyor/hata), hızlı "Sync Now" butonu ile.
3. **Proje Detay Sayfası:** Sekmeli yapı — "Genel Bakış" (renk paleti, tip ölçeği görsel önizleme), "Componentler" (liste + arama), "Geçmiş" (versiyon listesi, diff görüntüleme), "Ayarlar" (webhook durumu, dosya bağlantısı).
4. **API Key Yönetimi:** Basit tablo + "Yeni Key Oluştur" modalı, oluşturulan key'in tek seferlik gösterimi net bir uyarıyla.
5. **Faturalandırma Sayfası:** Mevcut plan, kullanım göstergeleri (progress bar ile limit yaklaşımı görselleştirilir), plan yükseltme CTA'sı.
6. **Takım Yönetimi (Faz 2):** Üye listesi, rol atama, davet gönderme.

### 18.3 Renk ve Tipografi (Dashboard'un Kendi Tasarım Sistemi — İronik ama Önemli)

Bu ürünün kendi dashboard'u da tutarlı bir tasarım sistemi kullanmalı (kendi ürününü kullanmayan bir "tasarım sistemi aracı" güven vermez):
- Ana renk: Indigo tonları (`#4F46E5` civarı) — "köprü/bağlantı" temasıyla uyumlu, güven veren bir profesyonel ton.
- Tipografi: Inter (UI metni) + JetBrains Mono (kod/token gösterimleri).
- Bileşen kütüphanesi: shadcn/ui temel alınarak özelleştirilir.

---

## 19. Geliştirme Yol Haritası (Sprint Planı)

### Sprint 0 (Hafta 1): Temel Altyapı
- Monorepo kurulumu (Turborepo)
- PostgreSQL + Prisma şema kurulumu, ilk migration
- Temel Fastify API iskeleti, health check endpoint'i
- CI pipeline'ın (lint + type check + build) kurulması

### Sprint 1 (Hafta 2-3): Kimlik Doğrulama
- E-posta/şifre kayıt-giriş akışı
- GitHub OAuth entegrasyonu
- Figma OAuth entegrasyonu ve `FigmaConnection` kaydı
- JWT access/refresh token mantığı

### Sprint 2 (Hafta 4-5): Figma Ayrıştırma Motoru (Çekirdek Değer)
- Figma REST API istemcisi
- Renk çıkarım algoritması + unit testleri
- Tipografi çıkarım algoritması + unit testleri
- Spacing çıkarım algoritması + unit testleri
- `design.json` üretim mantığı

### Sprint 3 (Hafta 6-7): Component Çıkarımı ve DESIGN.md Üretimi
- Component/varyant çıkarım algoritması
- `DESIGN.md` üretim şablonu ve renderer'ı
- S3/R2 depolama entegrasyonu
- Sync job kuyruk mekanizması (BullMQ)

### Sprint 4 (Hafta 8-9): CLI Aracı
- `login`, `init`, `sync`, `status` komutları
- `get`, `query`, `diff` komutları
- npm paketleme ve yayınlama pipeline'ı

### Sprint 5 (Hafta 10): Dashboard MVP
- Onboarding akışı
- Proje listesi ve detay sayfası
- Temel kullanım gösterimi
- **→ MVP Lansmanı (Faz 1 tamamlandı)**

### Sprint 6-8 (Hafta 11-16): Faz 2 — MCP Sunucu ve Otomasyon
- Resmi MCP sunucu implementasyonu (4 temel tool)
- Figma webhook entegrasyonu ve otomatik senkron
- Takım/workspace çoklu üye yönetimi

### Sprint 9-10 (Hafta 17-20): Faz 2 — Governance ve Faturalandırma
- GitHub Action entegrasyonu (tasarım uyumluluk kontrolü)
- Stripe faturalandırma entegrasyonu, plan geçişleri
- Kullanım sayaçları ve limit uygulaması

### Sprint 11+ (Hafta 21+): Faz 3
- Sketch/Penpot desteği araştırması ve ilk implementasyonu
- Enterprise özellikleri (SSO, audit log, self-hosted paketi)
- Sınırlı Figma geri-yazma özelliği (deneysel)

---

## 20. Başarı Metrikleri (KPI'lar)

### 20.1 Ürün Metrikleri
- **Aktivasyon oranı:** Kayıt olan kullanıcıların yüzde kaçının ilk 24 saat içinde en az bir başarılı sync tamamladığı (hedef: %40+).
- **Token küçültme oranı:** Ortalama ham Figma JSON boyutuna kıyasla üretilen `design.json` boyutu (hedef: %85+ küçültme, sürekli izlenmeli).
- **Haftalık aktif proje sayısı (WAP):** En az haftada bir sync yapılan proje sayısı — bu ürünün "gerçekten kullanılıyor mu" sinyalinin en net göstergesi.

### 20.2 İş Metrikleri
- **Ücretsizden ücretliye dönüşüm oranı:** Hedef %3-5 (developer tool SaaS ortalaması).
- **Aylık yinelenen gelir (MRR) büyümesi:** Ay bazında takip.
- **Müşteri kaybı oranı (Churn):** Aylık %5'in altında tutulması hedeflenir (B2B SaaS sağlıklı aralığı).
- **Genişleme geliri (Expansion Revenue):** TEAM plan müşterilerinin zaman içinde koltuk sayısını artırma oranı.

### 20.3 Teknik Sağlık Metrikleri
- API p95 response time < 300ms (senkron endpoint'ler için; sync job'lar zaten asenkron).
- Sync job başarı oranı > %98 (Figma API kaynaklı hatalar hariç tutularak).
- Uptime hedefi: %99.5 (MVP), %99.9 (Enterprise SLA sonrası).

---

## 21. Risk Analizi

| Risk | Olasılık | Etki | Azaltma Stratejisi |
|---|---|---|---|
| Figma, resmi API'sinde ani kısıtlama/politika değişikliği yapar | Orta | Yüksek | Figma'nın resmi geliştirici programına erken katılım, API kullanım politikalarını yakından takip, alternatif olarak dosya export tabanlı (manuel yükleme) bir yedek akış tasarlanması |
| AI ajan sağlayıcıları (Anthropic, Cursor vb.) kendi native Figma entegrasyonlarını duyurur | Orta | Yüksek | Farklılaşmayı "governance" ve "token optimizasyonu" derinliğinde konumlandırmak, sadece ham entegrasyon değil, sürekli senkron + uyumluluk denetimi katmanı sunmak |
| Ayrıştırma algoritmasının doğruluğu düşük çıkar, kullanıcı güveni sarsılır | Düşük-Orta | Yüksek | Kapsamlı test fixture kütüphanesi, beta döneminde gerçek kullanıcı Figma dosyalarıyla yoğun doğrulama, "güven skoru" göstergesi ile şeffaflık |
| Pazar çok nişe kalır, yeterli ücretli dönüşüm olmaz | Orta | Orta | Freemium huninin geniş tutulması, açık kaynak CLI ile organik geliştirici topluluğu oluşturma, MCP ekosistemine erken entegrasyon ile keşfedilebilirlik artırma |
| Figma dışı formatlara genişleme teknik olarak öngörülenden zor çıkar | Orta | Orta | Faz 3'e ertelenmiş olması zaten bu riski MVP'den izole ediyor; genişleme öncesi ayrı bir teknik fizibilite sprint'i planlanmalı |

---

## 22. Yasal ve Uyumluluk Notları

- **Figma Kullanım Şartları:** Figma API'sinin ticari kullanım koşulları dikkatle incelenmeli; özellikle "veri saklama" ve "üçüncü parti erişim" ile ilgili maddelere uyum sağlanmalı.
- **KVKK/GDPR:** Kullanıcı verisi (e-posta, OAuth token'ları) AB/TR veri koruma mevzuatına uygun işlenmeli; veri işleme sözleşmesi (DPA) enterprise müşteriler için hazır bulundurulmalı.
- **Açık Kaynak Lisanslama:** CLI aracının açık kaynak yapılması stratejik bir büyüme aracı olabilir (MIT lisansı önerilir); ancak backend/dashboard kapalı kaynak kalabilir (kaynak-mevcut olmayan "open core" modeli).
- **Kullanım Şartları ve Gizlilik Politikası:** Ürün lansmanından önce bir hukuk danışmanı tarafından incelenmiş, KVKK ve GDPR'a uygun kullanım şartları ve gizlilik politikası yayınlanmalı.

---

## 23. Sonuç ve İlk Adımlar

Bu doküman, DesignBridge AI'ı sıfırdan üretim kalitesinde inşa etmek için gereken tüm ürünsel ve teknik detayları içermektedir. Bir geliştirme ekibinin veya AI kodlama ajanının izlemesi gereken önerilen ilk adımlar:

1. Bölüm 15'teki monorepo yapısını `turbo create` ile başlat.
2. Bölüm 8'deki Prisma şemasını `apps/api/prisma/schema.prisma` içine yerleştir, ilk migration'ı çalıştır.
3. Bölüm 19'daki Sprint 0 görevleriyle başla: temel API iskeleti, CI pipeline.
4. Figma Developer hesabı oluştur, bir OAuth uygulaması kaydet (Bölüm 11.1).
5. Sprint planını sırasıyla takip ederek MVP'ye (Hafta 8-9 hedefi) ulaş.

**Bu doküman canlı bir belge olarak düşünülmelidir** — geliştirme sürecinde ortaya çıkan yeni bulgular, teknik kısıtlar veya kullanıcı geri bildirimleri doğrultusunda güncellenmeli ve versiyon numarası artırılmalıdır.

---

*Doküman Sonu — DesignBridge AI Proje Spesifikasyonu v1.0*
