# Gece görevi raporu — 2026-12-19 (T8 güncellemesi, `1.21.4` sonrası)

Bu rapor `ardai-sonuclar/hedef.md` içindeki **7 isteğin** ve `docs/GECE-GOREVI.md` (G1–G8) çerçevesinin, güncel kaynak kod (`CURRENT_VERSION = 1.21.4`) ile `ardai` tarafından iletilen son kontrol çıktısına (`npm run denge` ve `npm run server:test`) göre durumunu özetler.

**Genel durum: Bitti DEĞİL.**
- **İstek 2** (`yapılmadı`): Mevcut yükseltme tavanları (`COST.tool.max = 15`, `SUB_MAX = 20`, `bucket = 30`, `queue = 10`, `pazar = 12`, `classUp = 30`, `haggle = 15`, `lonca = 5`) artırılmadı; bu nedenle `tools/denge-kurallari.ts` içindeki 100 saat kuralları devreye girmedi ve `HEDEF` çıktısında 70–80 dakikalık boşluklar sürüyor.
- **İstek 5, 6 ve 7** (`kısmen`): Kod değişiklikleri mevcut ancak otomatik test/`build` veya tarayıcı doğrulaması yapılmadı; ayrıca **İstek 6** için istenen önce/sonra draw call, üçgen ve CPU süresi ölçümü **ölçülmedi**.
- **Tarayıcı doğrulaması:** Hiçbir görsel, kamera, HUD, telefon veya iki oyunculu canlı akış tarayıcıda **denenemedi**.
- **Dal ve push kuralı:** Push gerekiyorsa **yalnız `"gece-2026-12-19"` dalı** kullanılacaktır; **`otopilot`** ve **`main`** dallarına **push yapılmayacaktır** (force push yoktur).

> Not: Bu görevde (T8) kaynak koda dokunulmadı ve yerel shell, git, build, test, denge botu veya tarayıcı komutu çalıştırılmadı. Yalnızca `build`, `server:test` veya `denge` çıktısıyla ya da otomatik testle doğrulanan maddelere **"yapıldı"** denmiştir; denenmeyen hiçbir davranış "yapıldı" veya "çalışıyor" olarak işaretlenmemiştir.

---

## 7 İsteğin Durum Özeti (`ardai-sonuclar/hedef.md`)

| # | İstek | Durum | Doğrulama dayanağı ve kısa özet |
|---|---|---|---|
| 1 | 4 ustalık yükseltmesi için `Panels.tsx` arayüzü, çok oyunculu komutu ve bot eşleşmesi | **yapıldı** | `Panels.tsx` (`Ustalıklar`), `server/commands.ts` (`buyMastery`), `logic.ts` (`masteryBlocks`/`masteryCost`) ve `tools/denge-katalog.ts` ortak kuralı eklendi (`1.21.2`). `ardai` `npm run server:test` (`ustalık komutları` testleri) ve `npm run denge` ile doğrulandı. Tarayıcı görsel kontrolü **denenemedi**. |
| 2 | Alet, makara, misina, kova, pazar, kuyruk ve köylü tavanlarını yükselt (Alet > 15); eski fiyatlar artmasın; 100 saat kuralları devreye girip geçsin | **yapılmadı** | `src/data/balance.ts` içinde hiçbir eski tavan artırılmadı (`COST.tool.max = 15`, `SUB_MAX = 20`, `bucket = 30`, `queue = 10`, `pazar = 12`, `classUp = 30`, `haggle = 15`, `lonca = 5`). `zorunlu().yeniSeviyeler` kapalı; `ardai` `denge` çıktısında `HEDEF` altında 21,7–23,5 sa sonrasında 70–80 dk boşluklar var. |
| 3 | İlk turda `%80` ilerleme en az 10 saat olsun; ilk toplama kademesi (2 noktada 1) değişmesin | **yapıldı** | `ardai` `npm run denge` çıktısında ilk tur `%80` ilerleme **10,2 sa** (`4.19 kat` göç kazancı, zorunlu kurallar geçti) ölçüldü; `src/data/balance.ts` ve `src/game/gatherYield.ts` içinde Alet 0 ödülü 4 isabette 2 (2 noktada 1) olarak korundu. |
| 4 | Kilitli yeni gardırop parçalarının kazanma yollarını bağla; yeni gemi boyası ve bayrağı ekle | **yapıldı** | Tüm kilitli gardırop kaynakları (`wardrobeUnlocks.ts`, `actions.ts`, `parse.ts`, `bossRewards.ts`, `crates.ts`, `events.ts`) bağlandı; `Derin Lacivert`, `Mercan` boyaları ile `Dalga`, `Deniz Feneri` bayrakları eklendi (`1.21.3`). `ardai` `npm run server:test` (`test-client.ts`) başarım ödülü açılımı ve yeni boya/bayrak çok oyunculu yayınını doğruladı. |
| 5 | Rehberde 3D hedef oku, Ayarlar eski kontrol açıklaması, toplama noktalarının HUD ile çakışmaması | **kısmen** | Üçü de kodlandı (`guideArrow.ts`, `Panels.tsx`, `gather.ts` `getHudAvoidRects`/`avoidHud`, `1.21.4`), ancak `server:test` veya `denge` kapsamında otomatik testi yok; bu oturumda `build` çıktısı görülmedi ve tarayıcıda **denenemedi**. |
| 6 | FPS optimizasyonu: grafik kalitesini düşürmeden draw call, üçgen ve CPU süresini önce/sonra ölç ve rapora yaz | **kısmen** | Optimizasyonlar ve ölçüm aracı kodlandı (`perfMonitor.ts`, `scenery.ts`, `World.ts`, `village.ts`, `tools/test-perf.ts`), ancak önce/sonra draw call, üçgen ve CPU süresi ölçümü **ölçülmedi**; `test-perf.ts`, `build` ve tarayıcı sahne ölçümleri **denenemedi**. |
| 7 | Taş kazarken / ağaç keserken yukarıdan kamera kalksın; karakterin o anki bakış açısı değişmesin, sistem korunsun | **kısmen** | `World.ts` ve `playerCamera.ts` içinde yukarıdan/sabit toplama kamerası kaldırılarak mevcut bakış açısının korunması kodlandı ve 4 nokta sistemi tutuldu; ancak otomatik test/`build` çıktısı yok, sürüm notu eklenmemiş ve tarayıcıda **denenemedi**. |

---

## Son Kontrol Çıktısı (`ardai`) ve Kuralların Durumu

### `ardai` tarafından iletilen son çıktı
- **`npm run denge`:**
  - Görünür son satırlar: `· %90 → 4.8 sa` ve `göçler: 41.1 sa (+89 inci), 81.4 sa (+107 inci)` (üst satırlar istemde kesik olduğundan tek tek profillerin ayrıntılı ilerleme satırları tam okunamamıştır).
  - **Göç kazancı (`%80` ilerlemeye):** `ilk tur 10.2 sa / göç sonrası en iyi ikinci tur 2.4 sa = 4.19 kat (hedef 1.3)`.
  - **`HEDEF (henüz zorunlu değil):`**
    - `Boş saat: "göçsüz, işçiye bırakan" 23.5 sa anından sonra 70 dk hiçbir şey almadı (sınır 60 dk)`
    - `Boş saat: "göçsüz, elle toplayan" 21.7 sa anından sonra 80 dk hiçbir şey almadı (sınır 60 dk)`
    - `Boş saat: "göç (25 saatte bir)" 23.5 sa anından sonra 70 dk hiçbir şey almadı (sınır 60 dk)`
    - `Boş saat: "göç (40 saatte bir)" 23.5 sa anından sonra 70 dk hiçbir şey almadı (sınır 60 dk)`
  - **Sonuç:** `✓ Zorunlu denge kuralları tuttu.`
- **`$ npm run server:test → geçti`:**
  - `server/test.ts` (HTTP/WS, ortak gemi kuralları, yeni `ustalık komutları` bölümü) ve `server/test-client.ts` (iki oyunculu istemci, sahip olunmayan kozmetik reddi, yeni kazanılan gardırop parçası + yeni gemi boyası/bayrağı yayını) geçti.
- **`npm run build`:** Bu görev isteminde `build` çıktısı yer almadı ve komut çalıştırma yasağı nedeniyle yerel olarak çalıştırılamadı (**denenemedi**).
- **`tools/denge-kurallari.ts`:** Değiştirilmediği doğrulandı (`KURAL.azamiBosluk = 3600`, `KURAL.saat = 100`, `KURAL.gocKazanci = 1.3`, `KURAL.gocsuzTavan = 0.97`, `zorunlu().yeniSeviyeler = COST.tool.max > 15`).

---

## 7 İsteğin Madde Madde Ayrıntıları

### 1. 4 ustalık yükseltmesi için arayüz (`Panels.tsx`), çok oyunculu komutu ve bot eşleşmesi — **yapıldı**
- **Yapılanlar (`1.21.2`):**
  - `src/ui/Panels.tsx` (`Koy` sekmesi → `Ustalıklar`): 4 ustalık (`Değer Ustalığı`, `İşçi Ustalığı`, `Toplama Ustalığı`, `Pazar Ustalığı`) seviye (`sv X → X+1 / 100`), etki önizlemesi (`+%3` / `+%5`), fiyat (`masteryCost`), eksik kaynak metni (`masteryBlocks`) ve `A.buyMastery(m.id)` satın alma düğmesiyle eklendi.
  - `src/game/logic.ts`, `src/game/actions.ts`, `tools/denge-katalog.ts`: Tek oyunculu (`act.buyMastery`), çok oyunculu (`server/commands.ts` `buyMastery` + `server/split.ts` `SHARED_KEYS` içinde `mastery`) ve denge botu (`OFFERS` içinde `ustalik-${m.id}`) aynı `masteryBlocks` / `masteryCost` kurallarını kullanıyor; bot oyuncunun alamadığı hiçbir şeyi almıyor.
  - `server/test.ts` (`ustalık komutları`): Geçersiz ustalık kimliğinin (`gecersiz`), yetersiz paranın (`uygulanamadi`) ve tavandaki ustalığın (`MASTERY_MAX`) reddedildiği, yeterli parayla alımın (`mastery.value === 1`) uygulandığı test edildi.
  - `src/changelog.ts`: `1.21.2` sürüm notu eklendi.
- **Doğrulama:** `ardai` `npm run server:test → geçti` ve `npm run denge` geçti.
- **Denenemeyenler:** Tarayıcıda (masaüstü ve telefon) Köy sekmesindeki `Ustalıklar` bölümünün görünümü, büyük sayı (`fmt`) okunurluğu ve canlı tıklama akışı **denenemedi**.

### 2. Mevcut yükseltme tavanlarının artırılması ve 100 saat kurallarının geçmesi — **yapılmadı**
- **Kod bulguları (`src/data/balance.ts`, `src/game/parse.ts`, `tools/denge-kurallari.ts`):**
  - Tavanlar yükseltilmedi: `COST.tool.max = 15`, `SUB_MAX = 20` (`reel`, `line`, `luck`), `COST.bucket.max = 30`, `COST.queue.max = 10`, `pazar.max = 12`, `COST.classUp.max = 30`, `COST.haggle.max = 15`, `lonca.max = 5`.
  - `tools/denge-kurallari.ts` içindeki `zorunlu().yeniSeviyeler` (`COST.tool.max > 15`) hâlâ `false` olduğundan 100 saatlik boşluk ve göçsüz `%97` kuralları zorunlu katmana geçmedi.
  - `ardai` `npm run denge` çıktısında 4 profilde de `21.7–23.5 sa` anından sonra `70–80 dk` alımsız boşluk oluştuğu (`HEDEF (henüz zorunlu değil)`) görülüyor; tavanlar yükseltilip 100 saat kuralı geçmeden bu istek tamamlanmaz.
  - Ek not: `MAX_LEVEL = 100` duruyor; `Olta Atölyesi` ve `Bıçakçı` tavanı `4` olduğundan `rodCap`/`knifeCap` fiilen `50`'de sınırlı.

### 3. İlk turda `%80` ilerleme en az 10 saat; ilk toplama kademesi (2 noktada 1) değişmesin — **yapıldı**
- **Yapılanlar:**
  - `src/data/balance.ts`: Oyun hızı yeniden dengelendi (`PRICE.growth = 1.35`, `CLEAN = { mult: 2.0, tidyMult: 2.4, cleanCatch: 1.15 }`, `COST.rod/knife.growth = 1.5`, `MASTERY` `base = 140_000_000_000` ve `growth = 1.06`).
  - `src/data/balance.ts` & `src/game/gatherYield.ts`: İlk toplama kademesi korundu (`GATHER.wood.need = 4`, `GATHER.stone.need = 4`, Alet 0 ödülü `2` → 2 noktada 1; Alet 3/6/9/12/15 → 4/8/16/32/64).
- **Doğrulama:** `ardai` `npm run denge` çıktısında ilk tur `%80` ilerleme **`10.2 sa`** (hedef ≥ 10 sa; göç sonrası en iyi ikinci tur `2.4 sa`, kazanç `4.19 kat`, `✓ Zorunlu denge kuralları tuttu.`) ve `npm run server:test → geçti`.
- **Açık küçük notlar:**
  - `src/ui/Panels.tsx` (satır 222) tezgâh açıklamasında hâlâ eski "Soyulmuş balık 2,5 kat, temiz soyma 3 kat eder." metni kalmış (`CLEAN` değerleri `2.0` ve `2.4`).
  - Bu denge değişikliği için `src/changelog.ts` içine ayrı sürüm notu eklenmemiş.
- **Denenemeyenler:** Yeni ilerleme temposu tarayıcıda oynanarak **denenemedi**; denge çıktısının kesik üst satırlarındaki tüm ara dönüm noktaları tam görülemedi.

### 4. Kilitli yeni gardırop parçalarının kazanma yolları + yeni gemi boyası ve bayrağı — **yapıldı**
- **Yapılanlar (`1.21.3`):**
  - `src/game/wardrobeUnlocks.ts`, `src/game/actions.ts`, `src/game/parse.ts`:
    - **Başarımlar (6 parça):** `yuz` → `yelek`, `ray` → `cizmeli`, `kombo50` → `atki`, `tekne` → `denizci-beresi`, `altin` → `fener-baslik`, `temizS2` → `gokkusagi` (`award()` içinde).
    - **Koleksiyon dönüm noktaları (5 parça):** 10/20/30/40/50 tür → `cicek-taci`, `oduncu`, `sirt-sepeti`, `sedef-alet`, `altin-olta` (`checkCollectionWardrobe()`).
    - **Bölge patronları (6 parça):** `src/data/bossRewards.ts` içinde 5 bölge patronuna (`yengec-taci`, `buz-olta`, `sakal`, `kaptan-ceket`, `balina-kemigi`, `lav-alet`) bağlandı.
    - **Usta siparişleri (4 parça):** `claimContract()` içinde `tier === 'usta'` tamamlanınca `grantNextOrderWardrobe()` sıradaki kilitli sipariş parçasını (`denizci`, `sirt-cantasi`, `yaprak-sapka`, `korsan-olta`) açıyor.
    - **Kasalar ve hazine (13 parça):** `src/data/crates.ts` (`CRATE_ITEMS`) içine `source === 'crate' || 'treasure'` olan tüm parçalar eklendi ve `act.openCrate()` içinde `grantWardrobeItem` ile bağlandı.
    - **Gezgin tüccar (5 parça):** `src/game/events.ts` (`makeOffers`), `act.buyOffer()`, `src/game/parse.ts` ve `src/ui/Panels.tsx` (`OFFER_NAME.wardrobe`) içine bağlandı.
    - **Eski kayıt koruması:** `parse.ts` içinde `syncEarnedWardrobe(g)` önceden kazanılmış başarım, patron ve koleksiyon ödüllerini eski kayıtlara otomatik işliyor.
  - `src/data/cosmetics.ts`: Yeni gemi boyaları (`lacivert`: Derin Lacivert, `mercan`: Mercan) ve yeni gemi bayrakları (`dalga`: Dalga, `fener`: Deniz Feneri) eklendi.
  - `src/changelog.ts`: `1.21.3` sürüm notu eklendi.
- **Doğrulama:** `ardai` `npm run server:test → geçti`. `server/test-client.ts` içinde altın balık yakalama (`altin` başarımı → `fener-baslik`), gardırop kuşanma ve yeni gemi boyası (`lacivert`) + bayrağı (`dalga`) seçiminin diğer oyuncuya iletilmesi doğrudan test edildi.
- **Denenemeyenler:** Patron, kasa, gezgin tüccar, hazine kazısı, usta siparişi ve koleksiyon yollarının her biri ayrı otomatik testle veya tarayıcıda **denenemedi**; yeni gemi boya/bayrakları ve Gardırop paneli tarayıcıda (masaüstü ve telefon) **denenemedi**.

### 5. Rehberde 3D hedef oku, Ayarlar kontrol açıklaması, toplama noktalarının HUD çakışma koruması — **kısmen**
- **Kodlananlar (`1.21.4`):**
  - `src/three/guideArrow.ts` & `src/three/World.ts`: Etkin rehber adımının (`guideStep` 0, 1, 2, 3, 4, 6) 3B dünya hedefinde süzülen ok ve zemin halkası (`GuideArrow`, `resolveGuideTarget`) eklendi; adım tamamlanınca, panel açıkken veya fiziksel hedefi olmayan adımlarda gizleniyor ve `dispose()` temizliği bağlı.
  - `src/ui/Panels.tsx` (`Ayarlar → Kontroller`, satır 685) ve `src/App.tsx`: Eski balta savurma/çatlak açıklaması kaldırıldı; gerçek tuşlar (`G`, `B`, `T`, `E` ile 4 nokta toplama kipi ve telefon kontrolleri) yazıldı.
  - `src/three/gather.ts`: `getHudAvoidRects` ve `avoidHud` eklendi; 4 toplama noktası ve ilerleme çubuğu `.hud`, `.prompts`, `.touch-controls` ve mini harita alanlarının dışına itiliyor; çizim (`drawGatherOverlay`) ve tıklama (`clickGatherNode`) aynı projeksiyonu kullanıyor.
  - `src/changelog.ts`: `1.21.4` sürüm notu eklendi.
- **Neden "kısmen":** Bu üç değişiklik istemci 3B/2B/React katmanındadır; `server:test` veya `npm run denge` kapsamında doğrulayan bir test yoktur, bu görevde `npm run build` çıktısı görülmemiştir ve hiçbiri tarayıcıda (masaüstü veya telefon) **denenemedi**.

### 6. FPS optimizasyonu ve önce/sonra ölçüm — **kısmen**
- **Kodlananlar (grafik kalitesi: gölge, çözünürlük, model ayrıntısı ve görüş mesafesi düşürülmedi):**
  - `src/three/perfMonitor.ts`, `src/three/World.ts`, `tools/test-perf.ts`: `?debug` göstergesi, `PerfSnapshot` (`getSnapshot()`) ve `window.balikhane.debug.metrics()` üzerinden `fps`, `cpuUpdateMs`, `cpuRenderMs`, `cpuTotalMs`, `drawCalls`, `triangles`, `geometries`, `textures`, `gfx`, `dpr` ölçüm altyapısı eklendi.
  - `src/three/scenery.ts`: 16 bulut grubundaki alt küreler `mergeStatic(c)` ile, göldeki nilüferler `world` grubunda `mergeStatic` ile, toplanabilir ağaç ve kayaların iç statik parçaları `mergeStatic` ile birleştirildi (`goldMarker` korunarak); su altı balık gölgeleri (`shadowFish`) tek `THREE.InstancedMesh` (`shadowFishMesh`) ile tek draw call'a indirildi.
  - `src/three/World.ts`: Gece görünmeyen martıların (`!b.g.visible`) animasyonu atlandı; aktif parçacık yokken (`activeParts === 0`) parçacık havuzu döngüsü atlandı; `fadeLabels` sahne tarama aralığı `2.5 sn`'ye çıkarıldı.
  - `src/three/village.ts`: Oyuncudan 42 m'den uzak balıkçı, soyucu ve satıcı NPC eklem animasyonları 3 karede bir güncellendi.
- **Neden "kısmen" — FPS ölçümünün durumu:**
  - İstenen **önce/sonra draw call, üçgen ve CPU süresi ölçümü HİÇ YAPILMADI** (`ölçülmedi`).
  - `npx tsx tools/test-perf.ts` ve `npm run build` bu oturumda çalıştırılmadı / çıktısı görülmedi.
  - Aynı 5 sahnede önce/sonra ekran görüntüsü karşılaştırması **denenemedi**.

#### FPS ölçüm adımları ve tablo (önce / sonra)
1. **Önceki hâl:** Optimizasyon öncesi commit'te `npm run dev` ile oyunu `?debug` ile açıp `balikhane.debug.metrics()` çıktısını al.
2. **Sonraki hâl:** Güncel commit'te aynı sahnelerde `balikhane.debug.metrics()` çıktısını al.
3. **Test sahneleri:** Köy (başlangıç meydanı), Açık deniz (`balikhane.debug.teleport(0, 120)`), Kalabalık köylü (köylüler doluyken), Gece (`balikhane.debug.time(0.8)`), Fırtına (`balikhane.debug.weather('storm')`).

| Sahne | Draw Call (Önce / Sonra) | Üçgen (Önce / Sonra) | CPU Güncelleme + Çizim ms (Önce / Sonra) | FPS (Önce / Sonra) |
|---|---|---|---|---|
| Köy | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |
| Açık deniz | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |
| Kalabalık köylü | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |
| Gece | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |
| Fırtına | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |

### 7. Toplama kipinde yukarıdan kameranın kaldırılması, mevcut bakış açısının korunması — **kısmen**
- **Kodlananlar:**
  - `src/three/playerCamera.ts` & `src/three/World.ts`: Toplama kipine (`mode === 'gather'`) girerken eski yukarıdan/sabit toplama kamerası geçişi tamamen kaldırıldı; `PlayerCamera.update` toplama kipinde kamera konumunu, bakış yönünü (`yaw`/`pitch`), uzaklığını veya 1./3. şahıs görünümünü değiştirmiyor.
  - Toplama sistemi korundu: `enterGather()` yürüyüşü kilitler (`stationaryMode`), fare kilidini bırakır (`this.unlock()`), toplama sırasında fare/dokunmatik kamera dönüşünü ve `V` görünüm değişimini engeller; 4 noktaya tıklama ve `E`/`Esc` ile ilerlemeyi koruyarak çıkış aynen kalır.
- **Neden "kısmen":** İstemci 3B/kamera davranışı olduğu için `server:test` veya `npm run denge` tarafından doğrulanmıyor; bu görevde `npm run build` çıktısı görülmedi, `src/changelog.ts` kaydı eklenmedi ve tarayıcıda 1./3. şahıs ağaç/kaya toplama akışı **denenemedi**.

---

## Tarayıcıda Denenmeyenler ve Diğer Çalıştırılmayan Kontroller

### Tarayıcıda (masaüstü) denenmeyenler
- **İstek 1 (Ustalık arayüzü):** Köy sekmesindeki 4 ustalık satırının yerleşimi, büyük sayı (`fmt`) okunurluğu, yetersiz para/son seviye düğme durumları.
- **İstek 3 (Yeni oyun temposu):** Yeni hız dengesinin oynanış hissi ve `Panels.tsx` tezgâh metni.
- **İstek 4 (Gardırop ve gemi süsleri):** Kilitli gardırop parçalarının başarım, patron, kasa, gezgin tüccar, hazine, usta siparişi ve koleksiyon akışlarıyla açılması; Gardırop 3B dönen önizleme/silüetler; `Derin Lacivert` ve `Mercan` boyaları ile `Dalga` ve `Deniz Feneri` bayraklarının 3B tekne görünümü; yoldaşlar ve şamandıra/misina renkleri.
- **İstek 5 (3B hedef oku, Ayarlar, HUD çakışma):** Rehber adımlarında 3B süzülen okun ve zemin halkasının görünümü/gizlenmesi; Ayarlar→Kontroller metni; 1. ve 3. şahısta toplama noktalarının ve ilerleme çubuğunun üst HUD, ipuçları ve mini haritayla çakışmadığı.
- **İstek 6 (FPS ve görsel eşitlik):** Köy, açık deniz, kalabalık köylü, gece ve fırtına sahnelerinde `balikhane.debug.metrics()` ile önce/sonra draw call, üçgen, CPU süresi ölçümü ve grafik kalitesinin düşmediğinin ekran görüntüsüyle doğrulanması.
- **İstek 7 (Toplama kamerası):** Ağaç keserken ve taş kazarken (hem 1. hem 3. şahısta) karakterin mevcut bakış açısının gerçekten değişmediği, 4 noktanın o açıdan rahat tıklandığı ve çıkışta kameranın sorunsuz devam ettiği.
- **Önceki G3, G4, G6, G7 görsel akışları:** Ustabaşı HUD rozeti ve köylü/tekne üstü `👷` simgeleri, tanıtım pencerelerinin girdi/fare kilidi durdurması, gemideyken tekne ad etiketinin gizlenmesi ve kıyıdan ölçeklenmesi.

### Telefonda (dar ekran / dokunmatik) denenmeyenler
- Toplama noktalarının parmakla dokunulabilir büyüklüğü ve dokunmatik düğmelerle (`.touch-controls`) çakışmaması.
- Ustalık listesi, Gardırop 3B önizleme, rehber/tanıtım pencereleri, tekne sürüşü ve genel dar ekran yerleşimi.

### İki canlı tarayıcı oturumunda denenmeyenler
- Ortak gemide güverte yerleşimi, kaptan sürüşü, hareket başlayınca istemci olta kapanışı (`hookRecovered`), kaptan kopunca iskeleye dönüş ve fırtına akışı.
- Diğer oyuncuların kıyafet, şapka, olta, yoldaş ve yeni gemi boya/bayrak/burun süsü görünümleri.
- Oyuncu başına ayrı istasyonda Ustabaşı hızlandırması.

### Bu oturumda yerel çalıştırılmayan araç ve testler
- `npm run build` (**denenemedi** — bu görev isteminde çıktısı yok, yerel komut yasağı var).
- Yerel `npm run server:test` ve `npm run denge` (yalnız `ardai`'nin ilettiği son çıktıya dayanıldı; ayrıca `server:test` içinde G3 Ustabaşı, G4/İstek 5 Rehber 3B oku, İstek 4'ün patron/kasa/tüccar/sipariş/koleksiyon tekil yolları ve İstek 7 toplama kamerası için test yok).
- `npx tsx tools/test-perf.ts`, `npm run test:kayit`, `npm run toplama` (**denenemedi**).

---

## Dal, Push ve Yedek Kuralları

- **Push kuralı (zorunlu):** Push gerekiyorsa **yalnız `"gece-2026-12-19"` dalı** kullanılacaktır. **`otopilot`** ve **`main`** dallarına **push yapılmayacaktır** (force push kesinlikle yasaktır).
- **Mevcut oturum durumu (T8):** Bu oturumda komut çalıştırma yasağı nedeniyle hiçbir git komutu çalıştırılmadı; `"gece-2026-12-19"` dalına geçiş/push, yedek etiketi (`yedek-*`) oluşturma veya `sqlite3 .backup` alma işlemleri yapılmadı (çalışma yerel `otopilot` dalında kaldı).
- **Referans yedek ve geri dönüş komutları (çalıştırılmadı):**
  - Dal ve etiket durumunu kontrol et: `git status --short --branch && git tag -l 'yedek-*'`
  - Yalnız gece dalına geçip push et (gerektiğinde, `otopilot` ve `main` hariç): `git switch -c gece-2026-12-19` (veya `git switch gece-2026-12-19`) → `git push -u <remote> gece-2026-12-19`
  - Veritabanı yedeği: `sqlite3 ~/.local/share/balikhane-mp/balikhane.db ".backup ~/.local/share/balikhane-mp/balikhane-$(date +%Y%m%d-%H%M%S).db"`
  - Son commit'i geri al (force push olmadan): `git revert HEAD`
  - Bir yedek etiketinden kurtarma dalı aç: `git switch -c kurtarma yedek-gece-baslangic`

---

## G1–G8 Genel Çerçeve Özeti (`docs/GECE-GOREVI.md` referansı)

| Madde | Başlık | Güncel durum | Kısa not |
|---|---|---|---|
| G1 | Toplama mini oyunu | **kısmen** | 4 nokta, 2 noktada 1 ilk kademe, Ayarlar kontrol metni, HUD çakışma koruması (`1.21.4`) ve mevcut bakış açısını koruyan kamera (İstek 7) kodlandı; tarayıcı/telefon ve `npm run toplama` **denenemedi**. |
| G2 | Göç ve pahalılanan seviyeler | **kısmen** | 4 ustalık arayüzü + sunucu komutu + bot eşleşmesi (`1.21.2`) ve ilk tur `%80` = `10.2 sa` hız ayarı (`denge` geçti) yapıldı; ancak eski yükseltme tavanları artırılmadı (`COST.tool.max = 15`) ve 100 saat kuralları devreye girmedi (İstek 2 **yapılmadı**). |
| G3 | Ustabaşı: her istasyonda | **kısmen** | Kodlandı (`1.12.0`); `server:test` senaryosu ve tarayıcı/iki oturum doğrulaması **denenemedi**. |
| G4 | İlk 10 dakika rehberi ve tanıtımlar | **kısmen** | Adımlar, tanıtımlar, girdi durdurma (`1.21.1`) ve 3B hedef oku (`1.21.4`) kodlandı; otomatik test ve tarayıcı/telefon **denenemedi**. |
| G5 | FPS optimizasyonu | **kısmen** | Optimizasyonlar ve `PerfMonitor` kodlandı; önce/sonra draw call, üçgen ve CPU ölçümü **ölçülmedi**; `test-perf.ts` ve tarayıcı **denenemedi**. |
| G6 | Ortak gemi (çok oyunculu) | **kısmen** | Sunucu kuralları `ardai` `server:test` ile geçti (`1.20.0`); iki canlı tarayıcı oturumu ve `hookRecovered` istemci olta kapanışı **denenemedi**. |
| G7 | Gemi adı ekranı kapatıyor | **kısmen** | Kodlandı (`1.19.1`); tarayıcıda 1./3. şahıs görsel doğrulama **denenemedi**. |
| G8 | Kişiselleştirme (Gardırop) | **kısmen** | Katalog, 3B modeller, çok oyunculu görünüm (`1.21.0`), tüm kilitli kazanma yolları + yeni gemi boyaları/bayrakları (`1.21.3`) kodlandı ve `server:test` temel doğrulamayı geçti; tekil diğer kazanma yolları ve tarayıcı/telefon/iki canlı oturum **denenemedi**. |
