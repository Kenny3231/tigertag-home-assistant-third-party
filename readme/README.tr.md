[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Web sitesi](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=tr)**

# tigertag-home-assistant-third-party — Home Assistant entegrasyonu

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Uyarı**: Bu entegrasyon, TigerTag Project ile **bağlantısı olmayan, resmi olmayan** bir topluluk projesidir. TigerTag'in herkese açık API'sini kullanır ve TigerTag Project tarafından onaylanmaz, desteklenmez veya bakımı yapılmaz.

---

## Hakkında

Bu Home Assistant entegrasyonu, [TigerTag](https://tigertag.io) filament makarası envanterinizi doğrudan Home Assistant ile eşitlemenizi sağlar.

İçeriği:
- Her makara için bir **HA entegrasyonu** (sensörler, number varlıkları)
- Stoğunuzu görsel olarak yönetmek için **özel bir Lovelace kartı** (`tigertag-card`)

---

## Özellikler

- 📦 **Eşitlenen envanter** — tüm TigerTag makaralarınız HA'da, canlı olarak güncellenir (yalnızca canlı bağlantı kesilirse tam yenileme + elle yenileme düğmesi)
- ⚖️ **Ağırlık değiştirme** — kalan ağırlığı doğrudan karttan veya bir HA hizmetiyle değiştirin
- 🔗 **Twin Tag** — 2 RFID çipli makaraların otomatik tekilleştirilmesi, raf/ağırlık her iki UID'ye de aktarılır
- 🖼️ **Ürün görselleri** — TigerTag+ için resmi fotoğraf, klasik TigerTag için dinamik renkli SVG
- 🗄️ **Depolama rafları** — her makarayı bir rafa, bir kata (A, B, C…) ve bir konuma (1, 2, 3…) atayın
- 🏭 **Bambu Lab entegrasyonu** — filament yapılandırmasını yazıcınızın AMS'ine gönderme; yalnızca uyumlu yazıcılarda sunulan özel Bambu Studio profilleriniz de dahil
- 🧱 **Raf görünümü** — görsel raflar ve AMS, sürükle bırak, kilitlenebilir yuvalar, uyarılı sıcaklık / nem sensörleri
- 🔄 **Paylaşılan ayarlar** — Raf görünümünün düzeni Home Assistant'a kaydedilir ve tüm cihazlarınızda aynıdır
- 🏆 **Sosyal bölüm (isteğe bağlı)** — görevler, TigerSquad, kupalar, arkadaşlar
- 🧊 **3D atölye (beta)** — Kenar çubuğuna raflarınızın, makaralarınızın ve yazıcılarınızın 3B görünümünü ekler.
- 📊 **İstatistik sensörü** — makara sayısı, toplam ağırlık, düşük stok, AMS'teki makaralar, raf ızgarası
- 🌡️ **Baskı parametreleri** — nozul/tabla sıcaklıkları ve kurutma, öznitelik olarak sunulur
- 🗑️ **Otomatik temizlik** — TigerTag uygulamasında silinen makaralar HA'dan kaybolur
- 🌍 **Çeviriler** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **v3 güvenliği** — parola asla saklanmaz, atomik ve doğrulanmış Firestore yazmaları

---

## Gereksinimler

- Home Assistant 2024.1 veya üzeri
- TigerTag hesabı
- Kurulu [HACS](https://hacs.xyz)

### İsteğe bağlı
- Bambu Lab AMS'e gönderim için [ha-bambulab](https://github.com/greghesp/ha-bambulab) entegrasyonu

---

## HACS ile kurulum

### Önerilen yöntem (HACS)

1. Home Assistant'ta HACS'i açın
2. ⋮ menüsüne tıklayın → **Özel depolar**
3. URL'yi ekleyin: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Kategori: **Entegrasyon**
5. **TigerTag** → **İndir** öğesine tıklayın
6. Home Assistant'ı yeniden başlatın

### Elle kurulum

1. `custom_components/tigertag/` klasörünü `config/custom_components/` klasörünüze kopyalayın
2. Home Assistant'ı yeniden başlatın

---

## Yapılandırma

### 1. Entegrasyonu ekleyin

**Ayarlar → Cihazlar ve hizmetler → Entegrasyon ekle → TigerTag**

Kimlik doğrulama modunuzu seçin:

#### E-posta / parola modu
TigerTag e-posta adresinizi ve parolanızı girin. Parola **yalnızca** bir Firebase oturum belirteci
almak için kullanılır: Home Assistant'a **asla kaydedilmez** (v3'ten beri).
Oturumun süresi dolarsa Home Assistant “Yeniden kimlik doğrulama gerekli” bildirimi gösterir.

#### Belirteç modu
GitHub'da bulunan [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) uygulamasıyla (kaynak: [tools/tigertag-token](../tools/tigertag-token)) elde edilen Firebase refresh token'ı yapıştırın. Bu modda e-posta adresi isteğe bağlıdır.

### 2. Seçenekler

**Ayarlar → Cihazlar ve hizmetler → TigerTag → Yapılandır**:

| Seçenek | Varsayılan | Açıklama |
|---------|------------|----------|
| Yenileme aralığı | 5 dk | Yalnızca canlı bağlantı kesildiğinde kullanılır: aksi halde hiçbir şey yeniden okunmaz. En az 5 dk (Firestore yükünü sınırlamak için TigerTag önerisi) |
| Düşük stok eşiği | 250 g | İstatistik sensörü ve kartlar tarafından kullanılır |
| Sosyal ve oyunlaştırma özelliklerini etkinleştir | devre dışı | Görevler, TigerSquad, XP, çipler, destek, kupalar, arkadaşlar, bildirimler (“TigerTag Social” cihazı) |
| 3D atölyeyi kenar çubuğunda göster (beta) | etkin | Kenar çubuğuna raflarınızın, makaralarınızın ve yazıcılarınızın 3B görünümünü ekler. Beta özelliği: buradan istediğiniz zaman kapatabilirsiniz. Bir panoda göstermek için `/tigertag_3d/index.html` URL'siyle bir web sayfası (`iframe`) kartı kullanın. |

### 3. Lovelace kaynaklarını ekleyin (yalnızca YAML modu)

Dosyalar doğrudan entegrasyon tarafından sunulur. **YAML modunda** `configuration.yaml` dosyasına ekleyin:

```yaml
lovelace:
  resources:
    - url: /local/tigertag-card.js
      type: module
    - url: /local/tigertag-nfc-card.js
      type: module
    - url: /local/tigertag-quests-card.js
      type: module
    - url: /local/tigertag-trophies-card.js
      type: module
    - url: /local/tigertag-social-card.js
      type: module
    - url: /local/tigertag-squad-card.js
      type: module
    - url: /local/tigertag-stock-card.js
      type: module
```

**UI modunda** kaynak otomatik olarak kaydedilir.

### 4. Kartları panoya ekleyin

| Kart | İçerik |
|------|--------|
| `custom:tigertag-card` | Envanter: ızgara, tablo, raflar ve AMS |
| `custom:tigertag-nfc-card` | NFC ile taranan makara |
| `custom:tigertag-quests-card` | Günlük görevler (sosyal seçenek) |
| `custom:tigertag-trophies-card` | Kupa albümü (sosyal seçenek) |
| `custom:tigertag-social-card` | Profil, arkadaşlar, istekler, bildirimler (sosyal seçenek) |
| `custom:tigertag-squad-card` | TigerSquad rozeti (sosyal seçenek) |
| `custom:tigertag-stock-card` | Alışveriş ve stok: stok değeri, yeniden sipariş listesi, sepet, listeler, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Mobil bölüm şimdilik gizli
## TigerHome NFC mobil uygulaması (Android)

TigerHome NFC Flutter uygulaması (≥ 1.6.0) özel bir yerel depoda geliştirilmektedir.

1. TigerHome NFC 1.6.0 APK'sını telefona kurun.
2. Home Assistant'ta TigerTag kartını açın → **QR** düğmesi (veya *TigerHome NFC* paneli), telefona bir ad verin → **Eşleştirme QR'ı oluştur**.
3. Uygulamada: **Yapılandırma → QR tara** (veya elle kod). Hepsi bu.

Sonrasında: telefonu bir makaranın üzerine koyun → kaydı açılır (ağırlık, konum, sıcaklıklar, HueForge TD,
çevrimdışı çözülen çip içeriği) ve seçenek etkinse Home Assistant'ın TigerTag kartı aynı makarayı gösterir.

### Güvenlik modeli

| Önce (v1/v2) | Şimdi (v3) |
|--------------|------------|
| Karta girilen, tarayıcının `localStorage`'ında saklanan ve **QR'a düz metin olarak** konan *uzun ömürlü* HA belirteci (eve **tam yönetici** erişimi) | QR, **10 dk geçerli tek kullanımlık bir kod** içerir; uygulama bunu bir **cihaz belirteciyle** değiştirir |
| Belirteç Android tercihlerinde düz metin olarak saklanıyordu | Belirteç **Android Keystore**'da (EncryptedSharedPreferences), Android yedeklemeleri devre dışı |
| Belirteç tüm Home Assistant API'sini açıyordu | Belirteç **yalnızca** `/api/tigertag/mobile/*` yolunu açar: envanter, tarama, ağırlık — başka hiçbir şey |
| İptal yoktu | Cihaz listesi + kartta / panelde **iptal** |
| QR kitaplığı harici bir CDN'den yükleniyordu | Home Assistant tarafından sunulan gömülü QR kitaplığı |
| — | Home Assistant belirtecin yalnızca **SHA-256** özetini saklar; kaba kuvvet koruması (429) + HA'nın yerleşik IP engellemesi |
| — | Uygulama, belirteci **yerel ağ dışında HTTP** ile göndermeyi reddeder (uzaktan erişimde HTTPS zorunlu) |

Sunulan API (kimlik doğrulama `Authorization: Bearer ttm1.<id>.<secret>`):

| Yöntem | Yol | Görev |
|--------|-----|-------|
| POST | `/api/tigertag/mobile/pair` | eşleştirme kodunun değişimi (belirteçsiz) |
| GET / DELETE | `/api/tigertag/mobile/device` | durum / uygulama tarafından eşleştirmeyi kaldırma |
| GET | `/api/tigertag/mobile/inventory` | makara listesi (twin'ler tekilleştirilmiş) |
| GET | `/api/tigertag/mobile/spool/{uid}` | bir makaranın kaydı |
| POST | `/api/tigertag/mobile/scan` | NFC taraması (kaydı HA'da açar, çip etiketlerini çözer) |
| POST | `/api/tigertag/mobile/weight` | ağırlık güncelleme (twin dahil) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | `/api/states` yolunun süzülmüş karşılığı: **yalnızca** `sensor.tigertag_*` ve Bambu AMS yuvaları |
| POST | `/api/tigertag/mobile/services/{service}` | yalnızca TigerTag hizmetleri (ağırlık, dara, raf, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | bir makara + bir AMS yuvası için Bambu filament profilleri |

---

-->

## Oluşturulan varlıklar

Her TigerTag makarası için:

| Varlık | Tür | Açıklama |
|--------|-----|----------|
| `sensor.tigertag_{uid}` | Sensor | Kullanılabilir ağırlık + tüm öznitelikler |
| `number.tigertag_{uid}` | Number | Değiştirilebilir ağırlık |

### Genel sensör

| Varlık | Açıklama |
|--------|----------|
| `sensor.tigertag_statistiques` | Genel istatistikler + raf verileri |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Stok yenileme ve stok değeri |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Listeler, sepet, favoriler, TigerScale (şimdilik okunmuyor) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Sosyal seçenek |

Otomasyonlarınız için olaylar (sosyal seçenek): `tigertag_new_trophy`, `tigertag_friend_request`.

### Makara sensörünün öznitelikleri

| Öznitelik | Açıklama |
|-----------|----------|
| `uid` | RFID çipinin benzersiz kimliği |
| `brand` | Marka |
| `material` | Malzeme (PLA, PETG, ABS…) |
| `color_name` | Renk adı |
| `color_hex` | Onaltılık renk (#rrggbb) |
| `img_url` | Ürün görselinin URL'si (TigerTag+) |
| `nozzle_temp_min/max` | Önerilen nozul sıcaklıkları |
| `bed_temp_min/max` | Önerilen tabla sıcaklıkları |
| `dry_temp` | Kurutma sıcaklığı |
| `dry_time_hours` | Kurutma süresi |
| `ams_location` | Bambu Lab AMS yuvası (ör. `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Rafın Firestore kimliği |
| `rack_level` | Raftaki kat (0'dan başlayan dizin, kartta A/B/C olarak gösterilir) |
| `rack_position` | Kattaki konum (0'dan başlayan dizin, kartta 1/2/3 olarak gösterilir) |
| `has_twin` | Makarada 2 RFID çipi varsa `true` |
| `twin_uid` | İkiz çipin UID'si |
| `is_plus` | TigerTag+ / TigerData+ ise `true` |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (resmi terminoloji) |
| `td` | HueForge Transmission Distance |
| `message` / `emoji` | Çipteki serbest mesaj |
| `low_stock` | Yapılandırılan eşiğin altında `true` |
| `container_weight` | Resmi dara (g) |
| `link_msds/tds/rohs/reach` | Teknik belgelere bağlantılar |

### İstatistik sensörünün öznitelikleri

| Öznitelik | Açıklama |
|-----------|----------|
| `count_unique` | Benzersiz makara sayısı |
| `total_weight_kg` | Toplam stok ağırlığı (kg) |
| `count_low_stock` | Düşük stok eşiğinin altındaki makaralar (seçenek, varsayılan 250 g) |
| `low_stock_uids` | Düşük stoktaki UID listesi (otomasyonlar için pratik) |
| `count_digital` | TigerData makaraları (çipsiz) |
| `racks` | Her makaranın konumuyla tam raf ızgarası |
| `ui_settings` | Raf görünümünün paylaşılan tercihleri |
| `live` | TigerTag değişiklikleri canlı geldiğinde `true` |

---

## Kullanılabilir hizmetler

### `tigertag.update_spool_weight`
Bir makaranın ağırlığını günceller. Twin Tag'leri otomatik olarak yönetir.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # dara kart tarafından zaten düşüldü
```

### `tigertag.set_spool_rack`
Bir makarayı bir rafa, kata ve konuma atar. Twin Tag'e otomatik olarak aktarılır. Çakışma durumunda yuvadaki önceki makarayı çıkarır.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = A katı
  position: 2   # 0'dan başlar
```

Bir makarayı raftan çıkarmak için:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Filament yapılandırmasını bir Bambu Lab AMS yuvasına gönderir. Makarayı rafından otomatik olarak çıkarır. Yuva boşsa, ayarlar yazıcı makarayı algıladığı anda gönderilir.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Bir makarayı Tiger Studio'da tanımlı herhangi bir yazıcının yuvasına yükler (tüm markalar). Makarayı rafından otomatik olarak çıkarır; değiştirilen makara, yeri boşsa rafına geri döner. Kimlikler `sensor.tigertag_statistiques` varlığının `studio_printers` özniteliğindedir.

```yaml
service: tigertag.set_printer_slot
data:
  uid: "1D01FDF60D1080"
  brand: "creality"
  printer_id: "YOUR_PRINTER_ID"
  unit_id: "cfs_0"
  slot_index: 0   # 0-based
```

### `tigertag.set_spool_tare`
Özel bir dara tanımlar (resmi olmayan masterspool).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Bir makaranın gövdesini (Masterspool) değiştirir; dara da buna uyar. Alanlar: `uid`, `container_id` (liste, `sensor.tigertag_statistiques` varlığının `containers` özniteliğindedir).

### `tigertag.toggle_rack_slot_lock`
Bir yuvayı kilitler veya kilidini açar. Alanlar: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (isteğe bağlı, 0 = ön).

### `tigertag.fetch_bambu_profiles`
Bambu Lab yazıcının bir makara için sunduğu filament profillerini alır. Alanlar: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Bambu Studio'daki özel filamentleri içe aktarır (kart tarafından kullanılır) ve daha önce içe aktarılanların yerine geçer. Alan: `profiles` (Bambu Studio `user` klasöründeki `.json` dosyalarının içeriği).

### `tigertag.save_ui_settings`
Raf görünümü tercihlerini kaydeder (kart tarafından kullanılır). İsteğe bağlı alanlar: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` veya `photo`).

### `tigertag.refresh`
Envanterin hemen yenilenmesini zorlar.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Bir makaranın kaydını TigerTag kartlarında açar (`tigertag_nfc_scan` olayı). Home Assistant yardımcı
uygulamasının okuduğu bir NFC etiketiyle kullanışlıdır.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> v3'ten itibaren tüm hizmetler hatayı yok saymak yerine **açıkça başarısız olur** (bilinmeyen UID, kilitli yuva, sınır dışı raf,
> reddedilen Firestore yazması…): kart bir mesaj gösterir.

---

## Önemli iş kuralları

- **Raf ↔ AMS birbirini dışlar**: raf atamak AMS yuvasını siler, tersi de geçerlidir
- **Yuva başına tek makara**: dolu bir yuvaya makara atamak mevcut makarayı otomatik olarak çıkarır
- **Firebase önceliklidir**: eşitleme bozulursa bir sonraki yenilemede her zaman Firestore verileri geçerlidir
- **Twin Tag**: tüm raf ve ağırlık işlemleri **tek bir atomik Firestore commit'i** ile her iki UID'ye aktarılır
- **Kilitli yuvalar**: Tiger Studio Manager'da tanımlanan `lockedSlots` dikkate alınır
- **Asla oluşturmaz**: var olmayan bir makaraya yazma reddedilir (`currentDocument.exists`)

---

## Otomasyon örnekleri

### Düşük stok uyarısı
```yaml
automation:
  trigger:
    platform: numeric_state
    entity_id: sensor.tigertag_statistiques
    attribute: count_low_stock
    above: 0
  action:
    service: notify.mobile_app
    data:
      message: "{{ state_attr('sensor.tigertag_statistiques', 'count_low_stock') }} bobine(s) en stock faible !"
```

---

## Lovelace kartı — tigertag-card

Kart, kurulumdan sonra otomatik olarak kullanılabilir.

### Kartın özellikleri
- Üç görünüm: ızgara (ürün görseli veya renkli SVG), tablo (konum, renk, güncelleme tarihi) ve raflar
- Renge göre süzme, Refill / TD / Favoriler rozetleri, NFC taramasından sonra otomatik açılma
- Makara ayrıntıları yan panelde veya ortalanmış pencerede, hızlı ağırlık düğmeleriyle
- Marka, malzeme, renk, UID'ye göre arama
- Rafa, AMS'e, düşük stoğa göre filtreler
- Tüm ayrıntılar, ağırlık değiştirme ve konum yönetimi içeren yan panel
- Kata (A/B/C) ve konuma (1/2/3…) göre 🟢 boş / 🔴 dolu göstergeli raf seçimi
- Bambu Lab yazıcılarının ve AMS tepsilerinin otomatik algılanması
- Twin Tag'lerin otomatik tekilleştirilmesi
- Görüntünün yalnızca değişen kısımlarının güncellenmesi (üzerine gelince titreme olmaz)

### Raf görünümü
- **🎨 Gösterge** veya **🖼️ Fotoğraflar** modları, 3D basamaklı katlar, Bambu Lab yazıcılarının AMS / EXT. yuvaları (bir makara bırakmak filament profili seçimini açar)
- **⚙️ Seçenekler** menüsü: stil, “Yerleştirilmemiş” alanının konumu (üst, alt, sol, sağ), gösterilen istatistikler, gizli raflar, yuva kilitleme
- **Raf yönetimi**: mıknatıslı taşıma, çakışmasız otomatik yerleştirme, raf ve yazıcı başına renk
- **Sensörler ve eşikler**: raf, satır, derinlik, yazıcı veya AMS başına sıcaklık ve nem, Uyarı / Alarm eşikleri ve görsel efektler
- Bu ayarlar Home Assistant'a kaydedilir ve tarayıcılar arasında paylaşılır; Home Assistant'ta henüz ayar yoksa bir tarayıcıdakiler otomatik olarak devralınır

### YAML yapılandırması
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (varsayılan), table veya racks
panel_mode: drawer      # drawer (yan panel) veya modal (ortalanmış pencere)
nfc_selection: true     # NFC taramasından sonra kaydı açar
default_tab: info       # info, weight veya location
tabs:
  info: true
  weight: true
  location: true
```

---

## Hata ayıklama

`configuration.yaml` dosyasında ayrıntılı günlükleri etkinleştirin:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Katkıda bulunma

Katkılar memnuniyetle karşılanır! Bir issue veya pull request açmaktan çekinmeyin.

### Proje yapısı

```
custom_components/tigertag/
├── __init__.py          # Setup, v3 geçişi, ön yüz dosyaları
├── api.py               # Firebase REST istemcisi (kimlik doğrulama, sayfalanmış Firestore, atomik commit'ler)
├── services.py          # HA hizmetleri (doğrulama, açık hatalar)
├── diagnostics.py       # Tanılama (hassas veriler maskelenir)
├── bambu.py             # TigerTag → Bambu Lab AMS protokolü çevirisi
├── config_flow.py       # HA yapılandırma arayüzü (email/password veya token)
├── const.py             # Sabitler
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Ortak işlevler
├── number.py            # Değiştirilebilir ağırlık varlıkları
├── sensor.py            # Sensör varlıkları + istatistikler
├── storage.py           # Yerel kalıcılık (AMS yuvaları, profiller, referanslar)
├── tigertag-card.js     # Özel Lovelace kartı
├── tigertag-nfc-card.js # “NFC tarayıcı” kartı
├── services.yaml        # Hizmet bildirimleri
├── manifest.json        # HACS manifesti
└── translations/        # FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans çevirileri
    ├── fr.json
    ├── en.json
    ├── de.json
    ├── es.json
    ├── it.json
    ├── nl.json
    ├── pl.json
    ├── pt.json
    ├── pt-BR.json
    ├── ru.json
    ├── tr.json
    └── zh-Hans.json
```

### Testler

```bash
pip install pytest-homeassistant-custom-component
pytest            # geçiş, config flow, hizmetler, güvenlik
```

---

## Lisans

Bu proje **MIT** lisansı altındadır. Bkz. [LICENSE](../LICENSE).

---

## Sorumluluk reddi

Bu proje **bağımsızdır ve** TigerTag Project ile **bağlantılı değildir**. TigerTag, TigerTag+ ve TigerTag Studio markaları ilgili sahiplerinin mülkiyetindedir. Bu entegrasyonun kullanımı kullanıcının kendi sorumluluğundadır. Yazar, veri kaybı veya arıza durumunda hiçbir sorumluluk kabul etmez.

Bu entegrasyon TigerTag'in herkese açık API'sini kullanır. Çalışması, önceden haber verilmeden yapılan API değişikliklerinden etkilenebilir.

---

## Teşekkürler

- Filament yönetim sistemi için [TigerTag Project](https://tigertag.io)
- Bambu Lab entegrasyonu için [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab)
- Home Assistant topluluğu
