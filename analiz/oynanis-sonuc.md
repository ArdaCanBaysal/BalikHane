# Balıkhane — Tur Sonu Oynanış İncelemesi (T10)

> **İnceleme Kapsamı ve Yöntem:** Bu rapor yalnızca depo içindeki güncel kaynak kodun (`src/data/*.ts`, `src/game/*.ts`, `src/three/*.ts`, `src/three/minigames/*.ts`, `src/ui/Panels.tsx`, `src/App.tsx`, `src/audio.ts`, `tools/denge-botu.ts`), kullanıcı kararlarının (`DECISIONS.md`) ve araştırma belgesinin (`analiz/oynanis-arastirma.md`) doğrudan okunmasına dayanır. Bu görevde kaynak koda dokunulmamış, komut çalıştırılmamış ve oyun tarayıcıda açılmamıştır. Build ve denge botu gözlemleri ardai'nin bu tur sonundaki kontrol çıktısına (`dist/index.html 18.734,74 kB · ✓ built in 3.82s` ve `npm run denge → geçti · 80.2 sa · olta 40 · bıçak 30 · köy 8 · NPC 12 · sikke 2.40e+8 · akış/dk 32.6 / 32.8 / 32.8 / 33.7`) dayanır.

---

## 1. Yönetici Özeti — Kullanıcı Şikâyetleri Durum Tablosu

| # | Kullanıcı Şikâyeti | Tur Görevi | Kod Karşılığı Durumu | Kısa Gerekçe (Kaynak Kod Kanıtı) |
| :-: | :--- | :---: | :---: | :--- |
| 1 | **FPS akıcılığı** | T3 | **Kısmen** | Kök takılma nedenleri giderildi (gecikmesiz `yaw`/`pitch`, `player.group.position` göz takibi, `dt`-bağımsız hareket/yumuşatma, `near = 0.05`, smoothstep `viewBlend`); ancak `toggleView()` dikey açıyı (`pitch`) anlık sıfırlıyor (`World.ts:402-406`). |
| 2 | **Minigame çeşitliliği** | T1, T8 | **Çözüldü** | 5. minigame `ExhaustGame` (`Koşu & Çekiş`, `direncli`) eklendi, 50 balık `10/10/10/10/10` eşitlendi, oyunlar ayrı modüllere bölündü ve normal avda üst üste tekrar engellendi (`World.ts:553-557`). |
| 3 | **Yem parası** | T4, T12 | **Kısmen** | Bakiye düşümü ve atışta tek tüketim doğru, fiyatlar `10/60/200 🪙` oldu ve ekranda tahmin gösteriliyor; ancak `baitExtraIncome()` (`logic.ts:127`) bekleme çarpanını av başı ek paraymış gibi bölerek `Solucan` kârlılığını şişiriyor; `Solucan` gerçekte sv 1'de dahi `1 🪙` maliyetini çıkaramıyor ve sv 5+ oltada negatif getiriyor. |
| 4 | **Yem farkı** | T5 | **Çözüldü** | 3 ücretli yem tür hedefleri, boy/nadirlik, bekleme, vuruş penceresi (`biteWindowMult`) ve çekme sertliği (`pullMult`) eksenlerinde ayrışıyor; yem ekranında hedefler, yakalamada `· <Yem> çekti` bildirimi var. *(Küçük denge notu: `baitTargets` olta seviyesine bakmıyor.)* |
| 5 | **Animasyon** | T6 | **Çözüldü** | 2 aşamalı atış savurma, suya düşüş sıçraması/halkaları, şamandıra dalışı, olta bükülmesi, çekme titreşimi, su altından parabolik balık çıkışı ve soyma darbe/sarsılma/bıçak tepkisi 1. ve 3. şahısta uygulanmış. |
| 6 | **Upgrade hissi** | T7 | **Kısmen** | Olta/Bıçak/Köy/Köylüler `eski → yeni` önizlemeleri, ses + altın `fx-pop` + 3D kıvılcım, 5 kademeli bıçak modeli/animasyonu ve 4 kademeli NPC kıyafetleri var; ancak olta 3D modeli kademelerde yalnız renk değiştiriyor, 1. şahıs olta savurması kademeyle değişmiyor ve Hat/Tekne sekmelerinde `eski → yeni` önizlemesi eksik. |

---

## 2. Şikâyet Bazında Ayrıntılı Kod İncelemesi

### 2.1 FPS Akıcılığı — **Kısmen**

- **Çözülenler (Kodda Doğrulanan):**
  - **Gecikmesiz bakış (`src/three/World.ts:380-385, 991-992`):** 3. şahıs kamerası yumuşatılmış `smoothYaw`/`smoothPitch` kullanırken, 1. şahıs bakış vektörü (`fpFwd`) doğrudan ham `this.yaw` ve `this.pitch` değerlerinden hesaplanır (`fp ? -1.4 : -1.25`, `fp ? 1.4 : 0.35`).
  - **Göz takibi ve güncelleme sırası (`src/three/World.ts:870, 889, 996-997, 1299-1305`):** Döngü `updateBoat → updatePlayer → updateFishing → cleaning.update → village.update → updateCamera` sırasıyla çalışır. `fpEye`, yumuşatılmış `this.camPos` yerine doğrudan güncel `this.player.group.position` konumunu okur (1 karelik gecikme yok).
  - **Kare hızından bağımsız hareket ve yumuşatma (`src/three/World.ts:820-842, 865, 873-877`, `src/three/playerFeedback.ts:5-15`):** İvme ve yer değiştirme analitik yarı-trapez adımıyla (`accelTime`, `coastTime`) hesaplanır; kamera ve poz yumuşatmaları üstel `1 - Math.exp(-rate * dt)` (`cameraEase`) kullanır.
  - **Yakın düzlem ve gövde gizleme (`src/three/World.ts:869, 1025-1029`):** `viewBlend > 0` iken `camera.near` `0.1`'den `0.05`'e düşürülür ve `updateProjectionMatrix()` çağrılır; `viewBlend >= 0.5` iken oyuncu gövdesi gizlenir.
  - **Yumuşak geçiş harmanı (`src/three/World.ts:1010-1017`):** `viewBlend` `dt * 3.5` (~0,29 sn) ile smoothstep (`vk`) geçişi yapar, arada zemin altına inme koruması (`eyeFloor + 0.5`) vardır.
- **Kalan Kod Pürüzleri:**
  - `toggleView()` (`src/three/World.ts:402-406`) çağrıldığında `this.pitch` anında `view === 'fp' ? 0 : -0.28` olarak sıfırlanır. Özellikle 1. şahıstan 3. şahsa geçerken `fpFwd` hâlâ ham `this.pitch` kullandığı ve `vk` ilk karelerde `~1` olduğu için bakış aşağı doğru ani sıçrama yapar.
  - `startAim()` (`src/three/World.ts:518`) 1. şahısta `this.yaw = this.facing; this.pitch = -0.12` ile kamerayı yumuşatmadan anlık kilitler.
  - `this.viewBlend` `0.5` ile `0.75` arasındayken hem oyuncu gövdesi gizlenir (`< 0.5`) hem `fpRod` henüz görünmez (`>= 0.75`, `World.ts:867-869, 908`).

### 2.2 Minigame Çeşitliliği — **Çözüldü**

- **Çözülenler (Kodda Doğrulanan):**
  - **Modüler yapı:** `src/three/minigames.ts` (65 satır) ince orkestratöre indirgenmiş; oyunlar `src/three/minigames/shared.ts`, `bar.ts`, `tension.ts`, `rhythm.ts`, `dash.ts` ve `exhaust.ts` dosyalarına ayrılmış.
  - **5. Minigame — Koşu & Çekiş (`src/three/minigames/exhaust.ts:6-131`):** T1 şartnamesiyle birebir uyumlu 4 fazlı döngü (`pull` → `warn` `0.36–0.70 sn` → `run` kırmızıda kopma riski → `counter` `0.48–1.0 sn` altın kritik tık `+0.18 * speed / need`). Mevcut `held` + `tap` girdileriyle hem fare hem klavyede, iki kamera modunda da çalışır.
  - **Tam 5×10 tür dağılımı (`src/data/fish.ts:26-82`):** 50 tür beş davranışa tam eşit dağıtılmış: `titrek: 10`, `agir: 10`, `duzenli: 10`, `hamle: 10`, `direncli: 10` (her bölgeden 2 tür, Açık Deniz patronu `Dev Orkinos` dahil).
  - **Üst üste tekrar önleme (`src/three/World.ts:553-557`):** Patron olmayan avlarda balığın davranışı bir önceki oynanan `lastMinigameBehavior` ile aynıysa kalan 4 davranıştan biri rastgele seçilir; aynı minigame iki av üst üste gelmez.
- **Küçük Kod Notları:**
  - `BossGame` (`src/three/minigames.ts:18-19`) `all.filter((b) => b !== first).slice(0, 3)` kullandığı için `direncli` (dizide son sırada) yalnızca ilk aşaması `direncli` olan `Dev Orkinos` patronunda çıkar; diğer 4 patronda 2. ve 3. aşamalar hep `titrek`/`agir`/`duzenli` kombinasyonu olur.
  - Tekrar önleme mekanizması (`World.ts:554-556`) balığın tür davranışını değiştirdiğinde, tür–minigame eşleşmesi kısmen gevşer (ancak `matchesMarketDemand` yine balığın kendi `fishByLevel(level).behavior` değerine baktığı için pazar ekonomisiyle çelişmez).

### 2.3 Yem Parası — **Kısmen**

- **Çözülenler (Kodda Doğrulanan):**
  - **Satın alma ve tüketim bütünlüğü:** `act.buyBait` (`src/game/actions.ts:323-329`) `coinsOnly` ile bakiyeyi doğru kontrol edip düşer ve `def.pack` (10 adet) ekler. `act.consumeBait` (`src/game/actions.ts:330-346`) yalnızca `World.cast()` (`src/three/World.ts:525`) içinde atış başına 1 yem tüketir; yem bitince `yemsiz` seçilip kilitlenme önlenir.
  - **Paket fiyatlarının düşürülmesi ve arayüz gösterimi:** `BAITS` paket fiyatları `10 / 60 / 200 🪙` (birim `1 / 6 / 20 🪙`, `src/data/balance.ts:60-63`) yapılmış; `Panels.tsx:124` her ücretli yemin birim fiyatını ve `baitExtraIncome()` üzerinden bölge bazlı tahmini ek gelirini gösterir.
- **Kalan Açıklar (Neden `Kısmen`):**
  1. **`baitExtraIncome()` formülünde birim-av / birim-zaman karışması (`src/game/logic.ts:127`):**
     ```ts
     return (1 - FISHING.weirdChance) * (baitValue / def.waitMult - plainValue);
     ```
     Yem zaman başına değil **atış başına 1 adet** harcanır. `baitValue / def.waitMult` bölmesi `waitMult = 0.8` olan `Solucan`'a sanki 1 yemle `1,25` balık yakalanıyormuş gibi +%25 sanal değer ekler (üstelik `waitMult` toplam av döngüsünün tamamını değil, yalnız bekleme süresini kısaltır).
  2. **`Solucan` maliyetini çıkarmıyor ve orta seviyede negatif kazanç veriyor (`balance.ts:61`, `logic.ts:97-128`):**
     - `sizeBoost = 0.55` nedeniyle `luck = 0` iken beklenen boy çarpanı `1,68`'den `1,374`'e düşer (`×0,818`).
     - İskele'de `rod.lvl = 1` iken atış başına gerçek ek değer `(1 - 0,02) × (6,31 - 5,69) = +0,61 🪙` olup **`1 🪙` birim maliyetin altındadır** (yalnız `/ 0.8` şişirmesiyle `+2,16 🪙` görünür).
     - `rod.lvl = 6` olduğunda `Solucan` hâlâ sv 1–5 hedeflerine (`targetChance = 0.38`) çektiği için mevcut `baitExtraIncome()` formülüyle bile **`-15 🪙` (negatif)** ek gelir üretir! Aynı durum Göl'de (`targets: sv 11–12`), Kayalık Koy'da (`sv 21–22`) ve Açık Deniz'de (`sv 31`) olta seviyesi bölgenin ilk 2 seviyesini geçince tekrarlanır.
  3. **Kilitli bölge ve eksi değer gösterimi (`src/ui/Panels.tsx:124`):** Yem satırı kilitli bölgeleri de listeler ve `baitExtraIncome < 0` olduğunda uyarı açıklaması olmadan negatif sikke gösterir.
  4. **Geç oyun ölçeklenmesi:** `Karides` (`6 🪙/yem`) ve `Parlak Yem` (`20 🪙/yem`) uygun bölgelerinde maliyetini fazlasıyla aşar; ancak sabit fiyatlar sv 20+ ekonomisinde maliyet kararını anlamsızlaştırır.

### 2.4 Yem Farkı — **Çözüldü**

- **Çözülenler (Kodda Doğrulanan):**
  - **Altı eksende ayrışan yem profilleri (`src/data/balance.ts:59-64`):**
    - `Solucan`: hızlı ısırma (`waitMult 0.80`), kısa vuruş penceresi (`biteWindowMult 0.75` → `1,05 sn`), küçük boy (`sizeBoost 0.55`), hafif çekiş (`pullMult 0.82`), `%38` küçük/sık tür hedefi.
    - `Karides`: hızlı-orta ısırma (`0.85`), geniş pencere (`1.10` → `1,54 sn`), iri boy artışı (`1.45`), sert çekiş (`1.18`), `%42` avcı tür hedefi.
    - `Parlak Yem`: uzun pencere (`1.45` → `2,03 sn`), güçlü nadir/boy artışı (`sizeBoost 2.10`, `luckBonus +3`), çok sert çekiş (`1.42`), `%50` gösterişli/patron tür hedefi.
  - **Oynanışa gerçek bağlanma:** `rollBite` (`src/three/fishing.ts:18-28`) hedef listesi + boy/şans dağılımını, `World.ts:534, 637` bekleme ve ısırma süresini, `World.ts:558` → `shared.ts:41` (`agility`) çekme zorluğunu doğrudan değiştirir.
  - **Görünürlük:** `Panels.tsx:123` yemin çektiği türleri listeler; hedef tür geldiğinde yakalama bildirimi ve FX patlaması `· <Yem> çekti` ibaresini basar (`World.ts:577-579`).
- **Küçük Kod / Denge Notları:**
  - `fishing.ts:19-24` içinde `baitTargets(bait.id, region)` olta seviyesine bakmadığı için sv 1 oltayla İskele'de `Karides` atıldığında `%42` ihtimalle sv 8 `Barbun` veya sv 10 bölge patronu `Koca Zargana` (`off = +7..+9`) gelebilir; benzer şekilde Göl'de sv 11 oltayla `Parlak Yem` doğrudan sv 20 `Ulu Yayın` patronunu tetikleyebilir.
  - `Solucan`'ın `targets` dizisinde Derin Çukur'a (sv 41–50) ait tür bulunmadığından 5. bölgede hedef çekme mekaniği devre dışı kalır.
  - `Panels.tsx:123` çekilen 10 türü bölge ayrımı olmadan tek listede gösterir.

### 2.5 Animasyon — **Çözüldü**

- **Çözülenler (Kodda Doğrulanan):**
  - **Hazırlanma ve savurma (`src/three/World.ts:893-903, 913-916`):** `aim` fazında kol ve 1. şahıs kamışı güç barıyla geriye çekilir; `casting` fazında iki aşamalı geriye kurulma (`aimT < 0.28`) ve öne savurma (`0.28 → 1.0`) hem 3. şahıs karakter kolunda hem 1. şahıs `fpRod` üzerinde çalışır.
  - **Suya düşüş sıçraması (`src/three/World.ts:615-625, 694-703`):** Parabolik uçuş (`Math.sin(k * Math.PI) * 3`) sonunda `burst(0, b, 13, ...)` su parçacıkları, `plop` sesi ve 2 genişleyen su halkası (`ripples`) tetiklenir.
  - **Vuruş dalışı ve olta bükülmesi (`src/three/World.ts:633-642, 909-912`):** Isırmada `biteDip` ile şamandıra suya gömülüp titrer, parlar ve su sıçratır; `rod.bend.rotation.z` ve `fpRod.bend.rotation.z` `tension = 0.9` ile belirgin bükülür.
  - **Çekme gerilimi (`src/three/World.ts:650-654, 687, 900, 909-916`):** Misina gerginleşir (`sag = 0.05`), kamış bükülür ve titreşir, şamandıra kıyıya doğru sağa-sola direnerek yaklaşır.
  - **Sudan balık çıkışı (`src/three/World.ts:581-595, 659-674`):** 3D balık (`trophy`) su yüzeyinin altından (`waterH - 0.35`) başlayıp `0,48 sn` içinde yay çizerek (`+ Math.sin(rise * Math.PI) * 1.45`) oyuncuya yükselir; 1. ve 3. şahıs için ayrı hedef mesafesi ve ölçek vardır, nadir/patron avlarda altın kıvılcım eşlik eder.
  - **Soyma darbe tepkisi (`src/three/cleaning.ts:117-122, 152-157, 255-282`):** Her tık/kesimde bıçak savrulur (`slash`), balık sarsılıp zıplar ve yalpalar (`shake`), pul/kritik parçacıkları fırlar, kombo arttıkça `scrape` sesi incelir ve `setScrape` ile görsel ilerleme yansır.
- **Küçük Cila Notları:**
  - `World.ts:909` çekme bükülmesini gerçek minigame gerilimine (ör. `TensionGame.n`, `ExhaustGame.tension`/`run`) değil `1 - progress` + sabit sinüse bağlar; makara sesi (`World.ts:649`, `audio.ts:94`) sabit `0,07 sn` aralıklı ve sabit tondadır (bkz. Sonraki Tur Adayı **H1**).

### 2.6 Upgrade Hissi — **Kısmen**

- **Çözülenler (Kodda Doğrulanan):**
  - **Alım öncesi `eski → yeni` önizlemeleri (`src/ui/Panels.tsx`):** `Olta` (`L86-99`), `Bıçak` (`L155-172`), `Köy` tüm 12 bina (`L186`) ve `Köylüler` tüm 5 sınıf yükseltmeleri (`L215-249`) artış öncesi ve sonrası somut sayıları gösterir.
  - **Alım anı ses + görsel tepki (`src/game/actions.ts:20-24`, `src/App.tsx:18-21`, `src/three/World.ts:287-290`):** `upgrade` ve `build` eylemleri özel ses çalar, modalın üzerinde (`z-index: 50`) altın `fx-pop` patlatır ve 3D dünyada oyuncuya kol hareketi + 18 altın parçacık (`burst(3, ...)`) tetikler.
  - **Bıçak model ve animasyon kademeleri (`src/three/models.ts:124-138`, `src/three/cleaning.ts:109-122`):** 5 kademede bıçak boyutu, çelik balçak (`tier >= 2`) ve testere dişleri (`tier === 4`) değişir; `slash` hızı, kalkış yüksekliği ve savurma açısı kademeye göre büyür.
  - **NPC sınıf kademesi görselleri (`src/three/npcVisuals.ts:23-36, 73-161`, `src/three/village.ts:167-215`):** 5 NPC sınıfı yükseltme puanına göre 4 görsel kademeye (omuzluk, madalya, altın şapka rozeti, şerit) çıkar; balıkçı oltası ve soyucu bıçağı da ustalıkla değişir.
- **Kalan Açıklar (Neden `Kısmen`):**
  1. **Olta 3D modelinde geometri değişimi yok (`src/three/models.ts:154-179`):** `makeRod().setTier(lvl)` yalnızca gövde rengi, `metalness` ve `roughness` günceller; uzunluk, makara veya halka geometrisi 5 kademede aynıdır. 4 olta modeli (`standart`, `hizli`, `sansli`, `usta`) de 3D sahnede görsel olarak ayrışmaz.
  2. **1. şahıs olta savurma animasyonu kademesiz (`src/three/World.ts:913-916`):** 3. şahısta `castArm` ve `rightArm` `rodTier` ile değişirken, 1. şahıs `castRod` açıları sabit (`-0.15`, `-0.55`, `0.2`) kalır (yalnız `bend` esnekliği `rodFlex` ile değişir).
  3. **Hat ve Tekne sekmelerinde `eski → yeni` önizlemesi eksik (`src/ui/Panels.tsx:309-311, 324, 340-342`):** Vagon sayısı/hızı/kapasitesi, Makine seviyesi, Motor, Fener ve Vinç satırlarında `preview` prop'u verilmemiştir (Soyma tezgâhında da yok).
  4. **Jenerik FX ve arka planda kalan 3D tepki (`src/App.tsx:18-21`, `src/three/World.ts:287-290, 1296`):** `fx-pop` hangi yükseltmenin alındığını yazmaz (`"Geliştirme tamamlandı"`). Bina/NPC yenilenmesi açık panel arkasında ve `0,4 sn` `syncT` gecikmesiyle pop-in animasyonsuz gerçekleşir.

---

## 3. Tur İçi Ek Bulgular (Ekonomi Mekaniği T9, Denge Botu ve Modülerlik)

Bu turdaki diğer görevler incelenirken oynanışı ve dengeyi doğrudan etkileyen **3 önemli teknik bulgu** tespit edilmiştir:

1. **Kritik Hata — Pazar Talebi (`MarketDemand`) Kota Sonrası Tekrar Tetiklenme (`src/game/actions.ts:211-220`):**
   - `act.sell()` içinde `const demandCompleted = demand.kind !== null && demand.progress >= demand.target;` kontrolü yapılıyor; ancak kota dolduktan sonra `demand.kind` sıfırlanmıyor veya bir `completed` bayrağı işaretlenmiyor!
   - Sonuç olarak 5 dakikalık (`300 sn`) talep süresi dolana kadar oyuncunun yaptığı **her sonraki `act.sell()` çağrısı** (eşleşen balık olmasa bile!) yeniden `+3 + bölge×2` itibar ekliyor ve `g.mUsed *= 0.5` ile pazar doygunluğunu tekrar tekrar yarıya indiriyor.
   - **Denge botu bağlantısı:** ardai'nin son `npm run denge` çıktısında bir önceki tura göre (`80.2 sa · köy 7`, Göç açılmamıştı) bu turda **`53.0 sa Göç açıldı (köy seviyesi 8)`** görünmesinin ana nedeni yüksek olasılıkla her kova satışında bu itibar ödülünün tekrar tekrar tetiklenmesidir.
2. **Pazar Talebi Diğer Sapmalar (`src/game/actions.ts:195`, `src/game/tick.ts:13`, `src/ui/Panels.tsx:351-396, 524-527`):**
   - `act.sell()` yığınları `rawValue` azalan sırada değil `Object.keys(s)` sırasıyla döndüğü için kota en değerli balıklar yerine ucuz balıklara harcanabilir.
   - `cleaned` talebi henüz hiç tezgâh kurulmamışken (`g.benches === 0`) de gelebilir (`tick.ts:13, 22`).
   - Pano sekmesinde aktif Pazar Talebi özeti ve `Stacks` satırlarında eşleşen balık etiketi bulunmuyor (yalnız Pazar panelinde tek satır metin var).
   - Çevrimdışı kazanç `%10` üst sınırı (`balance.ts:181`, `logic.ts:177`) ve eski kayıt yükleme sanitizasyonu (`store.ts:217-239`) ise sağlam korunmuştur.
3. **Kod Modülerliği (T2/T11 Durumu):**
   - `cleaning.ts` (288 satır), `fishing.ts` (35 satır), `playerFeedback.ts` (38 satır) ve `minigames/*.ts` ayrılmış olsa da `src/three/World.ts` hâlâ **1.337 satır** boyutundadır (oyuncu/kamera ve av döngüsünün gövdesi `World.ts` içinde kalmıştır).

---

## 4. Yalnızca Oynayarak Doğrulanabilecek Maddeler

Aşağıdaki maddeler statik kod okuma veya `npm run build` / `npm run denge` ile doğrulanamaz; **tarayıcıda `dist/index.html` (veya `npm run dev`) üzerinde bizzat oynanarak** sınanmalıdır:

| Kategori | Oynayarak Test Edilecek Somut Kontrol | Koddan Neden Doğrulanamıyor? |
| :--- | :--- | :--- |
| **FPS Akıcılığı** | 30 / 60 / 144 Hz ekranlarda pointer-lock fare çevirmenin mikro takılma yapmaması; yürürken 5 cm baş salınımının (`0.05 * moveAmp`) rahatsızlık/baş dönmesi üretmemesi; `V` ile FP↔TP geçişinde `pitch` sıfırlamasının ne kadar hissedildiği. | Tarayıcı `requestAnimationFrame` ritmi, fare olayı birikimi ve görsel konfor/algı özneldir. |
| **Minigame Hissi & Çeşitlilik** | `Koşu & Çekiş` (`ExhaustGame`) sarı uyarı süresinin (`0.36–0.70 sn`) ve altın kritik penceresinin (`0.48–1.0 sn`) insan refleksine adil gelmesi; 5 oyunun birbirinden belirgin farklı hissettirmesi; 2D overlay kartının 1./3. şahısta ve dar pencerede HUD/şamandırayla çakışmaması. | Tepki penceresinin adilliği, görsel okunurluk ve eğlence temposu ancak canlı oynanışta ölçülür. |
| **Yem Stratejisi & Zorluk** | Solucan / Karides / Parlak Yem arasında seçim yapmanın gerçekten farklı oyun ritmi yaratması; özellikle erken seviyede `Karides`/`Parlak Yem` takıldığında gelen yüksek seviye/patron balıkların + `pullMult 1.18–1.42` çarpanının bunaltıcı olup olmaması. | Algılanan risk–ödül dengesi ve zorluk eşiği gerçek oyuncu eliyle denenmelidir. |
| **Animasyon & Dokunsal His** | Atışta kurulma→savurma zamanlaması (`0.65 sn` uçuş), 1. şahıs olta kadrajı (`fpRod`), vuruş anında `!` uyarısı + şamandıra dalışının yakalanabilirliği, yakalanan balığın 1. şahısta (`1.6 m`) kameraya fazla yaklaşıp yaklaşmadığı, soyma darbelerinin vuruş ağırlığı ve ses senkronu. | Görsel zamanlama, kamera çerçevelemesi, ses seviyesi dengesi ve "juice" algısı canlı deneyim ister. |
| **Upgrade Tatmini** | Yönetim panelinde bir yükseltmeye basınca `fx-pop`'un okunurluğu, panel kapatılınca yeni bina/NPC kademesi/bıçak farkının anında fark edilip edilmediği, 5 kademeli olta renk değişiminin yeterli görülüp görülmediği. | Arayüz akışı, panel örtmesi ve tatmin duygusu statik koddan ölçülemez. |
| **Pazar Talebi Döngüsü** | 5 dakikalık talep süresi ve `8–20` balık kotasının oyuncuyu gerçekten yem seçmeye, soymaya veya temiz av yapmaya motive edip etmediği. | Kısa döngü oyuncu motivasyonu ve ritim hissi yalnız gerçek oturumda gözlenir. |

---

## 5. Sonraki Tur İçin Önceliklendirilmiş Yol Haritası

`DECISIONS.md` kurallarına tam uyumlu olarak ("Olmasın" maddeleri dışarıda tutulur, ürün yönünü değiştirenler görev yapılmaz), bir sonraki tur **önce bu turdan kalan somut hata/açıklar (P0)**, ardından **`analiz/oynanis-arastirma.md` içinden kalan 8 geçerli adayın öncelik sırası (P1–P4)** biçiminde planlanmalıdır:

### P0 — Hızlı Düzeltme Paketi (Bu Turun Kalan Açıkları)

| Öncelik | İş | Etki / İş | Gerekçe ve İlgili Kod |
| :---: | :--- | :---: | :--- |
| **P0-1** | **Pazar Talebi tekrar tetiklenme bug'ını kapat + satış sırası & Pano özeti** | Kritik / Çok Küçük | `actions.ts:211-220` kota dolunca her satışta tekrar itibar ve doygunluk sıfırlaması veriyor (denge botunu bozuyor). `completed` bayrağı/cooldown ekle, `act.sell` içinde `rawValue` azalan sırala, `benches === 0` iken `cleaned` talebini çıkar (`tick.ts:13`). |
| **P0-2** | **Yem ekonomisi ve hedef seviyesi düzeltmesi** | Yüksek / Küçük | `logic.ts:127` `baitExtraIncome()` formülünden `/ def.waitMult` şişirmesini kaldır (veya hız bonusunu ayrı göster), `Solucan` maliyet/değer dengesini (`sizeBoost` veya fiyat) düzelt, `fishing.ts:19-22` `baitTargets` seçimini oyuncunun olta seviyesine yakın aralıkla sınırla (sv 1 oltayla patron gelmesini önle), `Solucan`'a Derin Çukur hedefi ekle. |
| **P0-3** | **FPS `toggleView` açı yumuşatması + Upgrade hissi boşlukları** | Orta-Yüksek / Küçük | `World.ts:404` `pitch` değerini anlık sıfırlamak yerine koru/sınırla; `models.ts:154-179` olta kademelerine gerçek geometri farkı (makara/halka/uzunluk) ve `World.ts:913-916` 1. şahıs savurma ölçeği ekle; `Panels.tsx:309-342` Hat/Tekne `eski → yeni` önizlemelerini ve `fx-pop` başlığını yükseltmeye özel yap. |

### P1–P4 — Araştırmadan (`analiz/oynanis-arastirma.md`) Kalan Adayların Öncelik Sırası

*(M1 `ExhaustGame` ve E1 `MarketDemand` bu turda uygulandığı için kalan 8 geçerli aday güncel kod durumuna göre yeniden önceliklendirilmiştir.)*

| Sıra | Öncelik | Kod | Aday Mekanik | Araştırma Skoru (Etki / İş) | Güncel Kodla Neden Bu Sırada? |
| :-: | :---: | :---: | :--- | :---: | :--- |
| **1** | **P1** | **H1** | **Gerçek Gerilime Bağlı 3D Kamış Eğilmesi + Makara Sesi (Pitch/Hız)** | **2.00** (4 / 2) | T6 kamış bükülmesinin iskeletini (`rod.bend`) kurdu ama `1 - progress` sabit formülü kullanıyor. `Minigame`'e `tension` (0–1) özelliği ekleyip `rod.bend`, `fpRod.bend` ve `audio.play('reel', pitch)` sesini gerçek gerilime bağlamak çok küçük işle (`~1` iş) hem animasyon hem minigame hissini bir üst seviyeye çıkarır. |
| **2** | **P1** | **Y1** | **Bölgeye Ölçeklenen İleri Yemler / Canlı Yem Kademesi** | **2.00** (4 / 2) | P0-2 ile birlikte ele alındığında yem ekonomisini erken oyundan Derin Çukur'a kadar anlamlı kılar; `1/6/20 🪙` sabit fiyatlarının orta/geç oyunda erimesini ve `Solucan`'ın geç oyunda işlevsizleşmesini kalıcı çözer. |
| **3** | **P2** | **E2** | **Av Serisi ("Sıcak Olta" — Kaçırmadan 3 / 5 / 10 Av Primi)** | **2.00** (3 / 1.5) | Çok düşük iş maliyetiyle aktif balık tutma döngüsüne sürekli bir ritim ve ustalık ödülü ekler; `ExhaustGame` ve `Temiz Av` ile doğrudan sinerji kurar, `denge-botu`nu bozmaz. |
| **4** | **P2** | **H2** | **Suda Geçici Kabarcık / Sürü Noktası (Hızlı Isırma + İri Şansı)** | **1.33** (4 / 3) | 3D denizde görsel dinamizm ve aktif nişan kararı üretir; iskelede/teknede "nereye atayım?" sorusunu açar. Atış yönü/nişanına dokunduğu için P1 cilaları bittikten sonra alınmalıdır. |
| **5** | **P3** | **İ1** | **Hava/Vakit İpuçlu Ansiklopedi ve Sis/Yağmur Özel Primi** | **1.20** (3 / 2.5) | `fishing.ts:25, 28` gece (`+15%`) ve fırtına (`+100%`) çarpanları hâlâ oyuncuya gizli; sis (`fog`) oynanışa etki etmiyor. Görünürlük ve atmosfer çeşitliliği için temiz orta ölçekli görev. |
| **6** | **P3** | **M2** | **Takip Oyununda (`BarGame`) İkincil Hazine Sandığı** | **1.20** (3 / 2.5) | `minigames/bar.ts` artık bağımsız dosya olduğundan temiz eklenir; ancak yalnız 10 türü etkilediği için tüm avları etkileyen H1/E2/H2'den sonra gelir. |
| **7** | **P4** | **Y2** | **Dayanıklılıklı Olta Aksesuarı (Tackle: Mantar / Ağır Kurşun)** | **1.14** (4 / 3.5) | Yeni ekipman slotu, dayanıklılık takibi ve 5 mini oyuna ayrı kanca gerektirir; yem sistemi (P0-2 + Y1) oturduktan sonra değerlendirilmelidir. |
| **8** | **P4** | **M3** | **Yatay Akıntı Tüneli (`A/D` Basılı Tutma)** | **1.00** (3 / 3) | 5 dengeli minigame (5×10) ve tekrar önleme mevcutken yeni girdi tipi (`dirHeld`) ve `BarGame` ile benzer takip hissi eklemek şu aşamada düşük önceliklidir. |

> **`DECISIONS.md` Koruması:** `oynanis-arastirma.md` Bölüm 3'te elenen mekanikler (Tetris envanter, bayatlama, pişirme/tütsü, pasif tuzak/sepet, sualtı şehri/yüzen üs, komşuluk bonusu) ve ürün yönü değişikliği gerektirenler (çok oyunculu lobi, silahlı arcade faz, ekipman yıpranması/lisans, 3D su altı kanca motoru) sonraki tur görev havuzuna **alınmamalıdır**.
