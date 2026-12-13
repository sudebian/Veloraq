<p align="center"><img src="assets/logo.svg" width="72" alt="Veloraq logosu" /></p>

# Veloraq

Bilgisayarınızda metin düzenlemek, kod biçimlendirmek ve dosyalarla çalışmak için araçlar. Çevrimdışı çalışır, hesap gerektirmez. [English](README.md).

**0.1.0 sürümü geliştirme aşamasında.** Windows, web, CLI ve SDK derlemeleri hazır. macOS ve Linux sürümleri henüz test edilmedi. Mevcut özellikler ve eksikler [özellik tablosunda](docs/FEATURES.md), yapılan kontroller [test raporunda](docs/VERIFICATION.md) yer alıyor. Veloraq adı, isim ve marka araştırması tamamlanana kadar geçici olarak kullanılıyor.

## Temel özellikler

Metin temizleyebilir ve karşılaştırabilir; JSON, YAML, XML ve CSV verilerini dönüştürebilirsiniz. Kod araçları arasında JSON'dan TypeScript tipi üretme, JavaScript/TypeScript ve SQL biçimlendirme, SHA-256 özeti ve UUID oluşturma bulunur. URL, Base64, Unicode, HTML, renk, tarih, cron ve birim dönüşümleri de desteklenir. JWT içeriği çevrimdışı incelenir; imza ve talepler doğrulanmaz.

Komut menüsünden arama yapabilir, işlemleri favorilere ekleyebilir ve birden fazla işlemi iş akışı olarak kaydedebilirsiniz. Sık kullanılan metin ve kodlar da ayrıca saklanabilir. Arayüz Türkçe ve İngilizceyi, açık/koyu temayı ve sistem temasını destekler.

Pano geçmişi başlangıçta kapalıdır. Açıldığında içerikleri Panodan kaydet düğmesiyle kendiniz eklersiniz; pano arka planda izlenmez. İşlem geçmişinde içerik yerine yalnızca işlem adı, zamanı ve süresi tutulur.

Dosyaların SHA-256 özetini hesaplayabilir, görselleri boyutlandırıp PNG, JPEG veya WebP olarak kaydedebilir, QR kod oluşturup okuyabilirsiniz. Birden fazla dosya için yeni adları önizleyip kopyalarını indirebilirsiniz. Asıl dosyalar değiştirilmez. Görsel kaydında kamera ve konum gibi bilgilerin kaldırılması için onay istenir.

## Neden Veloraq?

Günlük işlerimi yaparken sürekli farklı web siteleri ve uygulamalar arasında geçiş yapmak yerine daha sade bir çözüm istedim.

Veloraq, bu küçük ama sık kullanılan işlemleri hızlı, gizlilik odaklı ve özelleştirilebilir tek bir çalışma alanında birleştirme fikrinden doğdu.


## Kurulum ve hızlı başlangıç

Node.js 24 ve pnpm 11.9.0 gerekir.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

`http://127.0.0.1:1420` adresini açın. Girdiyi yapıştırın, işlem seçin, sonucu önizleyin ve kopyalayın veya kaydedin. `Ctrl/⌘ K` komut menüsünü açar; `Ctrl/⌘ Enter` işlemi çalıştırır.

Masaüstü için Rust stable, Windows'ta MSVC Build Tools/WebView2; diğer platformlarda [Tauri önkoşulları](https://v2.tauri.app/start/prerequisites/) gerekir.

```sh
pnpm tauri dev
pnpm tauri build
```

Seçili metni kopyalayın, `Ctrl/⌘ Shift Space` ile komut menüsünü açın ve Yapıştır'a basın. Pencereyi kapattığınızda uygulama sistem tepsisinde çalışmaya devam eder. Yeniden açmak veya çıkmak için tepsi menüsünü kullanın.

## CLI ve SDK

```powershell
Get-Content input.json -Raw | pnpm cli json.format
pnpm cli json.typescript --file input.json --json
pnpm cli --workflow examples/json-to-typescript.json --file input.json
pnpm cli --list
```

CLI girdiyi dosyadan veya stdin'den okur, stdout'a yazar; dosya değiştirmez. Shell yönlendirmesi kullanırsanız hedef dosyanın üzerine yazma davranışı shell'e aittir. SDK örneği [examples/sdk.ts](examples/sdk.ts), API sözleşmesi [docs/API.md](docs/API.md) içindedir; HTTP sunucusu açılmaz.

## Eklenti geliştirme

[Örnek manifesti](plugins/clean-lines/manifest.json) Eklentiler ekranından yükleyin ve izni onaylayın. [Eklenti rehberi](docs/PLUGINS.md) ve [şema](sdk/plugin.schema.json) sürüm 1 sözleşmesini tanımlar. Eklentiler yalnızca yerleşik metin işlemlerini birleştirir; dosya, ağ ve sistem komutu erişimi yoktur.

## Kalite, platformlar ve mimari

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
cargo test --locked --manifest-path src-tauri/Cargo.toml
```

Windows derlemesi test edildi; macOS ve Linux kontrolleri bekliyor. İşletim sistemine göre değişen davranışlar [platform notlarında](docs/PLATFORMS.md) açıklanıyor. İşlem motoru TypeScript ile yazıldı. Masaüstü işlemleri ve SQLite kayıtları Rust tarafında yönetiliyor. Uzun işlemler ayrı bir worker'da çalışıyor ve iptal edilebiliyor.

## Ekran görüntüleri

![Türkçe arayüzde JSON biçimlendirme](docs/screenshots/workspace-tr.png)

[Açık tema](docs/screenshots/workspace-light.png) · [İş akışı düzenleyicisi](docs/screenshots/workflows.png) · [Dar ekran görünümü](docs/screenshots/workspace-mobile.png)

## Gizlilik, katkı ve lisans

Kaydettiğiniz pano içerikleri ve kod parçacıkları cihazda şifrelenmeden tutulur. Parola ve anahtarları tanımaya çalışan kontroller her hassas bilgiyi yakalayamaz; bu tür içerikleri kaydetmeyin. Kullanım verileri toplanmaz. Bu sürüm harici servislere bağlanmaz.

[Mimari](ARCHITECTURE.md) · [Gizlilik](PRIVACY.md) · [Güvenlik](SECURITY.md) · [Katkı](CONTRIBUTING.md) · [Yol haritası](ROADMAP.md) · [Sürüm rehberi](docs/RELEASING.md) · [Destek](SUPPORT.md)

[MIT lisansı](LICENSE), telif hakkı © 2026 sudebian. Bağımlılıkların lisansları ve telif bildirimleri [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) dosyasındadır.
