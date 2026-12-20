# Gece görevi raporu — 2026-12-19 (T12 güncellemesi, `1.21.6` sonrası)

Bu rapor `ardai-sonuclar/hedef.md` içindeki **7 isteğin** ve `docs/GECE-GOREVI.md` (G1–G8) çerçevesinin, güncel kaynak kod (`CURRENT_VERSION = 1.21.6`) ile `ardai` tarafından iletilen son kontrol çıktısına (`npm run denge` ve `npm run server:test`) göre durumunu özetler.

**Genel durum: Bitti DEĞİL.**
- **İstek 2** (`yapıldı` — otomatik `denge` ve `server:test` geçti): Alet (`15 → 40`), makara (`20 → 30`), misina (`20 → 30`), kova (`30 → 50`), pazar (`12 → 18`), kuyruk (`10 → 25`), Lonca (`5 → 9`, sınıf tavanı `30 → 50`), köylü sınıf yükseltmeleri (`30 → 50`) ve satıcı pazarlık (`15 → 25`) tavanları eski seviyelerin fiyatı değişmeden yükseltildi. `tools/denge-kurallari.ts` içindeki 100 saat kuralları (`zorunlu().yeniSeviyeler = true`) devreye girdi ve `✓ Zorunlu denge kuralları tuttu.` ile geçti; ancak `npm run build`, `npm run test:kayit`, Alet 16+ tekil sunucu testi ve tarayıcı doğrulaması **denenemedi**.
- **İstek 5, 6 ve 7** (`kısmen`): Kod değişiklikleri mevcut ancak otomatik test/`build` veya tarayıcı doğrulaması yapılmadı; ayrıca **İstek 6** için istenen önce/sonra draw call, üçgen ve CPU süresi ölçümü **ölçülmedi**.
- **Tarayıcı doğrulaması:** Hiçbir görsel, kamera, HUD, telefon veya iki oyunculu canlı akış tarayıcıda **denenemedi**.
- **Dal ve push kuralı:** Push gerekiyorsa **yalnız `"gece-2026-12-19"` dalı** kullanılacaktır; **`otopilot`** ve **`main`** dallarına **push yapılmayacaktır** (force push yoktur).

> Not: Bu görevde (T12) kaynak koda dokunulmadı ve yerel shell, git, build, test, denge botu veya tarayıcı komutu çalıştırılmadı. Yalnızca `build`, `server:test` veya `denge` çıktısıyla ya da otomatik testle doğrulanan maddelere **"yapıldı"** denmiştir; denenmeyen hiçbir davranış "yapıldı" veya "çalışıyor" olarak işaretlenmemiştir.

---

## 7 İsteğin Durum Özeti (`ardai-sonuclar/hedef.md`)

| # | İstek | Durum | Doğrulama dayanağı ve kısa özet |
|---|---|---|---|
| 1 | 4 ustalık yükseltmesi için `Panels.tsx` arayüzü, çok oyunculu komutu ve bot eşleşmesi | **yapıldı** | `Panels.tsx` (`Ustalıklar`), `server/commands.ts` (`buyMastery`), `logic.ts` (`masteryBlocks`/`masteryCost`) ve `tools/denge-katalog.ts` ortak kuralı eklendi (`1.21.2`). `ardai` `npm run server:test` (`ustalık komutları` testleri) ve `npm run denge` ile doğrulandı. Tarayıcı görsel kontrolü **denenemedi**. |
| 2 | Alet, makara, misina, kova, pazar, kuyruk ve köylü tavanlarını yükselt (Alet > 15); eski fiyatlar artmasın; 100 saat kuralları devreye girip geçsin | **yapıldı** | Alet `15→40`, makara `20→30`, misina `20→30`, kova `30→50`, pazar `12→18`, kuyruk `10→25`, Lonca `5→9` (sınıf tavanı `30→50`), köylü sınıfı `30→50`, pazarlık `15→25` oldu (`1.21.5`, `1.21.6`); eski seviye fiyatları korundu. `zorunlu().yeniSeviyeler = true` iken `ardai` `npm run denge` geçti (`✓ Zorunlu denge kuralları tuttu.`, 40 sa profilinde en uzun boşluk `56 dk`, göç kazancı `3.51 kat`) ve `npm run server:test` (`yeni tavanlar`) geçti. `build`, `test:kayit`, Alet 16+ tekil sunucu testi ve tarayıcı **denenemedi**. |
| 3 | İlk turda `%80` ilerleme en az 10 saat olsun; ilk toplama kademesi (2 noktada 1) değişmesin | **yapıldı** | Son `ardai` `npm run denge` çıktısında ilk tur `%80` ilerleme **`11.8 sa`** (`3.51 kat` göç kazancı, zorunlu kurallar geçti) ölçüldü (tavan yükseltme öncesi `10.2 sa` idi). `src/data/balance.ts` ve `src/game/gatherYield.ts` içinde Alet 0 ödülü 4 isabette 2 (2 noktada 1) olarak korundu. |
| 4 | Kilitli yeni gardırop parçalarının kazanma yollarını bağla; yeni gemi boyası ve bayrağı ekle | **yapıldı** | Tüm kilitli gardırop kaynakları (`wardrobeUnlocks.ts`, `actions.ts`, `parse.ts`, `bossRewards.ts`, `crates.ts`, `events.ts`) bağlandı; `Derin Lacivert`, `Mercan` boyaları ile `Dalga`, `Deniz Feneri` bayrakları eklendi (`1.21.3`). `ardai` `npm run server:test` (`test-client.ts`) başarım ödülü açılımı ve yeni boya/bayrak çok oyunculu yayınını doğruladı. |
| 5 | Rehberde 3D hedef oku, Ayarlar eski kontrol açıklaması, toplama noktalarının HUD ile çakışmaması | **kısmen** | Üçü de kodlandı (`guideArrow.ts`, `Panels.tsx`, `gather.ts` `getHudAvoidRects`/`avoidHud`, `1.21.4`), ancak `server:test` veya `denge` kapsamında otomatik testi yok; bu oturumda `build` çıktısı görülmedi ve tarayıcıda **denenemedi**. |
| 6 | FPS optimizasyonu: grafik kalitesini düşürmeden draw call, üçgen ve CPU süresini önce/sonra ölç ve rapora yaz | **kısmen** | Optimizasyonlar ve ölçüm aracı kodlandı (`perfMonitor.ts`, `scenery.ts`, `World.ts`, `village.ts`, `tools/test-perf.ts`), ancak önce/sonra draw call, üçgen ve CPU süresi ölçümü **ölçülmedi**; `test-perf.ts`, `build` ve tarayıcı sahne ölçümleri **denenemedi**. |
| 7 | Taş kazarken / ağaç keserken yukarıdan kamera kalksın; karakterin o anki bakış açısı değişmesin, sistem korunsun | **kısmen** | `World.ts` ve `playerCamera.ts` içinde yukarıdan/sabit toplama kamerası kaldırılarak mevcut bakış açısının korunması kodlandı ve 4 nokta sistemi tutuldu; ancak otomatik test/`build` çıktısı yok, sürüm notu eklenmemiş ve tarayıcıda **denenemedi**. |

---

## Son Kontrol Çıktısı (`ardai`) ve Kuralların Durumu

### `ardai` tarafından iletilen son çıktı (`1.21.6` tavan yükseltmesi sonrası)
- **`npm run denge`:**
  - **Üst satırlar (kesik):** `göçsüz, işçiye bırakan`, `göçsüz, elle toplayan`, `göç (15 saatte bir)` profillerinin tüm satırları ile `göç (25 saatte bir)` profilinin başlık/tur satırları istemde kesik olduğundan tek tek süre, boşluk ve yüzde değerleri doğrudan okunamamıştır. Görünür son göç satırı (aralıklardan 25 saatlik profile ait):
    - `göçler: 26.5 sa (+89 inci), 52.6 sa (+118 inci), 79.1 sa (+118 inci)`
  - **`■ göç (40 saatte bir)` (tam görünen profil):**
    - `3327 alım` · **en uzun boşluk `56 dk` (`77.9 sa` anında)** · **en yüksek ilerleme `%92`** · `elle toplama 74 dk`
    - **1. tur hedefleri:** `%50 → 8.8 sa` · `%65 → 9.9 sa` · **`%80 → 11.8 sa`** · `%90 → —`
    - **2. tur hedefleri:** `%50 → 1.7 sa` · `%65 → 2.4 sa` · `%80 → 3.7 sa` · `%90 → 17.6 sa`
    - **3. tur hedefleri:** `%50 → 1.7 sa` · `%65 → 2.4 sa` · `%80 → 3.1 sa` · `%90 → 16.2 sa`
    - **göçler:** `40.3 sa (+100 inci), 81.2 sa (+119 inci)`
  - **Göç kazancı (`%80` ilerlemeye):** `ilk tur 11.8 sa / göç sonrası en iyi ikinci tur 3.4 sa = 3.51 kat (hedef 1.3)` → **hedef tutuyor** (`3.51 kat ≥ 1.3 kat`; ayrıca ilk tur `%80` süresi `11.8 sa ≥ 10 sa` ile İstek 3 hedefi de tutuyor).
  - **Boş saat hedefi (100 saatte ≤ 60 dk):** `COST.tool.max = 40 > 15` olduğundan `zorunlu().yeniSeviyeler = true` olarak zorunlu denetime geçti. Görünür `göç (40 saatte bir)` profilinde en uzun boşluk **`56 dk` (`77.9 sa` anında)** ile 60 dk sınırının altındadır; `HEDEF (henüz zorunlu değil)` uyarısı kalmamış ve `✓ Zorunlu denge kuralları tuttu.` sonucu tüm 5 profilde 100 saat boyunca 60 dk'yı aşan boşluk bulunmadığını doğrulamıştır.
  - **Göçsüz ilerleme tavanı (≤ %97):** `zorunlu().yeniSeviyeler = true` kapsamında zorunlu denetlendi ve geçti (kesik üst satırlar yüzünden iki göçsüz profilin kesin yüzdeleri görülmemiştir).
  - **İnci üst sınırları (`KURAL.inciTavani`):** Zorunlu denetlendi ve geçti.
  - **Sonuç:** `✓ Zorunlu denge kuralları tuttu.`
- **`$ npm run server:test → geçti`:**
  - `server/test.ts` (HTTP/WS, ortak gemi kuralları, `ustalık komutları` ve yeni **`yeni tavanlar`** bölümü: `pazar 13`, `kuyruk 11`, `lonca 6`, `köylü hızı 31`, `satıcı pazarlık 16`, `makara 21`, `misina 21`, `kova 31`) ve `server/test-client.ts` geçti.
- **`npm run build`:** Bu görev isteminde `build` çıktısı yer almadı ve komut çalıştırma yasağı nedeniyle yerel olarak çalıştırılamadı (**denenemedi**).
- **`tools/denge-kurallari.ts`:** Değiştirilmediği doğrulandı (`KURAL.azamiBosluk = 3600`, `KURAL.saat = 100`, `KURAL.gocKazanci = 1.3`, `KURAL.gocsuzTavan = 0.97`, `zorunlu().yeniSeviyeler = COST.tool.max > 15` → artık **`true`**).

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

### 2. Mevcut yükseltme tavanlarının artırılması ve 100 saat kurallarının geçmesi — **yapıldı** (otomatik `denge` ve `server:test` geçti)
- **Tavan değişiklik tablosu (`src/data/balance.ts`, `src/game/logic.ts`, `src/game/parse.ts`, `src/game/actions.ts`, `src/ui/Panels.tsx`, `tools/denge-katalog.ts`):**

| Yükseltme / Bina | Eski tavan (`1.21.4`) | Yeni tavan (`1.21.6`) | Eski seviyelerin fiyatı | Ek etki / teknik not |
|---|---:|---:|---|---|
| **Alet** (`COST.tool.max`) | `15` | **`40`** | Değişmedi (1–15: `60 × 2,2^sv`) | `TOOL_AFTER_15` (`baseLvl: 15`, `growth: 1.9`, `bonusPerLvl: 0.03`): 16+ seviyeleri her seviyede +%3 satış değeri (`saleMult`) ve +%3 köylü/işçi hızı (`workerMasteryMult`) verir. `GATHER.yieldTiers` 18/21/24/27/30/35 seviyelerinde 128/256/512/1024/2048/4096'ya uzatıldı (Alet 0 → 2 ödülü değişmedi). `zorunlu().yeniSeviyeler` (`COST.tool.max > 15`) artık **`true`**. |
| **Makara** (`COST.reel.max`) | `20` (`SUB_MAX`) | **`30`** | Değişmedi (`40 × 2,75^sv`) | `actions.ts`, `parse.ts`, `Panels.tsx`, `denge-katalog.ts` `COST.reel.max` kullanıyor (`1.21.6`). `tight(p)` `reel = 30` iken `(30/20)×0,6 = 0,9` ile pozitif kalır. |
| **Misina** (`COST.line.max`) | `20` (`SUB_MAX`) | **`30`** | Değişmedi (`40 × 2,75^sv`) | `actions.ts`, `parse.ts`, `Panels.tsx`, `denge-katalog.ts` `COST.line.max` kullanıyor (`1.21.6`). `bar.ts`/`exhaust.ts` içindeki `1 - line × 0,02` değeri `line = 30` iken `0,4` ile pozitif kalır. |
| **Kova** (`COST.bucket.max`) | `30` | **`50`** | Değişmedi (`25 × 1,8^sv`) | `parse.ts` (`COST.bucket.max`) ve `actions.ts` güncellendi (`1.21.6`). |
| **Pazar** (`BUILDINGS.pazar.max`) | `12` | **`18`** | Değişmedi (`[800, 5.5]`, malzeme büyümesi `1.45`) | `parse.ts` `BUILDING_BY_ID[id].max` ile koruyor (`1.21.5`). |
| **Kuyruk kapasitesi** (`COST.queue.max`) | `10` | **`25`** | Değişmedi (`200 × 2^sv`) | `parse.ts` (`COST.queue.max`) güncellendi (`1.21.5`). |
| **Lonca** (`BUILDINGS.lonca.max`) | `5` (sınıf tavanı `30`) | **`9`** (sınıf tavanı **`50`**) | Değişmedi (`[8000, 9]`, odun/taş `×2`) | `classCap(g) = 5 + lonca × 5` ile `30`'dan `50`'ye yükseldi (`1.21.5`). |
| **Köylü sınıf yükseltmeleri** (`COST.classUp.max`) | `30` | **`50`** | Değişmedi (`300 × 1,6^sv`) | Balıkçı hızı/kıyı kasası, soyucu hızı, hamal hızı/kapasitesi, satıcı hızı, işçi hızı (`1.21.5`). |
| **Satıcı pazarlık** (`COST.haggle.max`) | `15` | **`25`** | Değişmedi (`400 × 1,7^sv`) | `parse.ts`, `actions.ts`, `denge-katalog.ts` güncellendi (`1.21.5`). |

- **Korunan tavanlar:**
  - **Şans (`COST.luck.max` / `SUB_MAX`):** `20` olarak korundu (`effLuck` ve `luckCap` dengesi bozulmadı).
  - **Olta ve Bıçak fiili tavanı:** `Olta Atölyesi` (`max: 4`) ve `Bıçakçı` (`max: 4`) değişmediği için `rodCap` ve `knifeCap` oyunda fiilen **`50`** olarak kaldı (`MAX_LEVEL = 100` sabit olsa da bina tavanı 50'dedir).
  - Göç kilidi ya da "göçle açılır" yazısı eklenmedi.
- **Doğrulama:**
  - `ardai` `npm run denge`: `zorunlu().yeniSeviyeler = true` iken **`✓ Zorunlu denge kuralları tuttu.`** (`göç (40 saatte bir)` profilinde en uzun boşluk `56 dk` (`77.9 sa` anında), en yüksek ilerleme `%92`, 1. tur `%80` = `11.8 sa`, 2. tur `%80` = `3.7 sa`, 3. tur `%80` = `3.1 sa`; göç kazancı `11.8 / 3.4 = 3.51 kat ≥ 1.3`).
  - `ardai` `npm run server:test → geçti`: `server/test.ts` (`yeni tavanlar` bölümü) `pazar 13`, `kuyruk 11`, `lonca 6`, `köylü hızı 31`, `satıcı pazarlık 16`, `makara 21`, `misina 21`, `kova 31` komutlarının sunucuda kabul edildiğini doğruladı.
  - `src/changelog.ts`: `1.21.5` (Pazar, kuyruk, Lonca, köylü) ve `1.21.6` (Makara, misina, kova) sürüm notları eklendi.
- **Açık küçük notlar ve denemeyenler:**
  - **Alet tavanı (`15 → 40`)** için `src/changelog.ts` içine ayrı sürüm notu ve `server/test.ts` içine tekil `buyKnife('tool')` 16+ sunucu testi henüz eklenmemiş.
  - `src/ui/Panels.tsx` (`subRecommend`, satır 119) makara/misina önerisini `SUB_MAX` (20) ile sınırlı tutmaya devam ediyor (olta 50 için ~20 önerisi sürer).
  - `src/game/logic.ts` (`fmt`) en büyük birim olarak `Kt` (10^15) kullanıyor; çok geç oyunda büyük sayıların arayüz okunurluğu, `npm run build`, `npm run test:kayit` (yüksek seviyeli kayıt kodu gidiş-dönüşü) ve tarayıcıda yüksek seviyeli Makara/Misina mini oyun hissi **denenemedi**.

### 3. İlk turda `%80` ilerleme en az 10 saat; ilk toplama kademesi (2 noktada 1) değişmesin — **yapıldı**
- **Yapılanlar:**
  - `src/data/balance.ts`: Oyun hızı yeniden dengelendi (`PRICE.growth = 1.35`, `CLEAN = { mult: 2.0, tidyMult: 2.4, cleanCatch: 1.15 }`, `COST.rod/knife.growth = 1.5`, `MASTERY` `base = 140_000_000_000` ve `growth = 1.06`).
  - `src/data/balance.ts` & `src/game/gatherYield.ts`: İlk toplama kademesi korundu (`GATHER.wood.need = 4`, `GATHER.stone.need = 4`, Alet 0 ödülü `2` → 2 noktada 1; Alet 3/6/9/12/15 → 4/8/16/32/64; 18–35 arası yeni kademeler 128–4096).
- **Doğrulama:** Son `ardai` `npm run denge` çıktısında (`1.21.6` tavan yükseltmesiyle birlikte) ilk tur `%80` ilerleme **`11.8 sa`** (hedef ≥ 10 sa; 1. tur `%50 → 8.8 sa`, `%65 → 9.9 sa`; göç sonrası en iyi ikinci tur `3.4 sa`, kazanç `3.51 kat`, `✓ Zorunlu denge kuralları tuttu.`) ve `npm run server:test → geçti`.
- **Açık küçük notlar:**
  - `src/ui/Panels.tsx` (satır 222) tezgâh açıklamasında hâlâ eski "Soyulmuş balık 2,5 kat, temiz soyma 3 kat eder." metni kalmış (`CLEAN` değerleri `2.0` ve `2.4`).
  - Bu denge değişikliği için `src/changelog.ts` içine ayrı sürüm notu eklenmemiş.
- **Denenemeyenler:** Yeni ilerleme temposu tarayıcıda oynanarak **denenemedi**; denge çıktısının kesik üst satırlarındaki diğer 4 profilin ayrıntılı dönüm noktaları tam görülemedi.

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
- **İstek 1 ve 2 (Ustalık arayüzü ve yüksek tavanlar):** Köy sekmesindeki 4 ustalık satırı ve yükseltilmiş tavanlardaki (Alet 40, Makara/Misina 30, Kova 50, Pazar 18, Kuyruk 25, Lonca 9, sınıf 50, pazarlık 25) büyük sayı (`fmt`) okunurluğu, düğme durumları ve yüksek Makara/Misina seviyelerinde mini oyun hissi.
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
- Yerel `npm run server:test` ve `npm run denge` (yalnız `ardai`'nin ilettiği son çıktıya dayanıldı; ayrıca `server:test` içinde Alet 16+ tekil testi, G3 Ustabaşı, G4/İstek 5 Rehber 3B oku, İstek 4'ün patron/kasa/tüccar/sipariş/koleksiyon tekil yolları ve İstek 7 toplama kamerası için test yok).
- `npx tsx tools/test-perf.ts`, `npm run test:kayit`, `npm run toplama` (**denenemedi**).

---

## Dal, Push ve Yedek Kuralları

- **Push kuralı (zorunlu):** Push gerekiyorsa **yalnız `"gece-2026-12-19"` dalı** kullanılacaktır. **`otopilot`** ve **`main`** dallarına **push yapılmayacaktır** (force push kesinlikle yasaktır).
- **Mevcut oturum durumu (T12):** Bu oturumda komut çalıştırma yasağı nedeniyle hiçbir git komutu çalıştırılmadı; `"gece-2026-12-19"` dalına geçiş/push, yedek etiketi (`yedek-*`) oluşturma veya `sqlite3 .backup` alma işlemleri yapılmadı (çalışma yerel `otopilot` dalında kaldı).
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
| G2 | Göç ve pahalılanan seviyeler | **yapıldı** (otomatik `denge` + `server:test`) | 4 ustalık arayüzü + sunucu komutu + bot eşleşmesi (`1.21.2`), ilk tur `%80` = `11.8 sa` hız ayarı ve tüm tavan yükseltmeleri (`1.21.5`, `1.21.6`, Alet `15→40`) tamamlandı; `zorunlu().yeniSeviyeler = true` iken `npm run denge` (100 saat kuralları, `3.51 kat` göç kazancı) ve `server:test` (`yeni tavanlar`) geçti. `build`, `test:kayit`, Alet 16+ tekil sunucu testi ve tarayıcı **denenemedi**. |
| G3 | Ustabaşı: her istasyonda | **kısmen** | Kodlandı (`1.12.0`); `server:test` senaryosu ve tarayıcı/iki oturum doğrulaması **denenemedi**. |
| G4 | İlk 10 dakika rehberi ve tanıtımlar | **kısmen** | Adımlar, tanıtımlar, girdi durdurma (`1.21.1`) ve 3B hedef oku (`1.21.4`) kodlandı; otomatik test ve tarayıcı/telefon **denenemedi**. |
| G5 | FPS optimizasyonu | **kısmen** | Optimizasyonlar ve `PerfMonitor` kodlandı; önce/sonra draw call, üçgen ve CPU ölçümü **ölçülmedi**; `test-perf.ts` ve tarayıcı **denenemedi**. |
| G6 | Ortak gemi (çok oyunculu) | **kısmen** | Sunucu kuralları `ardai` `server:test` ile geçti (`1.20.0`); iki canlı tarayıcı oturumu ve `hookRecovered` istemci olta kapanışı **denenemedi**. |
| G7 | Gemi adı ekranı kapatıyor | **kısmen** | Kodlandı (`1.19.1`); tarayıcıda 1./3. şahıs görsel doğrulama **denenemedi**. |
| G8 | Kişiselleştirme (Gardırop) | **kısmen** | Katalog, 3B modeller, çok oyunculu görünüm (`1.21.0`), tüm kilitli kazanma yolları + yeni gemi boyaları/bayrakları (`1.21.3`) kodlandı ve `server:test` temel doğrulamayı geçti; tekil diğer kazanma yolları ve tarayıcı/telefon/iki canlı oturum **denenemedi**. |
