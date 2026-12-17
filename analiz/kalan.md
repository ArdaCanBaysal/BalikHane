# Kalan İş Denetimi: `DECISIONS.md` Maddeleri ve `REPORT.md` Açıkları

> **Kapsam:** Bu belge salt analizdir; hiçbir kod veya karar dosyasına dokunulmamış, hiçbir shell komutu çalıştırılmamıştır. Tüm bulgular mevcut kaynak kodun ve belgelerin (`DECISIONS.md`, `REPORT.md`, `README.md`, `analiz/T14.md`, `src/**`, `tools/denge-botu.ts`) doğrudan okunmasına dayanır.

---

## 1. Yönetici Özeti

1. **`DECISIONS.md` "Olsun" maddeleri (5 ana madde / 13 alt başlık):**
   - **Var:** 7 alt başlık (3D motor, 1./3. kişi kamera, low-poly stil, slot tabanlı köy/ray + sınıf bazlı NPC yükseltmesi, çekirdek av→soy→sat→geliştir döngüsü, çeşitli mini oyunlar, kontratlar).
   - **Kısmi:** 4 alt başlık (grafik kalitesi ve Gemini assetleri, olta sekmesi [yem eksik], gün-gece/hava [ses ve çevre canlılığı eksik], çift para birimi [Deniz İncisi yalnız Köy sv 8 göçünde ve HUD'da yok]).
   - **Yok / İhlal:** 2 kritik madde:
     - **Tüketilebilir yem (`DECISIONS.md:6`) → YOK:** Kodda yem envanteri, satın alma, kuşanma ve tüketim mekaniği hiç yok.
     - **Çevrimdışı kazanç en fazla %10 (`DECISIONS.md:7`) → YOK (İHLAL):** `src/data/balance.ts:152` `OFFLINE.eff = 0.5` (%50) ve `src/game/logic.ts:129` `Gece Vardiyası` yeteneğiyle `%90`'a kadar çıkıyor.
2. **`DECISIONS.md` "Olmasın" ve "Kısıtlar":** İhlal yok; yasaklı mekaniklerden hiçbiri koda eklenmemiş. `REPORT.md:28-30` onay listesindeki iki kapsam dışı madde görev yapılmamalıdır.
3. **`REPORT.md` açıkları:**
   - 8 görev hâlâ `[pending]`: eski **T9, T10, T11, T12, T13, T15, T17, T18** (`REPORT.md:19-26`).
   - Eski **T14** `[done]` görünse de (`REPORT.md:18`) yalnızca analiz yazılmış (`analiz/T14.md:3, 232`), `src/data/balance.ts` henüz değiştirilmemiştir; mevcut sayılarla ilk 30 dk'da bina açılmıyor, en uzun ölü bekleme **8.0 saat** ve 80.1 saatte Tersane/Tekne/Ray/Göç açılamıyor (`analiz/T14.md:12-14, 75`).
   - Kod okumasında 4 ek regresyon/hata saptandı: `kombo50` başarımının imkânsız olması (`World.ts:642` komboyu 20'de kesiyor vs `actions.ts:111`), teknede yakıt bitince tekrarlı toast hatası (`World.ts:757-758`), `ruzgarli` özelliğinin pazar yenilemesinde eksik kalması (`tick.ts:146` vs `logic.ts:43`) ve `shore4` aktarım erişimsizliği (`Panels.tsx:442, 457`).
4. **Eşleme:** Tüm `kısmi`/`yok` maddeleri, `REPORT.md` açıkları ve kod hataları bağımlılık sırasıyla **T2–T15** görevlerine bire bir eşlenmiştir (Bölüm 5).

---

## 2. `DECISIONS.md` "Olsun" Maddeleri Denetimi (`var` / `kısmi` / `yok`)

### 2.1 Özet Tablo (Her "Olsun" Maddesi ve Alt Kırılımları)

| # | `DECISIONS.md` "Olsun" Maddesi | Durum | Dosya:Satır Kanıtı (Mevcut & Eksik) | Eşlenen Görevler |
|---|---|---|---|---|
| **M1** | **3D, 1. ve 3. kişi, low-poly stil; grafik kalitesi yükseltilecek (Gemini assetleri)** (`DECISIONS.md:3`) | **kısmi** | Alt kırılımlar: M1a–M1c **var**, M1d **kısmi** | **T8, T9, T11, T12, T14** |
| M1a | └ 3D motor ve sahne | **var** | `src/three/World.ts:2-7, 129-166`, `src/three/scenery.ts:13-166, 271-460`, `src/three/fishMesh.ts:24-111` | — |
| M1b | └ 1. ve 3. kişi kamera | **var** | `src/game/ui.ts:19`, `src/three/World.ts:79, 89, 177-178, 258, 307-311, 839-841, 874-941`, `src/App.tsx:61` | — |
| M1c | └ Low-poly stil | **var** | `src/three/models.ts:68-71, 73-107, 138-191, 219-497`, `src/three/scenery.ts:81-83`, `src/three/fishMesh.ts:6-111` | — |
| M1d | └ Grafik kalitesi yükseltilecek (Gemini assetleri) | **kısmi** | **Var:** Işık/ACES/gölge/bloom (`World.ts:130-166, 958-1037`), su shader (`scenery.ts:53-121`), doku yükleyici (`textures.ts:7-208`; `scenery.ts:163, 231-243`; `models.ts:70, 329-486`). **Eksik:** Gemini UI ikon seti yok (`App.tsx:50-61`, `Panels.tsx:71-80, 391-394`, `balance.ts:60-71` ham emoji; `src/assets/icons` yok); `src/assets/` içindeki doku dosyalarının fallback'e düşüp düşmediği doğrulanmalı (`textures.ts:7-29, 171-188`); karakter/NPC/olta animasyonları basit sinüs (`World.ts:846-859`, `village.ts:195-224`); çevre canlılığı eksik (baca dumanı yok `models.ts:333`, sıçrayan balık ve rüzgârda ağaç salınımı yok); grafik kalite ayarı sayfa yeniliyor (`Panels.tsx:372`). | **T8, T9, T11, T12, T14** |
| **M2** | **Slot tabanlı geliştirmeler (köy, ray hattı dahil); NPC'ler sınıf olarak yükseltilir** (`DECISIONS.md:4`) | **var** | Alt kırılımlar: M2a–M2c **var** (yalnızca soyma makinesi 3D modeli sahnede eksik) | **T8** (3D makine görseli), **T3** (bina/ray dengesi) |
| M2a | └ Slot tabanlı köy binaları ve tezgâhlar | **var** | `src/data/balance.ts:53-73`, `src/three/layout.ts:67, 69-82`, `src/three/village.ts:78-110`, `src/three/models.ts:369-497`, `src/game/actions.ts:196-216`, `src/ui/Panels.tsx:117-131` | **T3** (maliyet dengesi) |
| M2b | └ Slot tabanlı ray hattı | **var** | `src/game/state.ts:45, 89`, `src/three/layout.ts:104-111`, `src/three/village.ts:112-130, 225-232`, `src/game/actions.ts:285-313`, `src/game/tick.ts:104-143`, `src/ui/Panels.tsx:208-257` *(not: soyma makinesi `tick.ts:119-143`'te var ama `village.ts`'de 3D modeli yok)* | **T3, T8** |
| M2c | └ NPC'ler sınıf olarak yükseltilir | **var** | `src/game/state.ts:37-43`, `src/game/logic.ts:98, 121-127`, `src/game/actions.ts:237-277`, `src/ui/Panels.tsx:133-195` (`Panels.tsx:149`: "Yükseltmeler sınıfın tamamına işler") | — |
| **M3** | **Akış: tut, soy ya da soyma, sat, köyü geliştir** (`DECISIONS.md:5`) | **var** *(tempo: kısmi)* | **Tut:** `World.ts:399-583`, `actions.ts:50-77`. **Soy ya da soyma:** çiğ satış (`actions.ts:115-133`, `Panels.tsx:413`) vs soyma ×2.5/×3 (`balance.ts:27`, `logic.ts:19`, `World.ts:586-700`, `actions.ts:98-108`, `tick.ts:25-30`). **Sat:** `actions.ts:115-133`, `logic.ts:43-49`, `tick.ts:145-155`, `Panels.tsx:405-437`, `App.tsx:16-20, 136-151`. **Köyü geliştir:** `actions.ts:209-234`, `village.ts:74-193`, `World.ts:703-715`. **Eksik:** `analiz/T14.md`'de saptanan erken/geç oyun tıkanmaları (`balance.ts:39-71`) henüz uygulanmadı; ilk 10 dk yönlendirme/ipucu zayıf (`App.tsx:71-80, 125-134`). | **T3, T7, T13** |
| **M4** | **Çeşitli mini oyunlar, olta sekmesi, tüketilebilir yem, gün-gece/hava, kontratlar, çift para birimi** (`DECISIONS.md:6`) | **kısmi** | Alt kırılımlar: 2 **var**, 3 **kısmi**, 1 **yok** (tüketilebilir yem) | **T4, T5, T6, T9, T10, T13** |
| M4a | └ Çeşitli mini oyunlar | **var** | `src/three/minigames.ts:20-39, 83-366` (`BarGame`, `TensionGame`, `RhythmGame`, `DashGame`, 3 aşamalı `BossGame`), `src/data/fish.ts:5, 26-82`, soyma kesim mini oyunu (`World.ts:610-634, 1116-1123`) | — |
| M4b | └ Olta sekmesi | **kısmi** | **Var:** `src/game/ui.ts:5`, `src/ui/Panels.tsx:66-93, 392` (olta, makara, misina, şans, kova, bölgeler). **Eksik:** Tüketilebilir yem seçimi/kuşanma alanı yok (`Panels.tsx:66-93`). | **T5** |
| M4c | └ Tüketilebilir yem | **yok** | **Kodda hiç yok.** `src/game/state.ts:28-63` yem envanteri/aktif yem yok; `src/data/balance.ts`'de yem tablosu yok (`balance.ts:104` `Uğurlu Yem` sadece kalıcı yetenek adı); `src/game/actions.ts`'de yem alma/kuşanma/tüketme yok; `src/three/World.ts:530` (`'yemi alıp gitti'`) yalnızca metin, stok eksiltmiyor. | **T4, T5** |
| M4d | └ Gün-gece / hava | **kısmi** | **Var:** `balance.ts:151` (`DAY_LENGTH`), `state.ts:50`, `tick.ts:166-167`, `ui.ts:7, 28-29`, `World.ts:66-68, 217-221, 407, 445, 456, 760-768, 958-1037, 1065-1067`, `App.tsx:38-39, 57, 66`. **Eksik:** `audio.ts:126-149` & `World.ts:1076` normal yağmur/sis ortam sesini ve hava/bölgeye uyarlanır müziği ayrı işlemiyor (yalnız `storm` kullanılıyor); rüzgârda çevre tepkisi ve gece feneri halesi/titremesi yok (`scenery.ts:311-315`, `models.ts:118-129`). | **T9, T10** |
| M4e | └ Kontratlar (Siparişler) | **var** *(erişim: kısmi)* | **Var:** `state.ts:18, 51, 94`, `tick.ts:65-78, 168-173`, `actions.ts:149-167`, `Panels.tsx:280-297`, `scenery.ts:304-310`, `World.ts:368`. **Eksik/İyileştirme:** Lonca (`vlvl: 4`, mevcut dengede `18.0 sa`, `analiz/T14.md:55`) kurulmadan açılmıyor; hazır kontrat için HUD rozeti yok (`App.tsx:49-62`). | **T3, T6, T13** |
| M4f | └ Çift para birimi | **kısmi** | **Var:** Sikke (`state.ts:30`, `App.tsx:50`) + Deniz İncisi (`state.ts:21`, `logic.ts:158`, `actions.ts:337-357`, `Panels.tsx:336-356`). **Eksik:** İkinci para birimi yalnız Köy sv 8 göçünde kazanılıyor (`balance.ts:77`, `actions.ts:347`; mevcut dengede 80 saatte ulaşılamıyor `analiz/T14.md:14, 75`); HUD'da inci göstergesi yok (`App.tsx:49-58`); göç öncesi inci kazanım/görünürlük döngüsü yok. | **T3, T6, T12, T13** |
| **M5** | **Çevrimdışı kazanç en fazla %10** (`DECISIONS.md:7`) | **yok (ihlal)** | `src/data/balance.ts:152` `OFFLINE = { baseHours: 4, eff: 0.5 }` (**%50**); `src/game/logic.ts:129` `offlineEff = OFFLINE.eff + tal(g, 'offline') * 0.1` (`balance.ts:105` `Gece Vardiyası` `max: 4` ile **%90**'a kadar çıkar); `src/game/store.ts:72` bunu doğrudan uygular; `src/ui/Panels.tsx:378` bu hatalı oranı gösterir. | **T2, T7** |

---

## 3. `DECISIONS.md` "Olmasın" ve "Kısıtlar" Uyum Kontrolü

| Kural (`DECISIONS.md`) | Durum | Kanıt |
|---|---|---|
| Tetris envanter olmamalı (`DECISIONS.md:9`) | **Uyumlu (yok)** | `src/game/state.ts:5` basit anahtar-adet haritası (`Stock = Record<string, number>`). |
| Bayatlama/çürüme olmamalı (`DECISIONS.md:9`) | **Uyumlu (yok)** | `src/game/state.ts`, `src/game/tick.ts` içinde bozulma/süre mekaniği yok. |
| Pişirme/tütsü/konserve olmamalı (`DECISIONS.md:9`) | **Uyumlu (yok)** | `src/game/state.ts:6` yalnız `'r' \| 's' \| 't'` (çiğ/soyulmuş/temiz soyulmuş). |
| Karmaşık üretim zinciri olmamalı (`DECISIONS.md:9`) | **Uyumlu (yok)** | Yalnız av → taşı → (soy) → sat ve 3 ham malzeme (`wood`, `stone`, `iron`, `state.ts:47`). |
| Komşuluk bonuslu kasaba olmamalı (`DECISIONS.md:10`) | **Uyumlu (yok)** | `src/three/layout.ts:69-82` ve `src/game/logic.ts` içinde komşuluk bonusu yok. |
| Yüzen üs olmamalı (`DECISIONS.md:10`) | **Uyumlu (yok)** | `src/three/World.ts:718-784` tekne yalnızca mobil av ve ambar aracı. |
| Sualtı şehri olmamalı (`DECISIONS.md:10`) | **Uyumlu (yok)** | `src/data/fish.ts:18-24` 5 bölge: İskele, Göl, Kayalık Koy, Açık Deniz, Derin Çukur. |
| Pasif tuzak/sepet olmamalı (`DECISIONS.md:10`) | **Uyumlu (yok)** | `src/game/tick.ts:85-101` yalnızca oyuncu oltası ve atanan NPC balıkçılar. |
| Ürün yönünü değiştiren öneriler onay listesine yazılır (`DECISIONS.md:12`) | **Uyumlu** | `REPORT.md:28-30` iki maddeyi kullanıcı onayına ayırmıştır (Bölüm 6'da korunmuştur). |

---

## 4. `REPORT.md` Açıkları ve Kod İncelemesinde Saptanan Ek Hatalar

### 4.1 `REPORT.md`'deki 8 `[pending]` Görev (`REPORT.md:19-26`)

| Eski `REPORT.md` Görevi | Durum / Kod Kanıtı | Yeni Eşleme |
|---|---|---|
| **T17** `[pending]` T1–T14 birikmiş build doğrulaması ve regresyon düzeltme (`REPORT.md:19`) | T6, T7, T8 sonrası birikmiş build henüz doğrulanmadı; ayrıca Bölüm 4.3'teki 4 kod hatası açık. | **T2** (ara) + **T15** (final) |
| **T18** `[pending]` T14 denge sonuçlarının ölçülerek doğrulanması (`REPORT.md:20`) | `analiz/T14.md:232` "sonra" çıktısı henüz üretilmedi; `balance.ts` değişmedi. | **T7** |
| **T13** `[pending]` Arayüz okunabilirliği ve etkileşim ipuçları (`REPORT.md:21`) | `App.tsx:49-80`, `Panels.tsx`, `styles.css` temel işlevsel düzeyde; bağlamsal ipuçları, rozetler ve görsel hiyerarşi eksik. | **T13** |
| **T9** `[pending]` Karakter, NPC ve olta animasyonları (`REPORT.md:22`) | `World.ts:846-859` ve `village.ts:195-224` basit sinüs salınımı; olta eğilmesi, savurma/çekme yaylanması, satıcı animasyonu yok. | **T8** |
| **T10** `[pending]` Çevre canlılığı: rüzgâr, martılar, sıçrayan balıklar, baca dumanı, gece fenerleri (`REPORT.md:23`) | Martılar (`scenery.ts:433-444`), balık gölgeleri (`scenery.ts:447-455`) ve çimen (`scenery.ts:178-189`) var; rüzgârda ağaç/bayrak, sıçrayan balık, baca dumanı (`models.ts:333`), fener halesi/titremesi eksik. | **T9** |
| **T15** `[pending]` Performans ve grafik kalite ayarı (`REPORT.md:24`) | `Panels.tsx:371-374` kalite değişiminde `window.location.reload()` çağırıyor; canlı ayar ve kare bütçesi optimizasyonu yok. | **T14** |
| **T11** `[pending]` Ortam sesleri ve uyarlanır müzik (`REPORT.md:25`) | `audio.ts:126-149` ve `World.ts:1076` normal yağmur/sis katmanlarını, bölge ve av gerilimine uyarlanır müziği desteklemiyor. | **T10** |
| **T12** `[pending]` Gemini ile arayüz ikon seti ve entegrasyonu (`REPORT.md:26`) | `src/assets/icons` yok; tüm HUD ve paneller (`App.tsx:50-61`, `Panels.tsx:71-80, 391-394`, `balance.ts:60-71`) Unicode emoji kullanıyor. | **T11** (üretim) + **T12** (entegrasyon) |

### 4.2 `REPORT.md`'de `[done]` İşaretli Ama Açığı Kalan Maddeler

1. **Eski T14 (`REPORT.md:18`) — Kod uygulanmamış:** `analiz/T14.md` kapsamlı sayı tablosunu hazırlamış (satır 251'de son madde kesik), fakat `src/data/balance.ts:32, 39-48, 60-71, 76, 87, 94-96, 105, 152` hâlâ eski değerlerde duruyor. → **T3** (ve %10 sınırı için **T2**).
2. **Eski T4/T5 (`REPORT.md:12-13`) — Doku eşleşme denetimi:** `src/three/textures.ts:7-29, 171-188` `../assets/**/*.{png,jpg,jpeg,webp}` glob'u eşleşmezse sessizce prosedürel `CanvasTexture` kullanıyor. `src/assets/` klasörü mevcut, ancak standart isimlerle (`terrain.png`, `pier.png`, `wall.png`, `roof.png`, `stone.png`) dosya görülmedi; ağaç gövdesi (`models.ts:71`), kaya (`models.ts:69`), tezgâh (`models.ts:249-256`) ve tekne (`models.ts:219-246`) henüz düz renkli. → **T9** ve **T15**'te doğrulanmalı.

### 4.3 Kod Okumasında Yakalanan Ek Regresyon / Hatalar

1. **İmkânsız Başarım (`kombo50`):** `src/data/balance.ts:138` ve `src/game/actions.ts:111` `n >= 50` kombo isterken `src/three/World.ts:642` `this.combo = Math.min(20, this.combo + 1)` ile komboyu 20'de kesiyor. → **T2**.
2. **Tekne Yakıt Bitti Toast Döngüsü:** `src/three/World.ts:757-758`'de yakıt 0 olunca `this.fuel = -1` atanıyor, ancak oyuncu hareket ettiğinde `Math.max(0, this.fuel - ...)` tekrar `0` döndürerek her hareket karesinde `'Yakıt bitti'` toast'ını yeniden tetikleme riski oluşturuyor. → **T2**.
3. **Pazar Bütçesi Yenileme Tutarsızlığı:** `src/game/logic.ts:43` `ruzgarli` kıyı özelliğinde bütçeyi `×0.8` düşürürken `src/game/tick.ts:146` yenilemede sabit `300 * Math.pow(5, g.build.pazar) / 60` kullanıyor (`marketBudget(g) / 60` olmalı). → **T2**.
4. **`shore4` Kasa Erişimsizliği:** `src/ui/Panels.tsx:442, 457` aktarım panelinde yalnızca `shore3` seçeneğini sunuyor; `shore4` (Derin Çukur liman kasası) UI'dan doğrudan seçilemiyor (halbuki `World.ts:1070` görsel dolulukta `shore[4]`'ü sayıyor). → **T13**.

---

## 5. Eksiklerin `T2–T15` Görev Planıyla Eşlenmesi

Aşağıdaki 14 görev (`T2–T15`), `DECISIONS.md` tüm `kısmi`/`yok` açıklarını ve `REPORT.md` tüm bekleyen işlerini bağımlılık sırasıyla kapatır:

| Görev | Başlık ve Kapsam | Kapattığı `DECISIONS.md` / `REPORT.md` Açıkları | Hedef Dosyalar |
|---|---|---|---|
| **T2** | **Çevrimdışı kazanç %10 üst sınırı ve kritik hata düzeltmeleri** — `OFFLINE.eff` ve `offlineEff(g)` için sert `%10` tavanı (`Gece Vardiyası` yeteneği dahil); `World.ts:642` kombo50 tavanı, `World.ts:758` yakıt toast döngüsü, `tick.ts:146` `marketBudget` tutarsızlığı ve ara build kontrolü. | `DECISIONS.md:7` (**yok/ihlal**), `REPORT.md:19` (eski T17 ara), Bölüm 4.3 hataları #1–#3 | `src/data/balance.ts`, `src/game/logic.ts`, `src/game/tick.ts`, `src/three/World.ts` |
| **T3** | **T14 ilerleme ve ilk 30 dakika denge sayılarının uygulanması** — `analiz/T14.md` Bölüm 4'teki sayısal düzenlemelerin (`FISHING`, `COST`, `BUILDINGS`, `VILLAGE_REP`, `BOAT`, `RAIL`) `balance.ts`'ye uygulanması. | `DECISIONS.md:5` (tempo), `REPORT.md:18` (eski T14 uygulanmamış kod) | `src/data/balance.ts` |
| **T4** | **Tüketilebilir yem veri modeli ve ekonomi kuralları** — Yem türleri tablosu (temel/iri/nadir/patron vb., fiyat ve ısırma/boy/şans etkileri), `Game` state'inde yem stoğu ve seçili yem, kayıt uyumluluğu (`store.ts`), satın alma/kuşanma/tüketme aksiyonları. | `DECISIONS.md:6` (**tüketilebilir yem: yok**) | `src/data/balance.ts`, `src/game/state.ts`, `src/game/logic.ts`, `src/game/actions.ts`, `src/game/store.ts` |
| **T5** | **Tüketilebilir yem 3D avlanma, Olta sekmesi ve Pazar entegrasyonu** — `World.ts` atış/ısırma/kaçırma sırasında aktif yem tüketimi ve bonus uygulaması; `Panels.tsx` Olta sekmesinde yem seçici ve Pazar'da yem satışı; `App.tsx` HUD'da aktif yem/adet göstergesi. | `DECISIONS.md:6` (**tüketilebilir yem: yok**, **olta sekmesi: kısmi**) | `src/three/World.ts`, `src/ui/Panels.tsx`, `src/App.tsx` |
| **T6** | **Çift para birimi (Deniz İncisi) görünürlüğü ve kontrat/patron akışı** — Üst HUD'da Deniz İncisi (`pearls`) göstergesi; bölge patronu ilk yakalama ve üst kademe kontratlardan erişilebilir inci kazanımı; göç öncesi de anlamlı çift para birimi geri bildirimi ve erken/orta oyun kontrat görünürlüğü. | `DECISIONS.md:6` (**çift para birimi: kısmi**, **kontratlar**) | `src/data/balance.ts`, `src/game/actions.ts`, `src/game/tick.ts`, `src/App.tsx`, `src/ui/Panels.tsx` |
| **T7** | **Denge sonuçlarının ölçülerek doğrulanması** — T2–T6 sonrası `npm run denge` gerçek çıktısıyla "önce/sonra" karşılaştırması: ilk 30 dk akışı, en uzun ölü bekleme (< 2–3 sa), Tersane/Tekne/Ray/Göç erişimi, yem ekonomisi ve `%10` çevrimdışı tavan testi. | `REPORT.md:20` (eski T18 `[pending]`), `DECISIONS.md:7` doğrulama | `analiz/denge-dogrulama.md` (ve gerekirse `tools/denge-botu.ts`) |
| **T8** | **Karakter, NPC ve olta animasyonları** — Olta esneme (rod bend) ve savurma/çekme yaylanması; oyuncu ve tüm NPC sınıfları (balıkçı, soyucu, hamal, satıcı, işçi) için akıcı duruş/çalışma animasyonları; balıkhanede soyma makinesi 3D modeli. | `REPORT.md:22` (eski T9 `[pending]`), `DECISIONS.md:3,4` | `src/three/World.ts`, `src/three/village.ts`, `src/three/models.ts` |
| **T9** | **Çevre canlılığı ve doku doğrulaması** — Rüzgârda ağaç/bayrak salınımı, su yüzeyinde sıçrayan balıklar, ev/bıçakçı bacalarından duman parçacıkları, gece feneri ışık halesi/titremesi, martı iyileştirmesi; `src/assets/` Gemini dokularının fallback'e düşmeden yüklendiğinin doğrulanması. | `REPORT.md:23` (eski T10 `[pending]`), `DECISIONS.md:3,6` | `src/three/scenery.ts`, `src/three/World.ts`, `src/three/models.ts`, `src/three/textures.ts` |
| **T10** | **Ortam sesleri ve uyarlanır müzik** — Yağmur (`rainAmt`), sis (`fogAmt`) ve rüzgâr ortam ses katmanları; gece-gündüz, bölge (iskele/göl/koy/açık deniz/derin çukur) ve çekme mini oyunu gerilimine göre uyarlanır müzik katmanları. | `REPORT.md:25` (eski T11 `[pending]`), `DECISIONS.md:6` | `src/audio.ts`, `src/three/World.ts` |
| **T11** | **Gemini ile arayüz ikon seti üretimi** — Sikke, deniz incisi, odun, taş, demir, olta, bıçak, kova, yem, köy, köylüler, ray, tekne, pano, defter, göç, ayarlar ve hava durumu için tutarlı stilize ikon setinin `src/assets/icons/` altına üretilmesi. | `REPORT.md:26` (eski T12 `[pending]` — Artist), `DECISIONS.md:3` | `src/assets/icons/*` |
| **T12** | **Üretilen arayüz ikonlarının HUD ve panellere entegrasyonu** — `src/ui/UiIcon.tsx` (veya benzeri) bileşeniyle `App.tsx`, `Panels.tsx` ve `balance.ts`'deki ham emojilerin üretilen ikonlarla değiştirilmesi; tek dosya bundle boyutunun kontrolü. | `REPORT.md:26` (eski T12 `[pending]` — Coder), `DECISIONS.md:3` | `src/ui/UiIcon.tsx`, `src/App.tsx`, `src/ui/Panels.tsx`, `src/styles.css` |
| **T13** | **Arayüz okunabilirliği ve etkileşim ipuçları** — Panel kontrastı/tipografisi, ilk 10 dk bağlamsal yönlendirme ipuçları, hazır kontrat / açılan bina / dolu kova bildirim rozetleri, `shore4` aktarım erişimi (`Panels.tsx:442`) ve mobil/dar ekran düzeni. | `REPORT.md:21` (eski T13 `[pending]`), Bölüm 4.3 hata #4 | `src/App.tsx`, `src/ui/Panels.tsx`, `src/styles.css`, `src/three/World.ts` |
| **T14** | **Performans optimizasyonu ve canlı grafik kalite ayarı** — `window.location.reload()` olmadan (`Panels.tsx:372`) canlı `Düşük/Orta/Yüksek` kalite geçişi (DPR, gölge haritası, bloom/composer, çimen/parçacık yoğunluğu) ve kare süresi/draw-call iyileştirmesi. | `REPORT.md:24` (eski T15 `[pending]`), `DECISIONS.md:3` | `src/three/World.ts`, `src/three/scenery.ts`, `src/ui/Panels.tsx` |
| **T15** | **Final birikmiş build doğrulaması, regresyon testi ve `DECISIONS.md` kabul denetimi** — `tsc --noEmit && vite build`, `npm run denge`, tek dosya çıktı (`dist/index.html`) kontrolü ve tüm `DECISIONS.md` "Olsun/Olmasın/Kısıtlar" maddelerinin son kontrolü. | `REPORT.md:19` (eski T17 `[pending]` kapanışı) | Doğrulama + gerekirse küçük regresyon düzeltmeleri |

---

## 6. Kullanıcı Onay Listesinde Korunan Kapsam Dışı Maddeler (`DECISIONS.md:12`)

Bu maddeler `DECISIONS.md:12` gereği T2–T15 görev listesine **alınmamıştır** (`REPORT.md:28-30` korunur):
1. Eski `src/minigames/`, `src/art/` dizinlerinin ve `GEMINI-PROMPTLARI.md` dosyasının silinmesi (`README.md:43` silinebilir dese de temizlik kararı kullanıcı onayında).
2. Prosedürel 3D balık ve karakter modellerinin (`src/three/fishMesh.ts`, `src/three/models.ts`) dış 3D model dosyalarıyla değiştirilmesi (mimari ve tek dosya boyutu açısından ürün yönü kararı).
