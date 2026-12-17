# Oynanabilirlik Denetimi ve Hata Listesi (T1)

> **Kapsam ve Yöntem:** Bu rapor salt kod analizidir; hiçbir kaynak koda veya `DECISIONS.md` dosyasına dokunulmamış, hiçbir shell komutu çalıştırılmamıştır. Tüm akış izlemeleri ve bulgular `src/**`, `tools/denge-botu.ts`, `DECISIONS.md`, `README.md`, `REPORT.md` ve `analiz/T14.md` dosyalarının doğrudan okunmasına dayanır.

---

## 1. Yönetici Özeti

- **İzlenen 9 çekirdek akış:** Yeni oyun, Av, Soy/Soyma, Sat, Köy, Ray, Tekne, Göç ve Kayıt/Yükleme baştan sona koddan izlendi.
- **Toplam bulgu:** **30 bulgu** — **3 Kritik**, **6 Yüksek**, **10 Orta**, **11 Düşük**.
- **En acil 3 kritik hata:**
  1. **K-1 (`store.ts` `fill`):** Aktif kontrat ve ilerlemesi her sayfa yenilemesinde `null` olarak siliniyor.
  2. **K-2 (`state.ts` `freshGame` + `store.ts` `fill`):** Satın alınan tüm `karides` ve `parlak` yemler her sayfa yenilemesinde `0`'a sıfırlanıyor.
  3. **K-3 (`store.ts` `doMigrate`/`resetAll`/`importSave` + `World.ts` `updateBoat`):** Tekne veya soyma modundayken `Tab` ile göç/sıfırlama/içe aktarma yapılırsa `World` sıfırlanmıyor ve oyuncu teknesiz `'boat'` modunda tamamen kilitleniyor (softlock).
- **En acil oynanabilirlik hataları (Yüksek):**
  - `RhythmGame` (13 düzenli balık türü + patron) kancalama tıklamasını ilk karede ıska sayarak otomatik hata ve "temiz av" kaybı veriyor (**Y-1**).
  - Soyma modunda `Space` tuşu balığı soymak yerine `enterCleaning()`'i tekrar çağırıp ilerlemeyi ve seçimi sıfırlıyor (**Y-2**).
  - `kombo50` ("Ritim Ustası") başarımı `Math.min(20, ...)` yüzünden kod gereği imkânsız (**Y-3**).
  - Teknede yakıt bitince `this.fuel = -1` / `Math.max(0, ...)` çakışması her karede sonsuz "Yakıt bitti" toast döngüsü üretiyor (**Y-4**).
  - Göç sonrası `meta.log` ve `meta.museum` korunduğu için yeni turda keşif/müze itibar kaynakları (~450–785 itibar) kalıcı olarak tükeniyor (**Y-5**).
  - `balance.ts` içinde `oltaAtolyesi`/`bicakci` 52× sikke büyümesi ve yüksek malzeme × `surge` maliyetleri hâlâ duruyor (**Y-6**).
- **`DECISIONS.md` "Olsun" uyumu:** 5 ana maddeden 3'ü **`var`**, 2'si **`yarım`** (alt kırılımlarda: 10 **`var`**, 3 **`yarım`**, 1 **`eksik`** — Gemini arayüz ikon seti ve doğrulanmış harici asset kullanımı). "Olmasın" ve "Kısıtlar" maddelerinde ihlal yok.

---

## 2. `DECISIONS.md` "Olsun" Maddeleri Denetimi (`var` / `eksik` / `yarım`)

### 2.1 "Olsun" Maddeleri Tablosu

| # | `DECISIONS.md` "Olsun" Maddesi | Durum | Koddan Kanıt (Dosya, Fonksiyon, Satır) |
|---|---|---|---|
| **1** | **3D, 1. ve 3. kişi, low-poly stil; grafik kalitesi yükseltilecek (Gemini assetleri)** (`DECISIONS.md:3`) | **yarım** | Alt kırılımlar: 3D/kamera/low-poly **`var`**, Gemini assetleri ve grafik cilası **`yarım`** / **`eksik`**. |
| 1a | └ 3D motor ve ada sahnesi | **var** | `src/three/World.ts` (`constructor`, `loop`, L127-230, L1205-1232), `src/three/scenery.ts` (`buildScenery`, L271-460), `src/three/fishMesh.ts` (`makeFish`, L24-111). |
| 1b | └ 1. ve 3. kişi kamera | **var** | `src/game/ui.ts` (`UiState.view`, L19), `src/three/World.ts` (`toggleView`, `updatePlayer`, `updateCamera`, L308-312, L851-871, L913-953), `src/App.tsx` (`App`, L69). |
| 1c | └ Low-poly stil | **var** | `src/three/models.ts` (`makePine`, `makeLeafy`, `makeRock`, `makeCharacter`, `makeBoat`, `makeBuilding`, L73-191, L219-526), `src/three/scenery.ts` (`makeWater` flatN+smoothN, L81-83). |
| 1d | └ Grafik kalitesi yükseltilecek (Gemini assetleri) | **yarım** | **Var:** `EffectComposer` + `UnrealBloomPass` + `ACESFilmicToneMapping` + PMREM (`World.ts:130-167`), su shader (`scenery.ts:53-121`), `src/three/textures.ts` (`findAssetUrl`, `getTexture`, L7-208) ve `scenery.ts`/`models.ts` doku bağlantıları, 3D ayıklayıcı ve soyma makinesi (`models.ts:320-347`, `village.ts:119-124`). **Eksik:** Gemini arayüz ikon seti **`eksik`** (`App.tsx:50-65`, `Panels.tsx:452-455`, `balance.ts:43-58, 84-95` ham emoji); `textures.ts:171-188` dosya yoksa sessizce prosedürel `CanvasTexture`'a düşüyor; ağaç gövdesi/kaya/tezgâh/tekne dokusuz (`models.ts:71, 219-256`); kalite ayarı sayfayı yeniliyor (`Panels.tsx:433`); `glowMats` ve `makeLabel` kaynak sızıntısı var (**O-10**). |
| **2** | **Slot tabanlı geliştirmeler (köy, ray hattı dahil); NPC'ler sınıf olarak yükseltilir** (`DECISIONS.md:4`) | **var** | Alt kırılımların tamamı kodda kurulu (bkz. 2a–2c). |
| 2a | └ Slot tabanlı köy geliştirmeleri | **var** | `src/data/balance.ts` (`BUILDINGS`, L83-96), `src/three/layout.ts` (`BENCHES`, `SLOTS`, `KULUBE_SLOTS`, L67-82), `src/three/village.ts` (`sync`, L78-110), `src/game/actions.ts` (`build`, `buyBench`, L338-358), `src/ui/Panels.tsx` (`Koy`, L150-164). |
| 2b | └ Slot tabanlı ray hattı | **var** | `src/three/layout.ts` (`RAIL_ROUTES`, `MARKET_RAIL`, `SORTER_SLOT`, `MACHINE_SLOTS`, L104-119), `src/three/village.ts` (`sync`, L112-138), `src/game/actions.ts` (`buyLine`, `buyRailExtra`, `railUp`, `buyMachine`, `machineUp`, L428-456), `src/game/tick.ts` (`tick`, L104-151). *(Hatalar: **O-5**, **D-2**.)* |
| 2c | └ NPC'ler sınıf olarak yükseltilir | **var** | `src/game/state.ts` (`Game.npc`, L52-58), `src/game/actions.ts` (`hire`, `classUp`, `assignFisher`, `assignWorker`, L379-420), `src/ui/Panels.tsx` (`Koyluler`, L167-228). *(Hata: **O-7**.)* |
| **3** | **Akış: tut, soy ya da soyma, sat, köyü geliştir** (`DECISIONS.md:5`) | **var** | Tut (`World.ts:400-587`, `actions.ts:115-162`), soy/soyma seçimi (`World.ts:590-712`, `actions.ts:165-181`, `tick.ts:25-30`, `Panels.tsx:254-266, 474-475`), sat (`actions.ts:184-203`, `Panels.tsx:466-498`), köyü geliştir (`actions.ts:351-376`, `village.ts:74-202`). *(Oynanabilirlik/tempo hataları: **Y-1**, **Y-2**, **Y-3**, **Y-6**, **O-4**, **O-8**.)* |
| **4** | **Çeşitli mini oyunlar, olta sekmesi, tüketilebilir yem, gün-gece/hava, kontratlar, çift para birimi** (`DECISIONS.md:6`) | **yarım** | 3 alt madde **`var`**, 3 alt madde kritik kayıt/ses açıkları nedeniyle **`yarım`** (bkz. 4a–4f). |
| 4a | └ Çeşitli mini oyunlar | **var** | `src/three/minigames.ts` (`BarGame`, `TensionGame`, `RhythmGame`, `DashGame`, `BossGame`, L83-366), `src/data/fish.ts` (`RAW`, L26-82), soyma kesim oyunu (`World.ts:615-639, 1128-1135`). *(Hatalar: **Y-1**, **O-4**, **D-6**.)* |
| 4b | └ Olta sekmesi | **var** | `src/game/ui.ts` (`Tab`, L5), `src/ui/Panels.tsx` (`Olta`, L66-126: olta seviyesi, makara, misina, şans, kova, 4 olta modeli, 4 yem türü, 5 bölge). |
| 4c | └ Tüketilebilir yem | **yarım** | Veri modeli, satın alma, kuşanma, atışta 1 tüketim ve HUD göstergesi mevcut (`balance.ts:49-59`, `state.ts:46, 94`, `actions.ts:294-322`, `World.ts:426, 435, 446, 449`, `Panels.tsx:94-113`, `App.tsx:43, 61`). **Yarım nedeni:** **K-2** yüzünden `karides` ve `parlak` yemler her kayıt yüklemesinde `0`'a siliniyor. |
| 4d | └ Gün-gece / hava | **yarım** | Görsel döngü, fenerler, `clear`/`fog`/`rain`/`storm` geçişi, yağmur çizgileri ve açık deniz fırtınası var (`World.ts:772-780, 970-1089`, `App.tsx:37-39, 65`). **Yarım nedeni:** `src/audio.ts` (`update`, L126-149) ve `World.ts:1088` yalnız `storm` değişkenini kullanıyor; normal yağmur (`rainAmt`) ve sis (`fogAmt`) ayrı ortam sesi üretmiyor, hava/bölgeye uyarlanır müzik katmanı yok. |
| 4e | └ Kontratlar | **yarım** | Erken oyundan itibaren açık kontratlar (`state.ts:19-32, 68`, `actions.ts:34-97, 240-268`, `Panels.tsx:324-345`, `App.tsx:53-57`) + Lonca siparişleri (`tick.ts:65-78, 176-181`, `actions.ts:221-239`, `Panels.tsx:348-355`) var. **Yarım nedeni:** **K-1** yüzünden aktif kontrat ve ilerlemesi her sayfa yenilemesinde siliniyor; ayrıca teklifler olta seviyesiyle yenilenmiyor (**D-5**). |
| 4f | └ Çift para birimi | **var** | Sikke (`coins`) ve Deniz İncisi (`meta.pearls`): üst HUD'da ikisi de görünür (`App.tsx:51-52`), Pano'da açıklama var (`Panels.tsx:319-323`), kontrat ve göçten inci kazanılır (`actions.ts:262, 493`), Göç sekmesinde kalıcı yeteneklere harcanır (`actions.ts:480-487`, `Panels.tsx:410-414`). |
| **5** | **Çevrimdışı kazanç en fazla %10** (`DECISIONS.md:7`) | **var** | `src/data/balance.ts` (`OFFLINE`, L176: `eff: 0.06, talentEff: 0.01, maxEff: 0.1`; `TALENTS[offline]`, L129: `max: 4`), `src/game/logic.ts` (`offlineEff`, L132: `Math.min(0.1, ...)`), `src/game/store.ts` (`simulateAway`, L382-392), `src/ui/Panels.tsx` (`Ayarlar`, L439). |

### 2.2 "Olmasın" ve "Kısıtlar" Uyum Kontrolü (`DECISIONS.md:8-12`)

- **Tetris envanter, bayatlama/çürüme, pişirme/tütsü/konserve, karmaşık üretim zinciri:** Yok — tam uyumlu (`src/game/state.ts:5-6`, `src/game/tick.ts`).
- **Komşuluk bonuslu kasaba, yüzen üs, sualtı şehri, pasif tuzak/sepet:** Yok — tam uyumlu (`src/three/layout.ts:69-82`, `src/data/fish.ts:18-24`, `src/game/tick.ts:85-101`).
- **Ürün yönünü değiştiren öneriler onay listesine yazılır (`DECISIONS.md:12`):** Uyumlu; bu raporda yalnızca mevcut kod hataları ve `DECISIONS.md` kapsamındaki açıklar listelenmiştir.

---

## 3. Akış Bazlı Kod İzleme (9 Akış)

### 3.1 Yeni Oyun Akışı
- **Kod yolu:** `src/main.tsx:5` → `src/App.tsx:22-34, 133-142` → `src/game/store.ts:351-363` (`load`) → `src/game/state.ts:87-120` (`freshGame`) → `src/game/actions.ts:76-84` (`ensureContractOffers`) → `src/three/World.ts:127-230, 1205-1232` (`World.constructor`, `loop`).
- **Gözlenen davranış:**
  - Kayıt yoksa `freshGame()` 0 sikke, sv 1 olta/bıçak, `yemsiz` seçili yem (`counts: { solucan: 5 }`), 10 kapasiteli kova ve 3 başlangıç kontrat teklifiyle başlar.
  - Oyuncu `SPOT.spawn (0, 40)` noktasında `yaw = Math.PI` (köye doğru) doğar; iskele güneyde (`z = 54.5..81.5`).
  - Başlangıç modalı (`!ui.started`) tıklanınca `audio.start()` ve `setUi({ started: true })` çalışır.
- **Saptanan sorunlar:** **O-2** (karşılama ve çevrimdışı modalları açıkken klavye/hareket/simülasyon arka planda çalışıyor), **K-3** (`resetAll()` `World` durumunu sıfırlamıyor).

### 3.2 Av Akışı
- **Kod yolu:** `src/three/World.ts:333-397` (`scanZones`, `canFishHere`) → `startAim()` (L401-422) → `cast()` (L424-442) → `rollBite()` (L443-450) → `hook()` (L451-462) → `updateFishing()` (L501-587) → `land()` / `escapeFish()` (L463-491) → `src/three/minigames.ts:23-366` → `src/game/actions.ts:115-162, 306-322` (`catchFish`, `escaped`, `weird`, `consumeBait`).
- **Gözlenen davranış:**
  - İskelenin ikinci yarısında (`pa.t > pa.pier.len * 0.5`) veya durgun teknede (`|boatSpeed| < 1.5`) `[E]`/`Space`/tık ile nişan (`aim`) başlar.
  - `cast()` aktif yemi 1 azaltır (`consumeBait`), güç barı yeşil aralıktaysa (`[0.68, 0.86]`) bekleme süresini yarılar; rüzgârlı kıyı, olta modeli ve yem çarpanlarını uygular.
  - `waiting` → `bite` (`1.4 sn`) → `hook()`: `%2` tuhaf av (`weird`), olta seviyesinden düşük Normal/İri balıkta doğrudan `land(false)`, diğerlerinde 4 mini oyundan biri (patron balıklarda 3 aşamalı `BossGame`).
  - `land()` `act.catchFish()` ile balığı `kova` veya `hold`'a ekler, ansiklopedi/itibar/başarım/kontrat ilerlemesini işler.
- **Saptanan sorunlar:** **Y-1** (`RhythmGame` kare-0 ıskası), **O-1** (teknede `[E] Tekrar at` bozuk), **O-3** (`Tab` açınca av/mini oyun duraklamıyor), **K-2** (yemlerin yüklemede silinmesi), **D-6** (pointer lock açıkken `Hamle` tıklama ipucu etkisiz).

### 3.3 Soy / Soyma Akışı
- **Kod yolu:** `src/three/World.ts:360-367` (`scanZones`) → `enterCleaning()` (L590-596) → `benchTarget()` (L603-613) → `cleanDown()` / `sliceMove()` / `strike()` (L621-679) → `updateCleaning()` (L680-712) → `leaveCleaning()` (L597-601) → `src/game/actions.ts:165-181` (`cleanDone`, `combo`) → `src/game/logic.ts:86-93` (`clicksFor`, `clickPower`, `critChance`, `autoRate`) → `src/App.tsx:40-41, 90-109`.
- **Gözlenen davranış:**
  - Soyma isteğe bağlıdır: oyuncu balığı çiğ satabilir (`×1`) veya tezgâhta soyup `×2.5` (kesintisiz ritimle temiz soyma `×3`) kazanabilir.
  - `yassi`/`uzun`/`yilan`/`ahtapot`/`kalamar` türlerinde sürüklemeli kesik çizgi oyunu, diğerlerinde tıklama/basılı tutma (`auto`) çalışır.
  - Oyuncu tezgâhtayken `tick(..., playerAtBench = true)` bir NPC soyucuyu duraklatır (`tick.ts:118`).
- **Saptanan sorunlar:** **Y-2** (`Space` tuşu `enterCleaning`'i tetikleyip ilerlemeyi sıfırlıyor), **Y-3** (`kombo50` başarımı 20 tavanı yüzünden imkânsız), **O-4** (kesim balıklarında 0.95 sn zaman aşımı 2.0 sn pencereyi bozuyor), **D-8** (`cleanOut` doluyken yan liste seçimi 3D tezgâhla uyumsuz + `auto` döngüsünde hayalet darbe).

### 3.4 Sat Akışı (Pazar, Siparişler, Kontratlar)
- **Kod yolu:** `src/three/World.ts:368-369` → `src/ui/Panels.tsx:313-358, 466-498` (`Pano`, `Pazar`) → `src/game/actions.ts:34-97, 184-203, 221-268, 360-366` (`sell`, `deliver`, `acceptContract`, `cancelContract`, `claimContract`, `buyMat`) → `src/game/logic.ts:15-49, 150-153` (`rawValue`, `saleMult`, `marketBudget`, `marketPay`, `matPrice`) → `src/game/tick.ts:65-78, 153-163, 176-183`.
- **Gözlenen davranış:**
  - `Pazar` panelinde kovanın tamamı, yalnız soyulmuşlar, tek yığın veya NPC `market` stoğu satılabilir; malzeme (`+1` / `+10`) alınabilir.
  - Dakikalık tam fiyat bütçesi (`300 × 5^pazar`) aşılırsa fazla kısım yarı fiyata ödenir.
  - `Pano`'da 3 kontrat teklifinden biri seçilip tamamlandığında sikke + deniz incisi + itibar alınır; `Lonca` sv 1'den sonra süreli siparişler gelir ve `kova + market + cleanOut` üzerinden teslim edilir.
- **Saptanan sorunlar:** **K-1** (aktif kontrat her yüklemede siliniyor), **O-8** (`g.mUsed` sınırsız birikerek pazarı uzun süre yarı fiyata kilitliyor), **D-1** (`tick.ts` `ruzgarli` çarpanını bütçe yenilemesinde yoksayıyor), **D-3** (`+10` malzeme alımında `surge` toplamı kontrol edilmiyor), **D-5** (kontrat teklifleri seviye atlayınca yenilenmiyor).

### 3.5 Köy Akışı (Binalar, Malzeme, Köylüler, Müze)
- **Kod yolu:** `src/data/balance.ts:62-101` → `src/game/logic.ts:94-159` → `src/game/actions.ts:338-420` (`buyBench`, `build`, `gather`, `buyMat`, `donate`, `hire`, `classUp`, `assignFisher`, `assignWorker`) → `src/game/tick.ts:85-101, 165-171` → `src/three/World.ts:370-388, 715-727` (`gather`) → `src/three/village.ts:74-248` (`Village.sync`, `update`) → `src/ui/Panels.tsx:150-228, 360-395` (`Koy`, `Koyluler`, `Defter`).
- **Gözlenen davranış:**
  - İtibar biriktikçe köy seviyesi 1→10 artar ve 12 bina açılır; kilit açılmış arsalar 3D sahnede tabela ile belirir, kurulunca 3D bina ve engel çemberi eklenir.
  - Odun/taş koru ve taşlıkta elle toplanabilir, pazardan alınabilir veya işçilere bırakılabilir (demir `Taş Ocağı` sv 3'te işçilerle veya pazardan).
  - 5 NPC sınıfı kulübe kapasitesi (`kulube × 2`) içinde alınır ve sınıf bazlı yükseltilir (tavan `5 + lonca × 5`).
- **Saptanan sorunlar:** **Y-6** (`oltaAtolyesi`/`bicakci` 52× büyüme ve yüksek malzeme × `surge` duvarı), **O-7** (`assignFisher` `npcBoats` kontrolsüz, `tick` tekneleri düşük bölgeye öncelikli veriyor), **O-10** (`glowMats` ve `makeLabel` bellek/GPU sızıntısı), **D-4** (`donate()` en ucuz yerine rastgele değerli balığı bağışlayabiliyor), **D-10** (`Deniz Feneri` tabelası kule içinde).

### 3.6 Ray Akışı (Hatlar, Pazar Rayı, Ayıklayıcı, Soyma Makinesi, Hamallar)
- **Kod yolu:** `src/data/balance.ts:92, 117-123` → `src/game/logic.ts:126-128, 145-149` (`porterRate`, `railRate`, `lineCost`) → `src/game/actions.ts:422-456` (`buyCart`, `buyLine`, `buyRailExtra`, `railUp`, `buyMachine`, `machineUp`, `setRule`) → `src/game/tick.ts:25-56, 103-151, 194-202` (`destOf`, `moveFromShore`, `moveCleaned`, `tick`, `bottleneck`) → `src/three/layout.ts:104-121` → `src/three/village.ts:112-141, 221-241` → `src/ui/Panels.tsx:241-290` (`Hat`).
- **Gözlenen davranış:**
  - Hamallar el arabasıyla (`×3`) kıyı→balıkhane→pazar taşır. `Ray Atölyesi` sv 1'de bölge ray hatları, sv 2'de pazar rayı ve ayıklayıcı (`rawBelow`, `normalRaw`), sv 3'te 5 adede kadar soyma makinesi açılır; tamamının 3D modelleri ve hareketli vagonları sahnede görünür.
- **Saptanan sorunlar:** **O-5** (soyma makinesi `p.level < machineLvl` yüzünden sv 1'de hiçbir balığı, sv 50'de sv 50 balığı soyamıyor), **D-2** (`rawBelow = 51` yüklemede 50'ye kırpılıyor), **D-11** (hamal taşımada `r = 0..4` sırası düşük seviyeli kıyıyı öne alıyor).

### 3.7 Tekne Akışı
- **Kod yolu:** `src/data/balance.ts:93, 103-115` → `src/game/logic.ts:110-113` (`holdCap`, `holdUsed`, `boatRange`, `boatSpeed`) → `src/game/actions.ts:458-477` (`buyHull`, `boatUp`, `buyNpcBoat`) → `src/three/World.ts:337-355, 403-408, 730-796` (`enterBoat`, `leaveBoat`, `updateBoat`) → `src/ui/Panels.tsx:292-311, 500-525` (`Tekne`, `Aktarim`) → `src/App.tsx:59, 72-78`.
- **Gözlenen davranış:**
  - `Tersane` sv 1 ile Sandal alınır; ana iskelenin ucundan `[F]` ile binilir, WASD ile sürülür. 95 m'de Açık Deniz (sv 31–40), 190 m'de ve 3. kademe gövdede Derin Çukur (sv 41–50; gece için Fener gerekli) açılır.
  - Uzak bantlarda periyodik fırtına başlar (çekme zorlaşır, iri/nadir şansı artar). İskeleye `< 9 m` yaklaşınca `[F]` ile yanaşılır; ambarda balık varsa `Aktarim` açılır.
- **Saptanan sorunlar:** **K-3** (teknedeyken göç/sıfırlamada softlock), **Y-4** (yakıt bitince sonsuz toast döngüsü), **O-1** (`[E] Tekrar at` çalışmıyor), **O-6** (`shore4` erişimsiz ve tekneye binmeden ambara erişim yok), **O-7** (NPC tekne dağıtımı), **D-9** (dünya sınırı yok ve mesafe göstergesi eksik).

### 3.8 Göç Akışı
- **Kod yolu:** `src/data/balance.ts:101, 125-143` (`MIGRATE_VLVL`, `TALENTS`, `TRAITS`) → `src/game/logic.ts:131-132, 161` (`offlineLimit`, `offlineEff`, `pearlsForMigrate`) → `src/game/actions.ts:480-502` (`buyTalent`, `migrate`) → `src/game/store.ts:409-413` (`doMigrate`) → `src/ui/Panels.tsx:397-417` (`Goc`).
- **Gözlenen davranış:**
  - Köy seviyesi 8 (`1500 rep`) olunca yeni kıyıya göç açılır; `floor(sqrt(earned)/500)` deniz incisi verilir, yeni rastgele kıyı özelliği seçilir, `meta` (inci, yetenekler, müze, şapkalar, başarımlar, ansiklopedi, rekorlar) korunarak `freshGame` başlatılır.
- **Saptanan sorunlar:** **K-3** (`doMigrate()` sonrası `World` sıfırlanmıyor — softlock), **Y-5** (`meta.log`/`meta.museum` kalıcı olduğundan yeni turda itibar kaynakları tükeniyor), **Y-6** (mevcut `balance.ts` ile ilk göçe ulaşım aşırı gecikiyor), **D-1** (`ruzgarli` özelliği pazar yenilemesinde eksik).

### 3.9 Kayıt / Yükleme Akışı
- **Kod yolu:** `src/game/store.ts:9-426` (`fill`, `sanitizeStock`, `sanitizeContract`, `sanitizeGame`, `migrateV1`, `parseSave`, `load`, `save`, `simulateAway`, `doMigrate`, `resetAll`, `exportSave`, `importSave`) → `src/three/World.ts:246-249, 1216` (`visibilitychange`, periyodik `bump`) → `src/ui/Panels.tsx:419-450` (`Ayarlar`) → `src/App.tsx:122-131`.
- **Gözlenen davranış:**
  - `localStorage` (`balikhane-kayit-v2`, eski `v1` göç desteğiyle) her 15 sn'de, `pagehide` ve `visibilitychange` olaylarında kaydedilir; Base64 metinle dışa/içe aktarım ve tam sıfırlama vardır.
  - Kapalı/gizli kalma süresi `>= 60 sn` ise `simulateAway()` `offlineLimit` ve en fazla `%10` `offlineEff` ile `tick()` koşturur.
- **Saptanan sorunlar:** **K-1** (aktif kontrat siliniyor), **K-2** (`karides`/`parlak` yemler siliniyor), **K-3** (`importSave`/`resetAll` `World`'ü sıfırlamıyor), **O-2** (`offlineReport` modalında arkaya girdi sızması), **O-9** (`sanitizeGame` yetenek tavanlarını ve NPC dağılım toplamlarını kırpmıyor), **D-2** (`rawBelow = 51` 50'ye kırpılıyor), **D-7** (gelecek tarihli `seen` çevrimdışı kazancı kalıcı kapatıyor).

---

## 4. Önceliklendirilmiş Hata Listesi

### Kritik (Veri Kaybı / Softlock)

| ID | Akış | Dosya | Fonksiyon | Önem | Bulgu ve Kanıt | Önerilen Düzeltme |
|---|---|---|---|---|---|---|
| **K-1** | Kayıt/Yükleme, Sat | `src/game/store.ts` (L20, L345), `src/game/state.ts` (L112) | `fill()`, `parseSave()`, `freshGame()` | **Kritik** | `freshGame().contract` `null` olduğu için `fill()` satır 20 (`typeof saved === 'string' \|\| saved === null`) nesne biçimindeki aktif kontratı her yüklemede `null` döndürerek siliyor. | `fill()` satır 20'de `isRecord(saved)` nesnelerinin de geçmesine izin ver (`saved === null \|\| typeof saved === 'string' \|\| isRecord(saved)`); ardından `sanitizeGame` `meta.trait` ve `sanitizeContract` doğrulamasını zaten yapıyor. |
| **K-2** | Kayıt/Yükleme, Av | `src/game/state.ts` (L94), `src/game/store.ts` (L25-31, L109-120) | `freshGame()`, `fill()`, `sanitizeGame()` | **Kritik** | `freshGame().bait.counts` yalnızca `{ solucan: 5 }` içeriyor (`keys.length === 1`). `fill()` yalnız `base` anahtarlarını kopyaladığı için satın alınan tüm `karides` ve `parlak` yemler her sayfa yenilemesinde `0`'a sıfırlanıyor ve seçili yem `yemsiz`'e düşüyor. | `freshGame()` içinde tüm yem anahtarlarını (`{ solucan: 5, karides: 0, parlak: 0 }`) açıkça tanımla; ek olarak yeni eklenebilecek yem türleri için `parseSave`/`sanitizeGame`'de `bait.counts` ham kayıttan okunacak şekilde koruma ekle. |
| **K-3** | Yeni Oyun, Göç, Tekne, Soyma, Kayıt/Yükleme | `src/game/store.ts` (L409-426), `src/three/World.ts` (L301-306, L754-760, L1205-1232) | `doMigrate()`, `resetAll()`, `importSave()`, `updateBoat()`, `openPanel()` | **Kritik** | `G` nesnesi değiştiğinde `World` iç durumu (`pos`, `boatMode`, `ui.mode`, `bench`, `phase`, `stormOn`, `fuel`) sıfırlanmıyor. Tekne modundayken `Tab` ile göç/sıfırlama yapıldığında `g.boat.hull === 0` olunca `updateBoat()` `if (!this.boat) return;` ile çıkıyor; oyuncu `'boat'` modunda hareket edemeden tamamen kilitleniyor. | `store.ts` `hooks` üzerine `worldReset` ekle (veya `World.loop` içinde `this.lastG !== g` kontrolü yap); tetiklendiğinde `endFishing()`, `leaveCleaning()`, `boatMode = false`, `stormOn = false`, `setUi({ mode: 'walk', storm: false, pick: null })`, `pos = SPOT.spawn`, `boatPos = SPOT.boat`, `fuel = boatRange(g) * 3` ve `village.sync(g)` çalıştır. |

### Yüksek (Çekirdek Oynanabilirlik ve İlerleme Kırıkları)

| ID | Akış | Dosya | Fonksiyon | Önem | Bulgu ve Kanıt | Önerilen Düzeltme |
|---|---|---|---|---|---|---|
| **Y-1** | Av | `src/three/World.ts` (L319-330, L451-462, L536-548), `src/three/minigames.ts` (L206-221) | `action()`, `hook()`, `updateFishing()`, `RhythmGame.update()` | **Yüksek** | `bite` aşamasında kancalama tıklaması/tuşu `this.tap = true` bırakıyor ve aynı karede `phase = 'reeling'` ile `RhythmGame` açılıyor. `loop()`'ta `this.tap` temizlenmeden `RhythmGame.update()` çalıştığı için (`a=0, target=2`) 13 düzenli türde ve patron aşamalarında ilk karede otomatik 1 ıska yazılıyor ve `clean = false` oluyor. | `hook()` sonunda `this.tap = false; this.dir = 0;` sıfırla (veya `this.tap = true` atamasını yalnızca `this.phase === 'reeling'` durumuna sınırla). |
| **Y-2** | Soy/Soyma | `src/three/World.ts` (L262, L319-330, L590-596, L874) | `keydown`, `action()`, `enterCleaning()`, `updatePlayer()` | **Yüksek** | `enterCleaning(i)` `this.zoneE`'yi temizlemediği ve `cleaning` modunda `scanZones()` çalışmadığı için soyma sırasında `Space` basmak `action()` üzerinden yeniden `enterCleaning(i)` çağırıyor; bu da `this.work = 0` ve `pick: null` yaparak mevcut ilerlemeyi ve seçimi sıfırlıyor. | `enterCleaning()` içinde `this.zoneE = null; this.zoneF = null;` temizle; `action()` başına `if (ui.mode === 'cleaning') { if (!this.isSlice()) this.cleanDown(); return; }` ekle. |
| **Y-3** | Soy/Soyma | `src/three/World.ts` (L647), `src/game/actions.ts` (L178-181), `src/data/balance.ts` (L162) | `strike()`, `combo()` | **Yüksek** | `World.ts:647` `this.combo = Math.min(20, this.combo + 1)` ile komboyu 20'de kesiyor; `actions.ts:180` (`kombo50`) ise `n >= 50` istiyor. Başarım ve +%1 kalıcı bonusu imkânsız. | `this.combo` artışındaki `20` üst sınırını kaldır; güç ve yazı boyutu formülünde gerekirse `Math.min(20, this.combo)` ile ayrı sınır uygula. |
| **Y-4** | Tekne | `src/three/World.ts` (L769-770) | `updateBoat()` | **Yüksek** | Yakıt 0 olunca `this.fuel = -1` atanıyor, ancak bir sonraki karede satır 769 `Math.max(0, this.fuel - ...)` değerini tekrar `0`'a çekiyor; satır 770 her karede yeniden `'Yakıt bitti'` toast'ı patlatıyor. | `private fuelWarned = false;` ayrı bayrak ekle (`enterBoat()`'ta `false`, yakıt 0'a ulaşınca tek sefer toast verip `true` yap); `this.fuel` alt sınırını `0` tut. |
| **Y-5** | Göç, Köy | `src/game/actions.ts` (L121-124, L368-376, L489-501) | `catchFish()`, `donate()`, `migrate()` | **Yüksek** | Göçte `g.rep = 0` olurken `g.meta.log` ve `g.meta.museum` korunduğu için 2. turdan itibaren yeni tür/boy yakalama ve müze bağışından hiç itibar gelmiyor (~450–785 itibar kalıcı olarak kayboluyor), Köy sv 2–8 ilerlemesi 1. tura göre ağırlaşıyor. | Tur bazlı keşif listesi (`g.runLog`) ile her turda ilk yakalanan türden yeniden itibar ver (`meta.log` ansiklopedi için kalıcı kalsın) veya göç sayısına bağlı itibar bonusu ekle. |
| **Y-6** | Köy, Tekne, Ray, Göç | `src/data/balance.ts` (L62-123), `src/game/logic.ts` (L150-153) | `BUILDINGS`, `COST`, `VILLAGE_REP`, `BOAT`, `RAIL`, `matPrice()` | **Yüksek** | `oltaAtolyesi` ve `bicakci` sikke büyümesi `52×` (`Sv 3 = 8.11M/9.46M 🪙`), `Tersane`/`Müze`/`Taş Ocağı` malzeme istekleri (`200–400`) `matPrice` surge ile karesel patlıyor (`analiz/T14.md`: 8.0 sa ölü bekleme, 80 sa sonunda Tersane/Tekne/Ray/Göç kapalı; önerilen sayılar `balance.ts`'ye uygulanmamış). | `balance.ts`'deki `oltaAtolyesi`/`bicakci` büyüme (~30×), yüksek malzeme taban/büyüme, `COST.rod`/`knife` (1.45) ve `VILLAGE_REP` sayılarını dengele; ardından `npm run denge` ile doğrula. |

### Orta (Bozuk Etkileşim, Mantık Tutarsızlığı, Bellek Sızıntısı)

| ID | Akış | Dosya | Fonksiyon | Önem | Bulgu ve Kanıt | Önerilen Düzeltme |
|---|---|---|---|---|---|---|
| **O-1** | Av, Tekne | `src/three/World.ts` (L328, L392-397, L411) | `canFishHere()`, `action()`, `startAim()` | **Orta** | Teknedeyken `startAim()` `ui.mode = 'fishing'` ve `this.boatMode = true` yapar. Av sonunda `[E] Tekrar at` basıldığında `canFishHere()` yalnız `ui.mode === 'boat'` baktığından `false` döner ve avı kapatır. | `canFishHere()` satır 394'ü `if (ui.mode === 'boat' \|\| this.boatMode) return true;` yap. |
| **O-2** | Yeni Oyun, Kayıt/Yükleme | `src/three/World.ts` (L250-294, L810, L1213), `src/App.tsx` (L122-142) | `bind()`, `updatePlayer()`, `loop()`, `App()` | **Orta** | `!ui.started` (karşılama ekranı) veya `offlineReport !== null` açıkken `ui.panel` `null` kaldığı için `WASD`, `E`, `Space`, `Tab`, `V` ve simülasyon arkada çalışmaya devam ediyor. | `World` içinde `isBlocked()` kontrolüne `!ui.started` ve `!!offlineReport` ekle; modal açıkken hareket, etkileşim, pointer lock ve `Tab` engellensin. |
| **O-3** | Av | `src/three/World.ts` (L254, L501-587, L1220) | `keydown`, `loop()`, `updateFishing()` | **Orta** | Av sırasında (`waiting`, `bite`, `reeling`) `Tab` ile yönetim paneli açıldığında `updateFishing(dt)` akmaya devam eder; oyuncu paneldeyken balık kaçar ve yem boşa gider. | `loop()` içinde `if (!getUi().panel) this.updateFishing(dt);` ile panel açıkken av/mini oyun duraklatılsın. |
| **O-4** | Soy/Soyma | `src/three/World.ts` (L636, L697) | `sliceMove()`, `updateCleaning()` | **Orta** | Kesim (`SLICE_SHAPES`) balıklarında `sliceMove()` `2.0 sn` kombo penceresi verirken `updateCleaning()` satır 697 sabit `0.95 sn`'de komboyu ve `tidyBroken`'ı bozuyor; 14 türde `×3` temiz soyma bonusu haksız kaybediliyor. | `updateCleaning()` satır 697'de zaman aşımını `this.isSlice() ? 2.2 : 0.95` yap. |
| **O-5** | Ray | `src/game/tick.ts` (L136), `src/game/state.ts` (L106), `src/game/actions.ts` (L452), `src/ui/Panels.tsx` (L284-286) | `tick()`, `freshGame()`, `machineUp()`, `Hat()` | **Orta** | `p.level < g.rail.machineLvl` sıkı eşitsizliği nedeniyle 500.000 🪙'ye yeni alınan makine (`machineLvl = 1`) hiçbir balığı soyamıyor (`p.level < 1` hep yanlış); ayrıca `machineLvl` tavanı `g.knife.lvl <= 50` olduğu için sv 50 balıklar da asla soyulamıyor. | `tick.ts:136` koşulunu `p.level <= g.rail.machineLvl` yap ve `Panels.tsx:284-286` açıklamasını buna göre güncelle. |
| **O-6** | Tekne, Ray | `src/ui/Panels.tsx` (L308, L500-523), `src/three/World.ts` (L354-359) | `Aktarim()`, `Tekne()`, `scanZones()` | **Orta** | `shore4` (Derin Çukur liman kasası) `Aktarim` `choices` dizisinde hiç yok (UI'dan ulaşılamıyor); `shore3` yalnız tekneden inerken açılıyor; `Tekne` sekmesinde ambar görünüyor ama aktarım düğmesi yok (ambarı boşaltmak için tekrar tekneye binip inmek gerekiyor). | `Aktarim` `choices` içine iskele/tekne bağlamında `hold`, `shore0`, `shore3`, `shore4` (açık olanlar) ekle; `Tekne` sekmesindeki ambar listesine "Kovaya al" ve "Liman kasasına boşalt" düğmeleri koy. |
| **O-7** | Köy, Tekne | `src/game/actions.ts` (L404-414), `src/game/tick.ts` (L86-91) | `assignFisher()`, `tick()` | **Orta** | `assignFisher` `r >= 3` için `g.boat.npcBoats` kontrolü yapmıyor; teknesiz atanan balıkçı sessizce 0 üretim yapıyor. Yetersiz teknede `tick()` tekneleri `r = 3`'e verip daha değerli `r = 4`'ü boş bırakıyor. | `assignFisher()`'da `r >= 3` toplam atamayı `g.boat.npcBoats` ile sınırla (veya UI'da açık uyarı göster); `tick()` tekne dağıtımını `r = 4` → `r = 3` sırasıyla yap. |
| **O-8** | Sat | `src/game/logic.ts` (L45-49), `src/ui/Panels.tsx` (L467, L480-482) | `marketPay()`, `Pazar()` | **Orta** | `g.mUsed += v` üst sınırı yok; tek bir büyük satış (örn. Altın balık) `g.mUsed`'u bütçenin 10–20 katına çıkarıp pazarı 10–20 dakika boyunca %50 indirimde bırakıyor, çubuk ise yalnız `%100` gösteriyor. | `g.mUsed = Math.min(marketBudget(g) * 2, g.mUsed + v)` üst sınırı koy ve doygunluk çubuğunun yanında tam fiyata dönüş süresini göster. |
| **O-9** | Kayıt/Yükleme | `src/game/store.ts` (L135-161, L262-268) | `sanitizeGame()` | **Orta** | `talents` değerleri `TALENTS` `id`/`max` ile sınırlandırılmıyor (`talents.rail >= 7` `lineCost`'u negatif yapar); `fisher.assign` toplamı `fisher.n`'e, `worker` dağılımı `worker.n`'e, `benches` `benchSlots(g)`'ye kırpılmıyor (bozuk kayıtta negatif boşta işçi ve hayalet üretim). | `sanitizeGame()` içinde `talents` anahtar/tavan doğrulaması, `assign`/`worker` toplam kırpması, `benches <= benchSlots(g)` ve ustalık/makine tavan kırpması ekle. |
| **O-10** | Köy, Ray, Tekne | `src/three/models.ts` (L39-53, L110-115, L329, L345, L425, L475), `src/three/village.ts` (L11-16), `src/three/World.ts` (L755) | `glow()`, `makeLabel()`, `makeSorter()`, `makeMachine()`, `makeBuilding()`, `disposeTree()`, `updateBoat()` | **Orta** | Her bina/makine yükseltmesinde `glow()` yeni materyali `glowMats[]` dizisine ekliyor ve asla silmiyor (`World.ts:1047` ölü materyalleri her karede güncelliyor); `disposeTree()` `CanvasTexture`/materyal ve `updateBoat()` eski tekne geometrilerini `dispose()` etmiyor. | Parlayan bina/makine camlarını modül düzeyinde tekil paylaşılan `glow` materyallerine bağla; `disposeTree()` `Sprite` materyal/dokusunu ve eski tekne geometrilerini serbest bıraksın. |

### Düşük (Cila, Kenar Durum ve UX İyileştirmeleri)

| ID | Akış | Dosya | Fonksiyon | Önem | Bulgu ve Kanıt | Önerilen Düzeltme |
|---|---|---|---|---|---|---|
| **D-1** | Sat, Göç | `src/game/tick.ts` (L154), `src/game/logic.ts` (L43) | `tick()`, `marketBudget()` | **Düşük** | Pazar bütçesi yenilemesinde `300 * Math.pow(5, g.build.pazar)` sabit kullanılıyor; `ruzgarli` kıyı özelliği (`×0.8`) hesaba katılmıyor. | `tick.ts:154`'te `marketBudget(g) / 60` kullan. |
| **D-2** | Ray, Kayıt/Yükleme | `src/game/store.ts` (L168), `src/ui/Panels.tsx` (L263) | `sanitizeGame()`, `Hat()` | **Düşük** | Ayıklayıcı UI'ı `rawBelow`'u `51`'e kadar ("tüm balıkları çiğ sat") artırabiliyor ama `sanitizeGame()` `MAX_LEVEL (50)`'ye kırpıyor. | `store.ts:168`'de üst sınırı `MAX_LEVEL + 1` yap. |
| **D-3** | Sat, Köy | `src/ui/Panels.tsx` (L492), `src/game/actions.ts` (L360-366) | `Pazar()`, `buyMat()` | **Düşük** | "+10" malzeme düğmesi `g.coins < matPrice(g, k) * 10` kontrol ediyor; her birim `surge`'u `%5` artırdığından 10 birim gerçekte `~12.25×` tutar ve buton açıkken 8–9 adet alıp sikkeyi tüketir. | `matBulkPrice(g, kind, 10)` yardımcı fonksiyonuyla gerçek 10'lu maliyeti hem `disabled` hem etikette kullan. |
| **D-4** | Köy | `src/game/actions.ts` (L370) | `donate()` | **Düşük** | `Object.keys(g.kova).find(...)` sıralama yapmadığı için kovada aynı türün Normal ve Altın/Dev/Soyulmuş hali varsa değerli balığı bağışlayabiliyor. | Eşleşen anahtarları `rawValue` artan sıraya dizip en ucuz yığını bağışla. |
| **D-5** | Sat | `src/game/actions.ts` (L34-84), `src/game/tick.ts` (L175) | `makeContract()`, `ensureContractOffers()`, `tick()` | **Düşük** | Kabul edilmeyen `contractOffers` teklifleri oyuncu seviye atladığında eski `rod.lvl` ödüllerinde takılı kalıyor; yenileme düğmesi veya günlük yenileme yok. | Yeni oyun gününde (`tick.ts:175`) veya Pano'daki "Teklifleri yenile" düğmesiyle teklifleri güncel `rod.lvl`'ye göre tazele. |
| **D-6** | Av | `src/three/World.ts` (L275), `src/three/minigames.ts` (L247) | `pointerdown`, `DashGame` | **Düşük** | Pointer lock aktifken `e.clientX` kilitli kaldığından `Hamle` oyunundaki "ekranın sol/sağ yarısına tıkla" ipucu çalışmıyor (hep aynı yarıyı gönderiyor). | `Hamle` başladığında pointer lock bırakılsın veya kilitliyken ipucu yalnız `A / D · ← / →` göstersin. |
| **D-7** | Kayıt/Yükleme | `src/game/store.ts` (L310, L375) | `sanitizeGame()`, `save()` | **Düşük** | Sistem saati geri alınırsa veya gelecek tarihli `seen` içe aktarılırsa `Math.max(G.seen, Date.now())` eski gelecek zamanı kalıcı tutar ve çevrimdışı kazanç bir daha çalışmaz. | `sanitizeGame`'de `g.seen = Math.min(Date.now(), g.seen)` kırpması yap; `save()` içinde `G.seen = Date.now()` ata. |
| **D-8** | Soy/Soyma | `src/App.tsx` (L40-41, L95-105), `src/three/World.ts` (L603-613, L698-701) | `App()`, `benchTarget()`, `updateCleaning()` | **Düşük** | `cleanOut` doluyken yan liste `queue` balıklarını hâlâ seçilebilir gösterip vurgular (3D tezgâh ise `kova`'ya düşer veya boş kalır); ayrıca `auto` `while` döngüsü balık bitince `this.benchKey === 'yenile'` kontrolü yapmadığından yüksek hızda hayalet darbe vurabilir. | `cleanOut` doluyken `queue` satırlarını uyarıyla devre dışı bırak; `updateCleaning` `while` koşuluna `&& this.benchKey !== 'yenile'` ekle. |
| **D-9** | Tekne | `src/three/World.ts` (L767-769), `src/App.tsx` (L72-78) | `updateBoat()`, `App()` | **Düşük** | Tekne için dış harita sınırı yok (`900 m` ötesinde su düzleminden dışarı çıkılabiliyor); `boathud` 95 m / 190 m eşiklerini yazıyor ama teknenin anlık mesafesini göstermiyor. | `Math.hypot(nx, nz) > 500` yumuşak sınır ekle ve `boathud`'da `Math.round(d) m` mesafe bilgisi göster. |
| **D-10** | Köy, Ayarlar | `src/three/village.ts` (L90), `src/ui/Panels.tsx` (L433) | `sync()`, `Ayarlar()` | **Düşük** | `Deniz Feneri` tabelası `y = 3.4`'te kulenin (9–14 m) içinde kalıyor; grafik kalitesi değişimi `window.location.reload()` ile tüm sayfayı yeniliyor. | Fener etiket yüksekliğini `(3 + lvl) * 1.7 + 3.4` yap; kalite ayarını sayfa yenilemeden canlı uygulanacak şekilde iyileştir. |
| **D-11** | Ray / Taşıma | `src/game/tick.ts` (L110-115) | `tick()` | **Düşük** | Hamal taşıma döngüsü `r = 0`'dan `4`'e gidiyor; hamal darboğazında düşük değerli İskele balıkları yüksek değerli Koy/Açık Deniz balıklarının önüne geçiyor. | Döngüyü `for (let r = 4; r >= 0; r--)` olarak ters çevirip yüksek değerli kıyılara öncelik ver. |
