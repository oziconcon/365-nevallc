# Kurulum ve Kullanım Rehberi — 365-nevallc (Lisans Takip)

Bu set, Claude Code "orchestrator" iş akışını bu projeye uyarlar:
seçtiğin model orkestratör olur, ağır düşünme işlerini Opus'a (`deep-reasoner`),
mekanik işleri Sonnet'e (`fast-worker`) dağıtır; bitirmeden önce
`web-reviewer` kalite kontrolü yapar.

## Dosya yapısı (kuruldu)

```
365-nevallc/
├── CLAUDE.md                  ← proje bilgisi, mimari, iş kuralları, bilinen sorunlar
└── .claude/
    ├── KURULUM.md             ← bu dosya
    └── agents/
        ├── deep-reasoner.md   ← token/güvenlik, veri formatı, Actions, SW kararları
        ├── fast-worker.md     ← UI metni, CSS, alan ekleme gibi mekanik işler
        └── web-reviewer.md    ← güvenlik + PWA + bildirim + mobil kontrol listesi
```

> Not: GitHub Pages sadece `public/` klasörünü yayınlar; bu dosyalar siteye çıkmaz.
> `.claude/agents/` oturum açıkken oluşturulduysa Claude Code'u yeniden başlat.

## Genel şablondan farkları

- Bu proje **halka açık site değil**, kişisel PWA → SEO, sitemap, OG, hreflang,
  JSON-LD kuralları kaldırıldı; `noindex` kullanılıyor.
- Her şey **GitHub'da**: uygulama GitHub Pages'te, veri private
  `365-nevallc-data` reposunda (`licenses.json`), Telegram raporu GitHub
  Actions ile günde 3 kez (09:00, 13:00, 18:00; saatinde cron-job.org tetikler).
- Deploy FTP değil, `git push` → dosyalar repo içinde doğrudan düzenlenir.
- Tek dil (TR) → çeviri kuralları kaldırıldı.
- Yeni kurallar: public repoya sır veya müşteri verisi girmez, `sw.js`
  içindeki `CACHE_NAME` her ön yüz değişikliğinde artırılır, gün eşikleri
  (🔴 0–3, 🟠 4–6, 🟡 7–10) uygulama ve script'te aynı tutulur, test için
  gerçek Telegram mesajı gönderilmez.

## Nasıl kullanılır?

1. Claude Code'u proje klasöründe aç.
2. `/model` ile şef modeli seç, `/effort` → **high**.
3. `/agents` ile üç agent'ın göründüğünü doğrula.
4. Brif şablonu:

```
Goal: [örn. lisans kartına "kullanıcı sayısı" alanı ekle]
Context: [Telegram mesajında da görünsün]
You're the lead. Delegate reasoning to deep-reasoner, grunt work to fast-worker.
Run web-reviewer before finishing. Show me your plan first, then execute.
```

## Model seçimi

| Durum | Şef (`/model`) | Not |
|---|---|---|
| Normal | Fable 5 (`/effort` high) | Önerilen kurulum |
| Kalite öncelikli, bütçe sınırlı | Opus 5.5 | |
| Bütçe öncelikli | Sonnet 5.5 | Rutin işler için yeterli; Opus sadece deep-reasoner'da harcanır |

## Projeyi büyüttükçe

`CLAUDE.md` içindeki **Architecture map**, **Data model** ve **Known issues**
bölümlerini güncel tut (yeni function, yeni tablo/kolon, çözülen sorun).
En çok işe yarayan dosya budur.
