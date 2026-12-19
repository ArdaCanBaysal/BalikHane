# Gece görevi raporu — 2026-12-19 (T23 güncellemesi)

Bu rapor `ardai-sonuclar/hedef.md` ve `docs/GECE-GOREVI.md` içindeki G1–G8 maddelerinin, T21 (elle toplama bonusları) ile `1.20.2` ustalık boşluk ayarının güncel kaynak kod (`CURRENT_VERSION = 1.20.2`) ve son `ardai` kontrol çıktısına göre durumunu özetler.

**Genel durum: Bitti DEĞİL.** G5 uygulanmadı; G2 ve G8'de koddaki açık eksikler bulunuyor; tarayıcıda (masaüstü ve telefon), ekran görüntüsüyle ve iki canlı tarayıcı oturumuyla hiçbir doğrulama yapılmadı; `npm run build`, git yedek etiketleri, `gece-2026-12-19` dalı ve SQLite yedeği komut çalıştırma yasağı nedeniyle doğrulanamadı.

> Not: Bu görevde (T23) komut çalıştırma yasağı nedeniyle yerel shell, git, build, denge botu veya tarayıcı komutu çalıştırılmadı. Aşağıdaki tüm bulgular kaynak kodun doğrudan okunmasına ve görev promptunda iletilen son `ardai` kontrol çıktısına dayanır. Denenmemiş hiçbir davranış "çalışıyor" olarak işaretlenmemiştir.

---

## Son Kontrol Çıktısı (`ardai`)

- **`npm run denge`:**
  - `✓ Zorunlu denge kuralları tuttu.`
  - Göç kazancı (`%80` ilerlemeye): `ilk tur 4.5 sa / göç sonrası en iyi ikinci tur 1.4 sa = 3.21 kat` (hedef `1.3`).
  - Görünür son profil (40 saatte bir göç):
    - 2. tur hedefleri: `%50 → 1.0 sa · %65 → 1.2 sa · %80 → 1.4 sa · %90 → 3.0 sa`
    - 3. tur hedefleri: `%50 → 1.1 sa · %65 → 1.2 sa · %80 → 1.4 sa · %90 → 3.0 sa`
    - Göçler: `40.0 sa (+128 inci), 80.4 sa (+136 inci)`
  - `tools/denge-botu.ts` çıktısında `HEDEF (henüz zorunlu değil):` bloğu `✓ Zorunlu denge kuralları tuttu.` satırından hemen önce basılır; son çıktıda bu blok görünmemektedir (T20'deki 60 dk / 63 dk boşluk notları `1.20.2` ayarı sonrasında artık uyarı vermemiştir). Ancak çıktının üst kısmı promptta kesik olduğundan tek tek profillerin dakika bazlı en uzun boşlukları ve en yüksek ilerleme yüzdeleri bu metinden okunamamıştır.
  - Kod gerçeği (`tools/denge-kurallari.ts`): `zorunlu().yeniSeviyeler` koşulu `COST.tool.max > 15` kontrolüne bağlıdır; `src/data/balance.ts` içinde `COST.tool.max = 15` kaldığı için 100 saatlik boşluk ve göçsüz `%97` kuralları henüz zorunlu katmana geçmemiştir.
- **`npm run server:test`:** geçti (`server/test.ts` HTTP/WS + ortak gemi sunucu kuralları ve `server/test-client.ts` iki oyunculu istemci entegrasyonu).
- **`npm run test:kayit`:** geçti (`tools/test-kayit-kodu.ts`: yeni sürüm `v:3` açılması, bozuk/kesik kod reddi, kurtarma ve çevrimiçi modda yerel yükleme engeli).
- **Bu görevde çıktısı görülmeyenler:** `npm run build`, `npm run toplama`, `npx tsx tools/test-perf.ts`, masaüstü/telefon tarayıcı testleri ve ekran görüntüleri.

---

## T20 Sonrası Değişiklikler (T21 ve `1.20.2` Boşluk Ayarı)

### `1.20.2` — Ustalık fiyat dengesi (boşluk ayarı)
- `src/data/balance.ts`: 4 ustalık (`value`, `worker`, `gather`, `market`, `MASTERY_MAX = 100`) başlangıç fiyatı `6_000_000_000_000` yerine `3_000_000_000_000`, artış oranı `1.05` yerine `1.055` olarak güncellendi.
- `src/changelog.ts`: `1.20.2` (`Ustalık fiyat dengesi`) sürüm kaydı eklendi.
- Etki: Son `ardai` `npm run denge` çıktısında `HEDEF` boşluk uyarısı kalmadı; göç kazancı `3.21 kat` ile zorunlu kurallar geçti.

### T21 — Elle toplama bonusları
- `src/game/logic.ts` (`gatherClicks` = 4 isabet) ve `src/game/gatherYield.ts` (`GATHER.yieldTiers`: Alet `0/3/6/9/12/15 → 2/4/8/16/32/64`, altın `×4`) korundu.
- Şapka `gather` pasifi (`hatPassive(g, 'gather')`, Madenci Başlığı `+%3`) ve `gather` inci yeteneği (`tal(g, 'gather')`, Usta Toplayıcı seviye başı `+%8`, en çok `+%40`) `src/game/logic.ts` içindeki `spotLife` formülünde elle toplama nokta ömrünü uzatır (`src/data/balance.ts` açıklamalarıyla uyumlu).
- `tasli` kıyı özelliği (`TRAITS`) 4 isabet kuralını bozmadan `src/game/gatherYield.ts` (`gatherYield(toolLevel, gold, kind, traitId)`) ve `src/three/gather.ts` üzerinden elle toplamada taş için tam sayılı `×2`, odun için tam sayılı `÷2` (en az `1`) ödül verecek biçimde geri getirildi; `src/data/balance.ts` ve `src/ui/Panels.tsx` (`Bicak` sekmesi) açıklamaları güncellendi.
- İşçi üretimi (`src/game/tick.ts`) ve denge botu (`tools/denge-oyuncu.ts`) 1/2 argümanlı `gatherYield(toolLevel, gold)` çağrısını koruduğu için etkilenmedi.
- Not: `src/changelog.ts` içinde T21 için ayrı bir sürüm notu bulunmamaktadır.

---

## G1–G8 Özeti

| Madde | Başlık | Durum | Özet |
|---|---|---|---|
| G1 | Toplama mini oyunu (odun ve taş) | **Kısmen yapıldı (görsel/telefon testi eksik)** | `1.17.0` + T21 kodlandı; Ayarlar→Kontroller metni eski, 2B HUD çakışma koruması yok, tarayıcıda/telefonda denenmedi. |
| G2 | Göç ve pahalılanan seviyeler | **Kısmen yapıldı (tavanlar ve UI eksik)** | `1.19.0`, `1.20.1`, `1.20.2` kodlandı ve son `npm run denge` geçti; fakat alet/makara/misina/kova/pazar/kuyruk/köylü tavanları artmadı, `MAX_LEVEL = 100` (olta/bıçak 50'de kalmadı ama bina tavanı 50), 4 ustalığın arayüzü yok. |
| G3 | Ustabaşı: her istasyonda | **Yapıldı (canlı/MP doğrulama eksik)** | `1.12.0`, `src/game/foreman.ts`, HUD rozeti, köylü üstü `👷` simgesi ve sunucu ayrımı kodlandı; canlı oynanış ve iki oturumla denenmedi. |
| G4 | İlk 10 dakika rehberi ve tanıtım pencereleri | **Kısmen yapıldı (3B hedef işareti ve canlı test eksik)** | `1.18.0` ve `src/game/guide.ts` kodlandı; 3B dünyada hedef ok/işareti yok (yalnız HUD metninde `➡️`), yeni/eski kayıt akışı tarayıcıda denenmedi. |
| G5 | FPS optimizasyonu | **Yapılmadı (yalnız ölçüm aracı güncellendi)** | `src/three/perfMonitor.ts` ve `tools/test-perf.ts` güncellendi; önce/sonra sahne ölçümü, ekran görüntüsü karşılaştırması ve G5 optimizasyonları yapılmadı. |
| G6 | Ortak gemi (çok oyunculu) | **Yapıldı (canlı iki tarayıcı oturumu testi eksik)** | `1.20.0`, `server/boat.ts`, `server/sim.ts` ve `src/three/sharedBoat.ts` kodlandı; sunucu kuralları `server:test` ile sınandı, iki tarayıcı oturumuyla canlı 3B test yapılmadı. |
| G7 | Gemi adı ekranı kapatıyor | **Yapıldı (görsel doğrulama eksik)** | `1.19.1` ve `src/three/boatLabel.ts` kodlandı; 1. ve 3. şahıs kamera ve dışarıdan yaklaşma tarayıcıda denenmedi. |
| G8 | Kişiselleştirme (Gardırop büyüsün) | **Kısmen yapıldı (kazanma yolları ve test eksik)** | Katalog, 3B modeller, yoldaşlar, 3B dönen önizlemeli panel ve MP yayın kodlandı; kilitli yeni parçaları açan kazanma yolları bağlı değil, oyun içi şamandıra/misina rengi ve `setWardrobeItem` `posDirty` eksik, görsel/MP testi yapılmadı. |

---

## Madde Madde Ayrıntılar

### G1. Toplama mini oyunu (odun ve taş)
- **Durum:** Kısmen yapıldı (kodlandı; küçük metin/yerleşim eksikleri ve canlı doğrulama eksiği var).
- **Yapılanlar:** `src/three/World.ts`, `src/three/playerCamera.ts`, `src/three/gather.ts`, `src/game/gatherYield.ts`, `src/game/logic.ts`, `src/game/tick.ts`, `src/data/balance.ts`, `src/ui/Panels.tsx` ve `src/changelog.ts` (`1.17.0`) ile:
  - E ile sabit toplama kipi (`mode === 'gather'`), yürümeyi kilitleme, sabit kamera ve pointer lock bırakma.
  - Aynı anda 4 nokta (`GATHER.spotCount = 4`), basılı tutmanın saymaması, iki tık arası en az 80 ms, 4 isabet, süresi dolan noktanın yerine cezasız yenisi, panel/pencere açıkken sürelerin durması (`isPaused()`), E/Esc ile ilerlemeyi koruyan çıkış, vuruş sesi/parçacık/sarsıntı/uçan `+1`.
  - Ödül kademeleri (`Alet 0/3/6/9/12/15 → 2/4/8/16/32/64`), altın ağaç/kaya (`×4`), işçi üretiminin `gatherYield(g.knife.tool)` ile ölçeklenmesi ve T21 (`spotLife` + `tasli` kıyı özelliği).
- **Koddaki açık noktalar:**
  - `src/ui/Panels.tsx` (`Ayarlar → Kontroller`) metninde hâlâ eski "fareyi basılı tutup hızla aşağı çek / çatlağa tekrar tıkla" açıklaması kalmış.
  - Noktalar 3B uzaklık denetimiyle üretiliyor; 2B projeksiyon sonrası HUD alanlarıyla çakışma kontrolü eklenmemiş.
- **Nasıl denendi:** Son `ardai` kontrolünde `npm run denge`, `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler:** Tarayıcıda masaüstü ve telefon boyutlarında kadraj, noktaların birbirine/HUD'a binmemesi, parmakla dokunma boyutu, çıkışta kameranın dönüşü ve `npm run toplama` çalıştırılmadı.

### G2. Göç ve pahalılanan seviyeler
- **Durum:** Kısmen yapıldı (son `npm run denge` geçti ancak hedef kapsamından sapmalar ve arayüz eksiği var).
- **Yapılanlar:**
  - `src/data/balance.ts`: `MASTERY_MAX = 100` ve 4 ustalık (`value`, `worker`, `gather`, `market` — `1.20.2` ile `base: 3_000_000_000_000`, `growth: 1.055`), `MAX_LEVEL = 100`, `fisherMastery` ve `cleanerMastery` (`growth: 1.25`).
  - `src/game/state.ts`, `src/game/parse.ts`, `src/game/actions.ts`, `server/split.ts`, `server/commands.ts` (`buyMastery`), `tools/denge-katalog.ts`: `g.mastery` alanı `v: 2` kayıt sürümü korunarak eklendi, göçte `freshGame` ile sıfırlanır; göç kilidi veya "göçle açılır" yazısı eklenmedi.
  - `src/changelog.ts`: `1.19.0`, `1.20.1`, `1.20.2` sürüm notları eklendi.
- **Koddaki açık noktalar / hedefle farklar:**
  - Hedefteki alet, makara, misina, kova, pazar, kuyruk ve köylü sınıf yükseltmelerinin mevcut tavanları artırılmadı (`COST.tool.max = 15`, `SUB_MAX = 20`, `COST.bucket.max = 30`, `COST.queue.max = 10`, `pazar.max = 12`, `COST.classUp.max = 30`, `COST.haggle.max = 15`, `lonca.max = 5`). Bu nedenle `tools/denge-kurallari.ts` içindeki `zorunlu().yeniSeviyeler` (`COST.tool.max > 15`) hâlâ `false`.
  - Hedefte "Olta ve bıçak 50'de kalır" denmesine karşın `MAX_LEVEL = 100` yapıldı (`1.19.0`); fakat `Olta Atölyesi` ve `Bıçakçı` tavanı 4 olduğu için `rodCap` ve `knifeCap` fiilen 50'de duruyor (`10 + 4×10 = 50`).
  - **Önemli eksik:** 4 yeni ustalığı (`value`, `worker`, `gather`, `market`) satın alacak bir bölüm `src/ui/Panels.tsx` içinde henüz yok (`buyMastery` yalnız botta ve komut katmanında çağrılabiliyor).
- **Nasıl denendi:** Son `ardai` kontrolünde `npm run denge` zorunlu kuralları geçti, `HEDEF` uyarısı basılmadı, göç kazancı `3.21 kat` (hedef `1.3`) ölçüldü; `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler:** Tarayıcıda büyük sayıların (`fmt`) arayüz okunurluğu, yüksek seviyelerde mini oyun formüllerinin pratik oynanışı ve `npm run denge` çıktısının kesik üst satırlarındaki profil başına boşluk/ilerleme sayıları doğrulanamadı.

### G3. Ustabaşı: Her istasyonda
- **Durum:** Yapıldı (kod mevcut; canlı ve çok oyunculu doğrulama eksik).
- **Yapılanlar:** `src/game/foreman.ts` (`FOREMAN_MULTIPLIER = 1.4`, `FOREMAN_WINDOW = 10`; `wood`, `stone`, `brick`, `cleaner`, `seller`, `porter`, `fisher-0..4`), `src/game/actions.ts` (`startForeman` çağrıları), `src/game/tick.ts` (üst üste binmeme ve çevrimdışı/sessiz modda devre dışı), `src/game/parse.ts` (yüklemede sıfırlama), `src/App.tsx` (`"Ustabaşı: <istasyon> +%40"` HUD rozeti), `src/three/village.ts` (etkilenen köylülerin ve açık deniz balıkçı teknelerinin üstünde `👷` simgesi), `server/split.ts` ve `server/sim.ts` (çok oyunculuda oyuncu başına kişisel `workerAssist`, bağlantı kopunca sıfırlama) uygulandı (`1.12.0`).
- **Nasıl denendi:** Son `ardai` kontrolünde `npm run server:test`, `npm run test:kayit` ve `npm run denge` geçti (ancak `server/test.ts` içinde Ustabaşı'na özel bir test senaryosu yok).
- **Denenemeyenler:** Tarayıcıda her istasyonun aktif işte `+%40` hızlandığı, iş bitince 10 sn sürdüğü, AFK'da çalışmadığı, köylü üstü `👷` simgesi ve iki oturumda ayrı istasyon hızlandırma canlı olarak denenmedi.

### G4. İlk 10 dakika rehberi ve tanıtım pencereleri
- **Durum:** Kısmen yapıldı (kodlandı; 3B hedef işareti yok ve canlı doğrulama eksik).
- **Yapılanlar:** `src/game/guide.ts` (9 sıralı adım + tezgâh, binalar, 5 köylü türü, ustabaşı, yem, tekne, ray, makine, sipariş, kontrat, müze, göç, fırtına, altın ağaç tanıtım pencereleri), `src/game/parse.ts` + `server/split.ts` (`guideStep`, `guideSeen`, `guideBase`), `src/App.tsx` (eski kaydı baştan başlatmama, "Devam et" / "Rehberi atla", `pauseOverlay` ile girdi durdurma), `src/ui/Panels.tsx` (Ayarlar'da `"Rehberi yeniden göster"`) ve `src/changelog.ts` (`1.18.0`).
- **Koddaki açık noktalar:**
  - Hedefteki "Hedef yerde ok/işaret" 3B sahne nesnesi olarak eklenmemiş; yalnız HUD görev çubuğunda `➡️` işareti gösteriliyor.
  - `yem` tanıtımı `solucan` dışında bir yem seçildiğinde tetikleniyor (`src/game/guide.ts`).
- **Nasıl denendi:** Son `ardai` kontrolünde `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler:** Tarayıcıda (masaüstü ve telefon) yeni kayıtla 9 adımın akışı, eski kayıtla rehberin atlanıp yalnız yeni özellik pencerelerinin açılması, pencere açıkken girdinin durması ve "Rehberi yeniden göster" düğmesi denenmedi.

### G5. FPS optimizasyonu
- **Durum:** Yapılmadı (yalnız ölçüm göstergesi güncellendi).
- **Yapılanlar:** `src/three/perfMonitor.ts` (`?debug` altında FPS, CPU güncelleme/çizim ms, draw call, üçgen, geometri, doku, DPR) ve `tools/test-perf.ts` güncellendi; otomatik kalite düşürme kaldırıldı. (Projede daha önceden bulunan `src/three/mergeStatic.ts`, `LightPool`, `World.ts` parçacık havuzu ve `mapCache` duruyor.)
- **Nasıl denendi:** Komut çalıştırma yasağı nedeniyle hiçbir ölçüm veya `tools/test-perf.ts` çalıştırılmadı.
- **Denenemeyenler / Yapılmayanlar:**
  - Köy, açık deniz, kalabalık köylü, gece ve fırtına sahnelerinde önce/sonra draw call, üçgen ve CPU süresi ölçülmedi; önce/sonra ekran görüntüsü karşılaştırması yapılmadı.
  - G5 kapsamında yeni instancing, görünmeyeni çizmeme, kare başı bellek ayırmalarını temizleme, uzak animasyonları seyrek güncelleme, gölge haritası zamanlaması, React HUD gereksiz yeniden çizim kesintisi ve kaynak dispose iyileştirmeleri uygulanmadı.

### G6. Ortak gemi (çok oyunculu)
- **Durum:** Yapıldı (sunucu kuralları otomatik testle sınandı; iki canlı tarayıcı oturumuyla denenmedi).
- **Yapılanlar:** `server/boat.ts`, `server/sim.ts`, `src/three/sharedBoat.ts`, `src/three/World.ts`, `src/net/peers3d.ts` ve `src/changelog.ts` (`1.20.0`):
  - İskelede `[E] Gemiye bin`, ilk binenin kaptan olması ve sürmesi, gövdeye göre `2/3/4/6` yolcu kapasitesi.
  - Hareket ederken kaptan olmayan olta atamaz; atılmış oltası balık ve yem kaybettirmeden toplanır (`refundHooks` + `hookRecovered`). Gemi durunca güverteden olta atılabilir.
  - Güvertede `passengerSeat` yerleşimi ve `SharedBoatMotion` yumuşatması; iniş yalnız iskelede; kaptan kopunca gemi iskeleye döner ve yolcu/balık korunur; `stormLoss` tüm yolculara uygulanır.
- **Nasıl denendi:** Son `ardai` kontrolünde `npm run server:test` geçti. `server/test.ts` içindeki otomatik WebSocket senaryoları kapasite (`2/3/4/6`), kaptanlık/sürüş yetkisi, iskele dışından binme/inme reddi, harekette olta/yem iadesi ve balık korunması, durunca yolcu atışı, kaptan kopunca dönüş ve fırtınanın herkese uygulanmasını sunucu katmanında doğruladı.
- **Denenemeyenler:** İki gerçek tarayıcı oturumuyla canlı 3B test yapılmadı (güvertede görsel yerleşim, gemiyle titremesiz hareket, hareket başlayınca istemcide açık olta fazının kapanması, masaüstü ve telefon arayüzü denenmedi).

### G7. Gemi adı ekranı kapatıyor
- **Durum:** Yapıldı (kodlandı; görsel doğrulama eksik).
- **Yapılanlar:** `src/three/boatLabel.ts`, `src/three/World.ts` ve `src/changelog.ts` (`1.19.1`): gemideyken (1. ve 3. şahısta `active` iken) kendi teknenin ad etiketi gizlenir; dışarıdayken görünür kalır ve `Math.min(1, distance / 5)` ölçeğiyle yaklaşınca ekranı kapatacak kadar büyümez.
- **Nasıl denendi:** Son `ardai` kontrolünde `npm run server:test` geçti (görsel doğrulama sağlamaz).
- **Denenemeyenler:** Tarayıcıda 1. ve 3. şahıs kamerada tekne içinden gizlenme ve kıyıdan yaklaşınca etiketin ekran kaplamadığı görsel olarak denenmedi.

### G8. Kişiselleştirme (Gardırop büyüsün)
- **Durum:** Kısmen yapıldı (katalog, 3B modeller, dönen önizlemeli panel ve MP yayın kodlandı; kilitli yeni parçaların kazanma yolları bağlı değil ve canlı doğrulama eksik).
- **Yapılanlar:**
  - `src/data/cosmetics.ts`: 8 üst, 5 alt, 4 ayakkabı, 8 aksesuar, 10 şapka, 10 olta görünümü, 5 balta/kazma görünümü, 4 yoldaş (`marti`, `kedi`, `yengec`, `papagan`) ve 3 gemi burun süsü; her kategoriden 2 parça `source: 'start'` ile bedava açık. Mevcut pasifli şapkalar (`HATS`), olta kaplamaları, gemi boyaları ve bayrakları korundu.
  - `src/three/wardrobeModels.ts`, `src/three/wardrobeCompanions.ts`, `src/three/World.ts`, `src/three/firstPersonView.ts`: tüm low-poly 3B modeller, peşinden gelen yoldaşlar ve gemi burun süsü eklendi.
  - `src/ui/WardrobePanel.tsx` ve `src/ui/WardrobePreview3D.tsx`: kategorili arayüz, sürüklenip dönen 3B önizleme, kilitli parçada koyu silüet (`applySilhouette`) + "Nasıl açılır" bilgisi.
  - `src/game/state.ts`, `src/game/parse.ts`, `server/split.ts`, `server/commands.ts` (`setWardrobeItem`), `server/sim.ts`, `src/net/peers3d.ts`: kayıt uyumluluğu ve çok oyunculu yayın.
- **Koddaki açık noktalar:**
  - Yeni `WARDROBE` kataloğundaki kilitli parçaları başarımlar, patronlar, kasalar, gezgin tüccar, hazine, usta siparişleri ve koleksiyon dönüm noktalarından açan bir dağıtım fonksiyonu (`grantWardrobeItem` vb.) `src/game/actions.ts`, `src/data/crates.ts`, `src/data/bossRewards.ts` ve `src/game/events.ts` içinde henüz yok (yalnız başlangıç parçaları açık; mevcut `HATS` / `ROD_SKINS` / `BOAT_PAINTS` / `BOAT_FLAGS` kazanma yolları kodda korunuyor).
  - `server/sim.ts` içinde `setHat` ve `setOutfit` için `room.posDirty = true` işaretleniyor ancak `setWardrobeItem` bu kontrole eklenmemiş (diğer oyuncular kıyafet değişikliğini ancak hareket gelince görür).
  - Olta görünümlerindeki `floatColor` ve `lineColor` değerleri 3B önizlemede kullanılıyor ancak oyun içi şamandıra ve misinaya henüz uygulanmıyor.
  - `src/changelog.ts` içinde G8 için ayrı bir sürüm notu bulunmuyor.
- **Nasıl denendi:** Son `ardai` kontrolünde `npm run server:test` ve `npm run test:kayit` geçti.
- **Denenemeyenler:** Tarayıcıda (masaüstü ve telefon) Gardırop paneli, 3B dönen önizleme, kilitli silüetler, yoldaşların takibi ve iki oturumda diğer oyuncuların gardırop görünürlüğü denenmedi.

---

## Tarayıcıda, Telefonda ve İki Oturumla Denenemeyenler (Özet)

Komut ve tarayıcı çalıştırma yasağı nedeniyle aşağıdaki alanların **hiçbiri** canlı olarak denenmemiştir ve hiçbiri "çalışıyor" kabul edilmemektedir:
- **Masaüstü tarayıcı:** G1 toplama kamerası/noktaları/HUD yerleşimi, G2 büyük sayı okunurluğu ve yüksek seviye mini oyunlar, G3 Ustabaşı rozet ve köylü üstü `👷` simgeleri, G4 yeni/eski kayıt rehber ve tanıtım akışı, G5 sahne bazlı draw call/üçgen/CPU ölçümleri ve ekran görüntüsü karşılaştırması, G7 gemi adı etiketi (1. ve 3. şahıs), G8 Gardırop 3B önizleme/silüet/yoldaşlar.
- **Telefon boyutu / dokunmatik:** G1 nokta dokunma büyüklüğü ve HUD çakışması, G4 tanıtım pencereleri, G6/G7 tekne görünümü, G8 Gardırop düzeni ve genel dar ekran yerleşimi.
- **İki canlı tarayıcı oturumu:** G6 ortak gemiye binme/sürme/güvertede titremesiz hareket/olta toplama/kaptan kopması/fırtına görsel akışı, G3 oyuncu başına istasyon hızlandırma, G8 diğer oyuncuların kıyafet ve yoldaşlarının görünmesi.
- **Eksik yerel araç çıktıları:** `npm run build`, `npm run toplama` ve `npx tsx tools/test-perf.ts` çıktıları bu görevde görülmedi.

---

## Verilen Kararlar

- **Dal ve yedek akışı:** Komut çalıştırma yasağı nedeniyle `gece-2026-12-19` dalı açılmadı, `yedek-gece-baslangic` etiketi oluşturulmadı, `sqlite3 .backup` alınmadı ve remote push yapılmadı; çalışma `otopilot` dalında kaldı.
- **G2 seviye ve ustalık yaklaşımı:** Önce `1.19.0` ile `MAX_LEVEL = 100` ve `fisherMastery`/`cleanerMastery` (`×1.25`), ardından `1.20.1` ile 4 ustalık (`MASTERY_MAX = 100`), son olarak `1.20.2` ile ustalık fiyat eğrisi (`base: 3_000_000_000_000`, `growth: 1.055`) ayarlandı. Eski tavanların artırılması ve 4 ustalığın UI ekranına eklenmesi ise henüz tamamlanmadığından raporda açık eksik olarak bırakıldı.
- **T21 elle toplama bonusları:** 4 isabet ve `yieldTiers` korunarak şapka/yetenek bonusları `spotLife` üzerinden, `tasli` kıyı özelliği ise tam sayılı `×2` taş / `÷2` (en az `1`) odun ödülü olarak `gatherYield` üzerinden bağlandı; işçi ve bot imzaları bozulmadı.
- **Dürüst raporlama ilkesi:** Yalnızca kaynak kodda görülenler ve son `ardai` çıktısındaki `npm run denge`, `npm run server:test`, `npm run test:kayit` sonuçları doğrulandı olarak yazıldı; koddaki eksikler (G2 tavanlar/UI, G4 3B ok, G5 optimizasyonlar, G8 kilit açma yolları/`posDirty`/şamandıra rengi) ve denenemeyen tüm canlı/tarayıcı/telefon/iki oturum senaryoları açıkça belirtildi.

---

## Yedek Etiketleri ve Geri Dönüş Komutları

- **Oluşturulan / doğrulanan yedek etiketleri:** Bu görevde komut çalıştırılamadığı için yeni yedek etiketi oluşturulmadı ve depodaki mevcut `yedek-*` etiketleri ya da commit hash'leri sorgulanamadı.
- **Hedeflenen başlangıç yedeği ve veritabanı yedeği (referans — çalıştırılmadı):**
  - `git tag yedek-gece-baslangic && git push <forgejo-remote> yedek-gece-baslangic`
  - `sqlite3 ~/.local/share/balikhane-mp/balikhane.db ".backup ~/.local/share/balikhane-mp/balikhane-<YYYYMMDD-HHMMSS>.db"`
- **Geri dönüş komutları (referans — çalıştırılmadı):**
  - Mevcut yedek etiketlerini ve dal durumunu görmek: `git tag -l 'yedek-*' && git status --short --branch`
  - Son commit geçmişini görmek: `git log --oneline -n 20`
  - Son commit'i geri almak (force push olmadan): `git revert HEAD`
  - Belirli bir görevin commit'ini geri almak: `git revert <commit-hash>`
  - Çalışma ağacında yalnız bu raporu son commit haline döndürmek: `git checkout -- docs/GECE-RAPORU.md`
  - Bir yedek etiketinden kurtarma dalı açmak: `git switch -c kurtarma yedek-gece-baslangic`
