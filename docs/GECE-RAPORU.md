# Gece görevi raporu — 2026-12-19 (T20 güncellemesi)

Bu rapor `ardai-sonuclar/hedef.md` ve `docs/GECE-GOREVI.md` içindeki tüm G1–G8 maddelerinin güncel durumunu, yapılanları, nasıl denendiğini, denenemeyenleri, alınan kararları, yedek etiketlerini ve geri dönüş komutlarını özetler.

> Not: Bu görevde (T20) komut çalıştırma yasağı nedeniyle yerel shell, git veya tarayıcı komutu çalıştırılmadı. Aşağıdaki test sonuçları görev promptunda iletilen `ardai` son kontrol çıktısına ve kaynak kod incelemesine dayanır.

---

## G Maddeleri Özeti

| Madde | Başlık | Durum | Özet |
|---|---|---|---|
| G1 | Toplama mini oyunu (odun ve taş) | **Yapıldı (görsel doğrulama eksik)** | `1.17.0` ile kodlandı; tarayıcıda masaüstü/telefon görsel denemesi yapılmadı. |
| G2 | Göç ve pahalılanan seviyeler | **Yapıldı (hedef boşluk 63 dk)** | `1.19.0` ve `1.20.1` ile kodlandı; zorunlu denge kuralları geçti, henüz zorunlu olmayan HEDEF boşluğu 63 dk. |
| G3 | Ustabaşı: her istasyonda | **Yapıldı (canlı doğrulama eksik)** | `1.12.0` ve `src/game/foreman.ts` mevcut; tarayıcıda canlı istasyon/çok oyunculu testi yapılmadı. |
| G4 | İlk 10 dakika rehberi ve tanıtım pencereleri | **Yapıldı (canlı doğrulama eksik)** | `1.18.0` ile kodlandı; yeni/eski kayıt akışı tarayıcıda denenmedi. |
| G5 | FPS optimizasyonu | **Yapılmadı (yalnız ölçüm aracı var)** | `src/three/perfMonitor.ts` güncellendi; optimizasyonlar uygulanmadı ve önce/sonra ölçüm yapılmadı. |
| G6 | Ortak gemi (çok oyunculu) | **Yapıldı (çok oyunculu test eksik)** | `1.20.0` ile kodlandı; iki tarayıcı oturumuyla canlı test yapılmadı. |
| G7 | Gemi adı ekranı kapatıyor | **Yapıldı (görsel doğrulama eksik)** | `1.19.1` ile kodlandı; 1. ve 3. şahıs görsel denemesi yapılmadı. |
| G8 | Kişiselleştirme (Gardırop büyüsün) | **Yapıldı (görsel/MP test eksik)** | `src/data/cosmetics.ts` ve `src/three/wardrobeModels.ts` eklendi; önizleme ve MP görünürlük denenmedi. |

---

## Madde Madde Ayrıntılar

### G1. Toplama mini oyunu (odun ve taş)
- **Durum:** Yapıldı (kodlandı; görsel doğrulama eksik).
- **Yapılanlar:** `src/three/World.ts`, `src/three/playerCamera.ts`, `src/three/gather.ts`, `src/game/logic.ts`, `src/game/tick.ts`, `src/game/gatherYield.ts`, `src/data/balance.ts`, `src/ui/Panels.tsx`, `src/App.tsx` ve `src/changelog.ts` (`1.17.0`) güncellendi. E ile sabit kamera ve serbest imleçli toplama kipi, aynı anda 4 nokta, 80 ms tıklama aralığı, 4 isabet, E/Esc ile ilerlemeyi koruyan çıkış, panel açıkken sürelerin durması, ses/parçacık/sarsıntı/+1 geri bildirimi ve `GATHER.yieldTiers` (Alet 0→2, 3→4, 6→8, 9→16, 12→32, 15→64) eklendi.
- **Nasıl denendi:** `ardai` son kontrolünde `npm run server:test`, `npm run test:kayit` ve `npm run denge` zorunlu kuralları geçti.
- **Denenemeyenler:** Masaüstü ve telefon ekran boyutlarında canlı tarayıcı denemesi, dokunmatik tıklama rahatlığı, HUD çakışması ve `npm run toplama` çalıştırılmadı.

### G2. Göç ve pahalılanan seviyeler
- **Durum:** Yapıldı (zorunlu kurallar geçti; henüz zorunlu olmayan HEDEF satırında 63 dk boşluk var).
- **Yapılanlar:**
  - `src/data/balance.ts`: `MAX_LEVEL = 100` (Olta ve Bıçak tavanı 100'e çıktı), `MASTERY_MAX = 100` ve 4 ustalık (`value`, `worker`, `gather`, `market` — taban `6_000_000_000_000`, büyüme `1.05`), ayrıca `fisherMastery` ve `cleanerMastery` (`growth: 1.25`) tanımlandı.
  - `src/game/state.ts` ve `src/game/parse.ts`: `g.mastery` alanı `v: 2` kayıt biçiminde korunarak eklendi ve `MASTERY_MAX` ile sınırlandı.
  - `src/changelog.ts`: `1.19.0` ve `1.20.1` sürüm notları eklendi.
- **Nasıl denendi:** `ardai` son kontrol çıktısı:
  - `npm run denge`: Zorunlu denge kuralları tuttu. Göç kazancı: ilk tur `4.5 sa` / göç sonrası en iyi ikinci tur `1.4 sa` = `3.30 kat` (hedef `1.3`).
  - `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler / Açık kalanlar:**
  - `ardai` çıktısındaki `HEDEF (henüz zorunlu değil)` satırlarına göre `"göçsüz, işçiye bırakan"` profili `91.3 sa` anından sonra `60 dk` (sınır 60 dk), `"göçsüz, elle toplayan"` profili `21.4 sa` anından sonra `63 dk` (sınır 60 dk) alımsız kaldı.
  - Tarayıcıda büyük sayıların arayüz okunurluğu ve yüksek seviye mini oyun süreleri canlı oynanarak denenmedi.

### G3. Ustabaşı: Her istasyonda
- **Durum:** Yapıldı (kod mevcut; canlı oynanış doğrulaması eksik).
- **Yapılanlar:** `src/game/foreman.ts` (`FOREMAN_MULTIPLIER = 1.4`, `FOREMAN_WINDOW = 10`; `wood`, `stone`, `brick`, `cleaner`, `seller`, `porter`, `fisher-0..4`), `src/game/state.ts` (`workerAssist`) ve `src/App.tsx` (HUD'da `"Ustabaşı: <istasyon> +%40"` rozeti) uygulandı (`1.12.0`).
- **Nasıl denendi:** `ardai` son kontrolünde `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler:** Tarayıcıda her istasyonun aktif işte +%40 hızlanması, iş bitince 10 sn sürmesi, köylü üstü simge görünümü ve çok oyunculuda oyuncu başına istasyon hızlandırma denenmedi.

### G4. İlk 10 dakika rehberi ve tanıtım pencereleri
- **Durum:** Yapıldı (kodlandı; canlı kayıt akışı doğrulaması eksik).
- **Yapılanlar:** `src/game/guide.ts` (`GUIDE_STEPS` 9 sıralı adım; `guideIntros` tezgâh, binalar, köylüler, ustabaşı, yem, tekne, ray, makine, sipariş, kontrat, müze, göç, fırtına, altın ağaç), `src/game/parse.ts` (`guideStep`, `guideSeen`, `guideBase`), `src/App.tsx` ("Devam et" / "Rehberi atla", `pauseOverlay` ile girdi durdurma, ayarlarda yeniden gösterme kancası) ve `src/changelog.ts` (`1.18.0`) eklendi.
- **Nasıl denendi:** `ardai` son kontrolünde `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler:** Yeni kayıtla adım ilerleyişi, eski (balık tutmuş) kayıtla rehberin baştan açılmaması, hedef ok/işareti ve "Rehberi yeniden göster" düğmesi tarayıcıda denenmedi.

### G5. FPS optimizasyonu
- **Durum:** Yapılmadı (yalnız ölçüm göstergesi güncellendi).
- **Yapılanlar:** `src/three/perfMonitor.ts` (`?debug` ile FPS, kare başı CPU güncelleme/çizim süresi, draw call, üçgen, geometri, doku ve DPR) ile `tools/test-perf.ts` güncellendi; otomatik kalite düşürme kaldırıldı.
- **Nasıl denendi:** Komut çalıştırma yasağı nedeniyle hiçbir performans ölçümü yapılmadı.
- **Denenemeyenler / Yapılmayanlar:**
  - Köy, açık deniz, kalabalık köylü, gece ve fırtına sahnelerinde önce/sonra draw call, üçgen ve CPU süresi ölçülmedi; ekran görüntüsü karşılaştırması yapılmadı.
  - Instancing, `mergeStatic`, malzeme/geometri paylaşımı, görünmeyeni çizmeme, tahsissiz kare döngüsü, parçacık havuzu, seyrek uzak animasyon, gölge haritası zamanlaması, React HUD yeniden çizim kesintisi ve kaynak dispose optimizasyonları uygulanmadı.

### G6. Ortak gemi (çok oyunculu)
- **Durum:** Yapıldı (kodlandı; çok oyunculu tarayıcı testi yapılmadı).
- **Yapılanlar:** `1.20.0` ile çevrimiçi istemci sunucu tekne görüntülerini alıp gönderecek şekilde bağlandı: iskelede E ile binme, ilk yolcunun kaptan olması ve sürmesi, diğer yolcuların güvertede kapasiteye göre yerleşmesi, yumuşatılmış tekne konumuna göre yolcu konumu güncellemesi, hareketli gemide kaptan olmayanların balık tutmasının kapatılması.
- **Nasıl denendi:** `ardai` son kontrolünde `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler:** İki tarayıcı oturumuyla canlı çok oyunculu test (kaptan kopunca iskeleye dönüş, fırtına kuralının herkese uygulanması, güvertede titremesiz hareket, masaüstü/telefon görünümü) yapılmadı.

### G7. Gemi adı ekranı kapatıyor
- **Durum:** Yapıldı (kodlandı; görsel doğrulama eksik).
- **Yapılanlar:** `src/changelog.ts` (`1.19.1`) ile teknedeyken kendi teknenin ad etiketinin gizlenmesi ve kıyıdan yaklaşınca etiketin ekranı kaplayacak kadar büyümemesi eklendi.
- **Nasıl denendi:** `ardai` son kontrolünde `npm run server:test` geçti.
- **Denenemeyenler:** Tarayıcıda 1. ve 3. şahıs kamerada tekne içinden ve dışarıdan yaklaşma görsel olarak denenmedi.

### G8. Kişiselleştirme (Gardırop büyüsün)
- **Durum:** Yapıldı (kodlandı; arayüz ve çok oyunculu doğrulama eksik).
- **Yapılanlar:** `src/data/cosmetics.ts` ve `src/three/wardrobeModels.ts` içinde 8 üst, 5 alt, 4 ayakkabı, 8 aksesuar, 10 şapka, 10 olta görünümü, 5 balta/kazma görünümü, 4 yoldaş ve gemi boya/bayrak/burun süsü tanımlanıp low-poly 3B modelleri oluşturuldu; başlangıçta her kategoriden 2 parça `source: 'start'` ile açık geliyor. `src/game/state.ts` ve `src/game/parse.ts` içinde `meta.wardrobe` ve `meta.wardrobeEquipped` alanları eklendi ve eski kayıtlarla uyumlu hale getirildi.
- **Nasıl denendi:** `ardai` son kontrolünde `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler:** Gardırop kategorili arayüzü, dönen 3B önizleme, kilitli parça silüeti, çok oyunculuda diğer oyuncuların görünümü ve masaüstü/telefon ekran görüntüleri denenmedi. (Ayrıca `src/changelog.ts` içinde G8 için ayrı bir sürüm notu henüz bulunmuyor.)

---

## Kararlar

- **Dal ve yedek akışı:** Komut çalıştırma yasağı nedeniyle `gece-2026-12-19` dalı, `yedek-gece-baslangic` etiketi, `sqlite3 .backup` ve remote push işlemleri bu oturumda çalıştırılmadı; mevcut çalışma `otopilot` dalında tutuldu.
- **G2 seviye tavanı:** Hedefte "Olta ve bıçak 50'de kalır" ifadesi yer almasına rağmen `1.19.0` ile `MAX_LEVEL = 100` yapılarak olta, bıçak ve ilgili ustalıkların 100. seviyeye çıkması benimsendi; `1.20.1` ile 4 ustalık (`MASTERY_MAX = 100`) eklendi.
- **Doğrulama dürüstlüğü:** Yalnızca `ardai` çıktısında görülen `npm run server:test`, `npm run test:kayit` ve `npm run denge` sonuçları raporlandı; tarayıcı, ekran görüntüsü ve `npm run build` çıktıları görülmediği için doğrulanmış sayılmadı.
- **T21 (Elle toplama bonusları):**
  - `src/game/logic.ts` (`gatherClicks` = 4 isabet) ve `src/game/gatherYield.ts` (`GATHER.yieldTiers`: Alet 0/3/6/9/12/15 → 2/4/8/16/32/64, altın ×4) tablosu korundu.
  - Şapka `gather` pasifi (`hatPassive(g, 'gather')`, Madenci Başlığı +%3) ve `gather` yeteneği (`tal(g, 'gather')`, Usta Toplayıcı seviye başı +%8, en çok +%40) `src/game/logic.ts` içindeki `spotLife` formülünde elle toplama nokta ömrünü ölçülebilir biçimde uzatır; `src/data/balance.ts` açıklamaları bu etkiyle uyumludur.
  - `tasli` kıyı özelliği (`TRAITS`) 4 isabet kuralını bozmadan `src/game/gatherYield.ts` (`gatherYield(toolLevel, gold, kind, traitId)`) ve `src/three/gather.ts` üzerinden elle toplamada taş için tam sayılı ×2 ödül, odun için tam sayılı ÷2 (en az 1) ödül verecek şekilde geri getirildi; `src/data/balance.ts` (`TRAITS`) ve `src/ui/Panels.tsx` (`Bicak` sekmesi) açıklamaları bu etkiyle uyumlu hale getirildi.
  - İşçi/çevrimdışı üretimi (`src/game/tick.ts`) ve `tools/denge-oyuncu.ts` çağrıları 1/2 argümanlı `gatherYield(toolLevel, gold)` imzasını koruduğu için etkilenmedi.
  - Bu görevde de komut çalıştırma yasağı nedeniyle yerel build/test çalıştırılmadı; doğrulama `ardai` kontrolüne bırakıldı.

---

## Yedek Etiketleri ve Geri Dönüş Komutları

- **Oluşturulan/doğrulanan yedek etiketleri:** Bu oturumda komut çalıştırılamadığı için yeni yedek etiketi oluşturulmadı ve mevcut `yedek-*` etiketleri sorgulanamadı.
- **Hedeflenen başlangıç etiketi ve veritabanı yedeği (çalıştırılmadı):**
  - `git tag yedek-gece-baslangic && git push <forgejo-remote> yedek-gece-baslangic`
  - `sqlite3 ~/.local/share/balikhane-mp/balikhane.db ".backup ~/.local/share/balikhane-mp/balikhane-<YYYYMMDD-HHMMSS>.db"`
- **Geri dönüş komutları (referans, çalıştırılmadı):**
  - Mevcut yedek etiketlerini ve dal durumunu görmek: `git tag -l 'yedek-*' && git status --short --branch`
  - Son commit'i geri almak: `git revert HEAD`
  - Belirli bir görevin commit'ini geri almak: `git revert <commit-hash>`
  - Çalışma ağacındaki yalnız bu rapor dosyasını son commit haline döndürmek: `git checkout -- docs/GECE-RAPORU.md`
  - Bir yedek etiketine dönmek (yeni dal açarak): `git switch -c kurtarma yedek-gece-baslangic`
