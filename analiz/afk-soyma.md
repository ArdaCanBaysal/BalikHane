# T10 — AFK ve Soyma Regresyon / Kayıt Uyumu Denetimi

> **Kapsam:** T1–T9 (+T11) değişikliklerinin yalnızca mevcut kaynak kod (`src/`, `tools/`) ve `ardai`'nin sağladığı son `build` / `npm run denge` çıktısı üzerinden madde madde denetimi. Kaynak koda ve `DECISIONS.md` dosyasına dokunulmamış, kabuk komutu çalıştırılmamıştır.

---

## 1. Özet Tablo

| # | Denetim Maddesi | Durum | Bulgu Özeti |
|---|---|---|---|
| 1 | Eski kayıt yükleme (`parseSave` varsayılanları) | Geçti (2 düşük kenar durum) | T1–T9 yeni kalıcı kayıt alanı eklemedi; mevcut tüm alanlar `parseSave`/`fill`/`sanitizeGame`/`migrateV1` tarafından güvenli varsayılanlarla dolduruluyor. |
| 2 | AFK çift sayım | Geçti (1 düşük yarış riski) | Normal akışta `this.last = performance.now()` ve `G.seen` güncellemesi çift sayımı engelliyor; `rAF` ↔ `visibilitychange` sıralama yarışında en fazla `1 × speedup` sn riski var. |
| 3 | Kısa / uzun gizli sekme | Hatalı (1 orta, 3 düşük) | 10–179 sn arası dönüşlerde modal `"0.0 saat"` gösteriyor; 0 NPC'de bile boş modal açılıyor; `<10 sn` sürede `this.last` koşulsuz sıfırlanıyor; arka planda açılan sekmede `hiddenAt` kurulmuyor. |
| 4 | Seviye 0 kritik | Geçti | `knife.crit === 0` iken `goldSpotChance` ve `goldSpotDuration` kesin `0`, `goldPending` daima `false`, UI `"kapalı"` gösteriyor, `critChance` kalıntısı yok. |
| 5 | Temiz soyma sınırları | Hatalı (1 yüksek, 2 orta, 2 düşük) | `minTargetHits = 3` eşiği nedeniyle `level <= knife.lvl` Normal balıklarda (ve yüksek komboda `d <= 2`) temiz soyma matematiksel olarak ulaşılamaz; 1. hedefte gelen mükemmel kritik de temiz soymayı engeller; hedef vuruşları sessiz. |
| 6 | Halka iptali | Geçti (2 düşük kenar durum) | `leave`, `enter`, `reset`, balık değişimi ve `ui.panel` açılışında `clearCritRing()` çağrılır, halka asılı kalmaz; ancak `ui.panel` açıkken hedefler arkada dönmeye devam eder ve yerel React modalları (`guideOpen`/`controlsOpen`) `ui.panel` değildir. |
| 7 | `slice` kalıntıları | Geçti | `SLICE_SHAPES`, `sliceLine`, `slice` durumu, sürükleme kesim input/çizimi ve UI metinleri tamamen kaldırılmış. |
| 8 | T1–T9 Türkçe dışı yorum / UI metinleri | Geçti (1 düşük CLI çıktısı) | Oyun içi yorumlar ve UI metinleri tamamen Türkçe; yalnızca `tools/denge-botu.ts:143` konsol çıktısında İngilizce `"seed"` terimi ve T4 sonrası eskimiş `"ÖNCE"` etiketi bulunuyor. |

---

## 2. Madde Madde Denetim

### 2.1 Eski Kayıt Yükleme (Yeni Alanların `parseSave` Varsayılanları)

- **T1–T9 şema etkisi:** `src/game/state.ts:46-85` incelendiğinde T1–T9 (+T11) görevlerinin `Game` kayıt şemasına yeni bir kalıcı alan eklemediği doğrulanmıştır.
  - `knife.crit` alanı mevcut haliyle korunmuştur (`src/game/state.ts:52, 101`).
  - Hedef nokta, altın nokta, daralan halka ve isabet/boş tık sayaçları (`targetTimer`, `goldTimer`, `goldPending`, `targetGold`, `critTimer`, `targetHits`, `emptyClicks`) yalnızca `Cleaning` sınıfının çalışma zamanı belleğindedir (`src/three/cleaning.ts:38-46`).
  - Gizli sekme zaman damgası (`hiddenAt`) yalnızca `watchVisibilityAway` kapanışı içindedir (`src/three/visibilityAway.ts:2`).
  - Yeni sabitler (`CLEAN_QUALITY`, `CLEAN_TARGET`, `GOLD_SPOT`) yalnızca `src/data/balance.ts:28-40` altındadır.
- **Eski `v1` ve eksik alanlı `v2` kayıtların `parseSave` (`src/game/store.ts:365-379`) varsayılanları:**
  - `v2` / sürümsüz nesne-`rod` kayıtları: `fill(freshGame(fill(freshMeta(), s.meta)), s)` (`src/game/store.ts:369-371`) eksik alanları `freshGame()`'den doldurur, ardından `sanitizeGame()` (`src/game/store.ts:95-336`) sınırlar ve tipleri doğrular:
    - `rod.owned` → en az `['standart']`, `rod.selected` → `'standart'` (`store.ts:104-108`).
    - `bait` → `selected: 'yemsiz'`, `counts` tüm yem türleri için `>= 0` tam sayı; seçili yemin stoğu `0` ise `'yemsiz'`e düşer (`store.ts:110-121`).
    - `knife.crit` → `intRange(..., 0, COST.crit.max, 0)` ile `[0, 20]` aralığına sıkıştırılır; eksik eski kayıtta `0` (altın nokta kapalı) olur (`store.ts:125`).
    - `marketDemand` → `kind: null, behavior: null, target: 0, progress: 0, remaining: MARKET_DEMAND.firstIn (60)` (`store.ts:217-239`).
    - `contract` → geçersiz veya `claimed: true` ise `null`; `contractOffers` → geçerliler süzülür, `ensureContractOffers(g)` 3 teklife tamamlar; `contractId >= 1` (`store.ts:241-252`).
    - `tutorialSeen` → `fill()` boolean kontrolü ile eksik/geçersizse `false` (`store.ts:23`, `state.ts:123`).
    - `seen` → `Math.min(Date.now(), ...)` ile gelecek tarihler ve geçersiz değerler şimdiki zamana çekilir (`store.ts:334`).
  - Eski `v1` kayıtları (`migrateV1`, `src/game/store.ts:338-363`): `coins`, `rod` (1..10), `knife` (1..10), `basket` (0..30), `inventory` ve `log` dönüştürülür; ardından `sanitizeGame(g)` çağrılarak yukarıdaki tüm yeni alanlar ve `ensureContractOffers(g)` kurulur. `seen` `Date.now()` olduğu için açılışta yapay çevrimdışı kazanç üretmez.
  - Bozuk kayıt koruması (`src/game/store.ts:381-409`): Okunamayan kayıt `balikhane-kayit-yedek-<zaman>` anahtarına yedeklenir; ana anahtar yedeklenemezse `saveBlocked = true` ile ezilmesi önlenir.
- **Bulunan kenar durumları:**
  - **[H-14 · Düşük] `src/game/store.ts:26-33`, `src/game/state.ts:100`:** `freshGame().bait.counts` başlangıçta `{ solucan: 5 }` içerdiği için `fill()` (`store.ts:31`) kaydedilen `bait.counts` nesnesinde `solucan` anahtarı yoksa (`undefined`, örn. kısmi/eski şema) sessizce `solucan: 5` enjekte eder (normal `v2` kayıtlarda `solucan: 0` yazdığı için tetiklenmez).
  - **[H-15 · Düşük · Önceden mevcut] `src/game/store.ts:169` ↔ `src/ui/Panels.tsx:314`:** `Panels.tsx:314` ayıklayıcıda `rail.rawBelow` değerini `51`'e kadar artırmaya izin verir, ancak `sanitizeGame()` (`store.ts:169`) `MAX_LEVEL` (`50`) ile sınırlar; sayfa yenilenince `51 → 50` düşer.
  - *(Bilinen açık not — `TEST.md:83`)* `src/game/store.ts:443` modül üst seviyesinde `simulateAway(...)` hâlâ `try/catch` dışındadır.

---

### 2.2 AFK Çift Sayım

- **Sayfa yükleme (`full = false`) vs gizli sekme dönüşü (`full = true`):**
  - Sayfa açılışında `store.ts:443` `simulateAway((Date.now() - G.seen) / 1000)` çağırır (`full = false`: ≥60 sn eşik, `offlineLimit(G)` tavanı, `offlineEff(G)` = `%6–%10`, `DECISIONS.md:7` ile uyumlu). Sonrasında `G.seen = Math.max(G.seen, Date.now())` güncellenir (`store.ts:439`).
  - Gizli sekmeden dönüşte `watchVisibilityAway` (`src/three/visibilityAway.ts:1-14`) `hiddenAt` değerini tek seferlik tüketir (`hiddenAt = null`, satır 8) ve `World.ts:360-363` `simulateAway(seconds, true)` çalıştırıp hemen `this.last = performance.now()` atar.
  - Gizli sekme başlangıcında `store.ts:450` `save()` ile `G.seen = Date.now()` yazar; dönüşte `simulateAway` `G.seen` değerini tekrar şimdiki zamana çekip `bump()` (`dirty = true`) çağırır; sayfa kapanırken/yenilenirken `pagehide` (`store.ts:449`) `save()` çağırarak güncel `G` ve `G.seen` bilgisini kaydeder. Dolayısıyla sekmeden dönüp sayfayı yenileyince aynı süre `localStorage` üzerinden ikinci kez sayılmaz.
  - `World.dispose()` (`src/three/World.ts:314`) tüm `cleanups` işlevlerini çağırdığı için dinleyici çoğalmaz (`src/main.tsx` içinde `StrictMode` yoktur).
- **Bulunan hata / risk:**
  - **[H-5 · Düşük · Sıralama yarışı] `src/three/World.ts:360-363, 1341-1353`:** `World.loop()` içinde `document.hidden` koruması yoktur. Tarayıcı sekme görünür olurken `rAF` karesini `visibilitychange` olayından önce çalıştırırsa (veya kısıtlanmış arka plan sekmesinde `rAF` nadiren ateşlenirse), `loop()` önce `tick(g, Math.min(1, elapsed) * this.speedup)` işler, hemen ardından `visibilitychange` tüm `seconds` süresi için `simulateAway(seconds, true)` çalıştırır. T2'deki `Math.min(1, elapsed)` tavanı sayesinde olası çift sayım en fazla **`1 × speedup` saniye** ile sınırlıdır; normal olay sırasında (`visibilitychange` önce) `this.last = performance.now()` nedeniyle çift sayım **0 sn**'dir.

---

### 2.3 Kısa / Uzun Gizli Sekme

- **Süre bantlarına göre davranış (`src/three/visibilityAway.ts:1-14`, `src/three/World.ts:360-363`, `src/game/store.ts:432-445`, `src/App.tsx:201-210`):**
  - `seconds < 0` (sistem saati geri alınırsa): `seconds < 10` koşuluyla `null` döner, güvenli.
  - `0 <= seconds < 10`: `simulateAway(seconds, true)` `null` döner; modal açılmaz.
  - `10 <= seconds <= 3600`: `clamped = seconds`, `used = seconds` (`eff = 1`), `step = 2` sn ile simüle edilir, `setOffline()` raporu açar.
  - `3600 < seconds <= 7200`: `clamped = seconds`, `used = seconds`, `step = 4` sn (`901–1800` adım).
  - `seconds > 7200`: `clamped = 7200` (2 saat tavanı), `used = 7200`, `step = 4` sn (`1800` adım); `tick.ts:201-202` (`DAY_LENGTH = 1200`) ve `tick.ts:209-210` (`surge` 20 sn) 4 sn adımla güvenlidir.
- **Bulunan hatalar:**
  - **[H-1 · Orta] `src/App.tsx:204`:** Çevrimdışı/AFK raporu başlığı `{(offlineReport.seconds / 3600).toFixed(1)} saat` biçimindedir. T1 ile gizli sekme eşiği 10 sn'ye indirildiği için **10 sn – 179 sn (< 3 dk)** arası her sekme dönüşünde başlık **`"Sen yokken · 0.0 saat"`** yazar.
  - **[H-2 · Düşük–Orta] `src/game/store.ts:432-445`, `src/App.tsx:201-210`:**
    1. `simulateAway()` hiçbir üretim/kazanç olmadığında da (`caught === 0 && cleaned === 0 && sold === 0 && coins === 0`, örn. henüz NPC alınmamış erken oyunda) rapor döndürür; oyuncu 10–15 sn sekme değiştirdiğinde `"+0 🪙"` gösteren boş modal açılır.
    2. Bir `offlineReport` modalı hâlâ ekrandayken sekme tekrar gizlenip ≥10 sn sonra dönülürse `setOffline()` (`store.ts:445`) mevcut raporu toplamak yerine **üzerine yazar** (ekonomi durumundaki kazanç korunur, ancak ilk dönemin rapor özeti kaybolur).
  - **[H-3 · Düşük] `src/three/World.ts:360-363`:** `this.last = performance.now()` çağrısı `simulateAway` sonucuna bakmadan koşulsuz çalışır. `seconds < 10` (örn. 5–9 sn) sekme geçişlerinde `simulateAway` `null` döndüğü halde `this.last` sıfırlandığından, T2'nin 1 sn'lik `economyDt` telafisi dahi iptal olur ve geçen kısa sürenin tamamı düşer.
  - **[H-4 · Düşük] `src/three/visibilityAway.ts:2-11`:** Oyun doğrudan arka plan sekmesinde açıldığında (`document.hidden === true` iken `watchVisibilityAway` kurulduğunda) `hiddenAt` başlangıçta `null` kalır; kullanıcı sekmeye ilk kez geçtiğinde `hiddenAt !== null` koşulu sağlanmadığından `onReturn` hiç çağrılmaz ve arka planda geçen uzun süre yalnızca ilk karedeki 1 sn `economyDt` kadar işlenir.

---

### 2.4 Seviye 0 Kritik

- `src/game/logic.ts:144-146`: `critLevel(g)` değeri `[0, COST.crit.max]` (`0..20`) aralığına sıkıştırılır; `critLevel(g) === 0` iken hem `goldSpotChance(g)` hem `goldSpotDuration(g)` kesin **`0`** döner.
- `src/three/cleaning.ts:168-169`: Yeni balık yüklendiğinde `this.goldPending = chance > 0 && Math.random() < chance;` çalışır. `chance === 0` iken `Math.random() === 0` gelse bile `goldPending` **`false`** kalır; `moveTarget()` (`cleaning.ts:301-304`) `targetGold = false`, `goldTimer = 0` atar; `pointerDown()` (`cleaning.ts:120`) kritik halka dalına hiç girmez.
- `src/data/balance.ts:35-40`: Sv 1'de `0.0025 + 0.00075 = 0.00325` (`%0,325`, ~308 balıkta 1, `0.225` sn), sv 20'de `0.0025 + 20 × 0.00075 = 0.0175` (`%1,75`, ~57 balıkta 1, `0.70` sn); tüm seviyelerde eski `%5–%25` tık başı olasılığın belirgin altındadır ve yorum doğru hesap verir.
- `src/ui/Panels.tsx:164-177`: Bıçak sekmesi `goldSpotChance` ve `goldSpotDuration` fonksiyonlarını doğrudan kullanır; seviye 0'da `"Seviye 0: altın nokta kapalı."` ve `"Şimdi: kapalı → Sonraki: her ~308 balıkta çıkar ve 0.23 sn sürer"` yazar; `% şans` ifadesi kalmamıştır.
- `critChance` kalıntısı taraması: `src/data/balance.ts`, `src/game/logic.ts`, `src/three/cleaning.ts`, `src/ui/Panels.tsx` ve `tools/denge-botu.ts` içinde hiçbir `critChance` kullanımı kalmamıştır.
- **Sonuç:** Hata bulunmadı.

---

### 2.5 Temiz Soyma Sınırları

- **Kod kuralı:** `src/data/balance.ts:28` (`CLEAN_QUALITY = { maxEmptyClickRate: 0.25, minTargetHits: 3 }`) ve `src/three/cleaning.ts:367-370`:
  ```ts
  const totalClicks = this.targetHits + this.emptyClicks;
  const tidy = !hard
    && this.targetHits >= CLEAN_QUALITY.minTargetHits
    && this.emptyClicks / totalClicks <= CLEAN_QUALITY.maxEmptyClickRate;
  ```
- **Sınır değer kontrolü:**
  - `totalClicks === 0` (sadece basılı tutarak otomatik soyma): `targetHits >= 3` kısa devre yaptığı için `0 / 0` (`NaN`) oluşmaz, `tidy = false`.
  - `targetHits = 3, emptyClicks = 1` → `1 / 4 = 0.25 <= 0.25` → `tidy = true`.
  - `targetHits = 3, emptyClicks = 2` → `2 / 5 = 0.40 > 0.25` → `tidy = false`.
  - `hard` (`p.level - g.knife.lvl >= 3`): `!hard` nedeniyle daima `tidy = false`.
  - Halka içi tıklamalar (`cleaning.ts:106-111`): `emptyClicks` artırmadan `resolveCrit()` çağırıp döner (boş tık oranını bozmaz).
- **Bulunan hatalar:**
  - **[H-7 · Yüksek] `src/three/cleaning.ts:129, 359, 367-370`, `src/data/balance.ts:28, 46`, `tools/denge-botu.ts:17-22` — Düşük/eşit seviyeli balıklarda temiz soyma matematiksel olarak ulaşılamaz:**
    - Hedef isabeti `strike(2, true, 0.75, time)` ile en az **`2.0`** güç verir (`clickPower = 1`, `combo = 0`).
    - `CLICK_TABLE` (`balance.ts:46`) tablosuna göre bıçakla aynı veya daha düşük seviyeli **tüm Normal boy (`z = 0`) balıklarda**:
      - `d <= -3` (`need = 1`): 1 hedef vuruşunda biter (`targetHits = 1 < 3`).
      - `d = -2` (`need = 2`): 1 hedef vuruşunda biter (`targetHits = 1 < 3`).
      - `d = -1` (`need = 3`): 2 hedef vuruşunda (`≥4`) biter (`targetHits = 2 < 3`).
      - `d = 0` (`need = 4`): 2 hedef vuruşunda (`≥4`) biter (`targetHits = 2 < 3`).
    - Dolayısıyla oyuncu bıçağını avladığı balık seviyesinde tuttuğunda hiçbir Normal boy balıkta **"Temiz soyma ×3"** alamaz.
    - Üstelik `this.combo` balıklar arasında sıfırlanmadığı için yüksek komboda (örn. `combo = 20` → tek hedef vuruşu `2 × 3 = 6` güç) veya `Usta Eli` (`click`) yeteneğiyle `d = +1` (`need = 6`) ve `d = +2` (`need = 9`) Normal balıklarda bile 1–2 hedef vuruşuyla balık biter ve `minTargetHits = 3` sağlanamaz (`d >= 3` ise `!hard` yüzünden zaten engellidir).
    - Aynı zamanda `tools/denge-botu.ts:17-22` (`botCleanQuality`) `need` değerine bakmaksızın `targetHits ∈ {3, 4, 5}` çektiği için gerçek oyuncunun %0 temiz soyabildiği `d <= 0` balıklarda bot ~%66,7 oranında `×3` bonus alır.
  - **[H-8 · Orta] `src/three/cleaning.ts:118-126, 168-169, 265-268, 301-304, 367-370` — Mükemmel kritik ("KRİTİK!") temiz soymayı engeller:**
    - Altın nokta balık açılışında tek kez zarlanır (`cleaning.ts:169`) ve `moveTarget()` ilk çağrısında (`cleaning.ts:301-302`) **daima 1. hedefte** görünür.
    - Oyuncu bu ilk hedefi vurup (`targetHits = 1`) daralan halkayı `perfect` zamanlamayla tamamlarsa `strike(0, true, 0.75, time, this.cleanNeed())` (`cleaning.ts:266`) balığı tek seferde bitirir.
    - Bitiş anında `targetHits === 1 < 3` olduğundan **mükemmel kritikle bitirilen balık hiçbir zaman `×3` temiz soyma bonusu alamaz**, her zaman `×2,5` değerinde biter.
  - **[H-9 · Orta] `src/three/cleaning.ts:129, 269-273, 360` — Hedef vuruşları ve yakın/kaçan halka vuruşları sessiz:**
    - `strike()` içindeki `if (mult === 1) audio.play('scrape', 1 + this.combo * 0.04)` (`cleaning.ts:360`) yalnızca `mult === 1` için ses çalar. Hedef isabeti `mult = 2` (`cleaning.ts:129`), yakın halka `mult = 4` (`cleaning.ts:270`) ve kaçan halka `mult = 0` (`cleaning.ts:272`) olduğu için başarılı hedef tıklamalarında soyma sesi hiç çalmaz.
  - **[H-10 · Düşük] `src/three/cleaning.ts:181, 272, 348-356` — Halka zaman aşımında (`miss`) kombo/zamanlayıcı güncellenmesi:**
    - `critTimer === 0` olduğunda `resolveCrit(time, 'miss')` `manual = true` ile `strike(0, true, 0.75, time, 1)` çağırır (`cleaning.ts:272`). Oyuncu tıklamadığı halde `this.lastClick = time` yenilenir (ve önceki tık `< 0.75` sn içindeyse kombo artabilir).
  - **[H-11 · Düşük] `src/three/cleaning.ts:119, 131, 186` — Aynı karede ikinci tıklamanın boş sayılması:**
    - Hedef vurulduğunda `this.targetTimer = 0` yapılır (`cleaning.ts:119`), yeni hedef sonraki `update()` karesinde `moveTarget()` ile üretilir (`cleaning.ts:186`). Aynı animasyon karesinde gelen hızlı ikinci tıklama `targetTimer === 0` nedeniyle `else` dalında `emptyClicks++` sayılır.
  - **[H-12 · Düşük] `src/three/cleaning.ts:265-268, 372-376` — `cleanOut` doluyken `KRİTİK!` bildirimi:**
    - Kuyruktan soyarken `cleanOut` dolmuşsa `strike()` içindeki `A.cleanDone` `false` dönüp balığı iptal etse de `resolveCrit()` ardından `audio.play('crit')` ve `'KRİTİK!'` metnini yine çalıştırır.

---

### 2.6 Halka İptali

- **Temiz iptal yolları doğrulandı:**
  - `CRIT_RING_DURATION = 0.8` sn (`≤ 1 sn`), `CRIT_PERFECT_REMAINING = [0.12, 0.22]` (`src/three/cleaning.ts:21-22`); görsel halka `radius * 2.4 * left` ile iç çember `radius * 0.42` tam `left = 0.175` noktasında örtüşür (`cleaning.ts:220-224`).
  - Altın noktaya açılış basışı `critTimer = CRIT_RING_DURATION` atayıp `return` eder (`cleaning.ts:120-125`); açılış basışı halkayı sonuçlandırmaz.
  - Halka aktifken otomatik soyma (`held`) `this.critTimer === 0` koşuluyla duraklatılır (`cleaning.ts:191`).
  - `E` / `Esc` ile soymadan çıkış (`World.ts:374, 433` → `cleaning.leave()`, `cleaning.ts:81`): `clearCritRing()` çağrılır.
  - Göç / sıfırlama / kayıt yükleme (`World.ts:341` → `cleaning.reset()`, `cleaning.ts:99`): `clearCritRing()` çağrılır.
  - Yan listeden balık değiştirme veya kuyruğun boşalması (`cleaning.ts:155-161`): `clearCritRing()` çağrılır.
  - `Tab` / `Yönetim` / `Pazar` / `Aktarım` paneli açılışı (`cleaning.ts:137`): `if (getUi().panel) this.clearCritRing();` çağrılır; panel açıkken `World.ts:383` tıklamaları engeller ve halka asılı kalmaz.
- **Bulunan kenar durumları:**
  - **[H-13 · Düşük] `src/three/cleaning.ts:137, 178-187` ve `src/App.tsx:34-36, 223-254`:**
    1. `cleaning.ts:137` yalnızca `this.clearCritRing()` çağırıp devam ettiği için `ui.panel` açıkken arka planda `targetTimer`/`goldTimer` akmaya ve hedefler yer değiştirmeye devam eder.
    2. `App.tsx:34-36` içindeki `guideOpen` (İlk oyun rehberi) ve `controlsOpen` (Kontroller) modalları `ui.panel` durumuna bağlı değildir. Bu modallar soyma sırasında açılırsa `cleaning.ts:137` tetiklenmez; halka asılı kalmaz ama arka planda 0.8 sn içinde `miss` ile sonlanır.

---

### 2.7 `slice` Kalıntıları

- Denetlenen tüm kaynak dosyalar (`src/three/cleaning.ts`, `src/three/World.ts`, `src/data/balance.ts`, `src/data/fish.ts`, `src/game/*.ts`, `src/ui/Panels.tsx`, `src/App.tsx`, `src/audio.ts`, `tools/denge-botu.ts`) içinde:
  - `SLICE_SHAPES`, `sliceLine`, sürükleyerek kesim durumu, `pointerMove`/`pointerUp` soyma bağlantısı ve ilgili UI metinleri **tamamen silinmiştir**.
  - Yassı (`kalkan`, `vatoz`) ve uzun (`zargana`, `turna`, `lambuka`, `yelken`, `kilic`, `marlin`, `mersin`) türler dahil tüm balıklar tek hedef noktalı soyma akışını kullanır.
  - `src/App.tsx:159` satırındaki `"tıkla ya da sürükle"` ifadesi kamera bakışı içindir; soyma ile ilgisi yoktur.
  - Koddaki tek `.slice(...)` kullanımları standart JS dizi/dize yöntemleridir (`actions.ts:108`, `ui.ts:49, 54`, `minigames.ts:43`).
- **Sonuç:** Kalıntı bulunmadı.

---

### 2.8 T1–T9'da Eklenen Türkçe Dışı Yorum / UI Metinleri

- **Yorumlar:**
  - `src/data/balance.ts:35-36` (T7 altın nokta hesabı): Türkçe.
  - `src/game/logic.ts:181` (T4 `porterRate` hesabı): Türkçe (`// T3 ölçümü: 33/53 taşıma oranı → 36 × 33/53 ≈ 22.4 sn temel süre.`).
  - `src/three/visibilityAway.ts`, `src/three/cleaning.ts`: Yeni Türkçe dışı yorum yok.
- **UI metinleri:**
  - `src/three/cleaning.ts:207, 210, 247, 268, 373, 382`: Tümü Türkçe (`"Hedefe tıkla ya da basılı tut"`, `"Hedef ... · Boş ..."`, `"KRİTİK!"`, `"Temiz soyma ×3"` vb.).
  - `src/ui/Panels.tsx:167, 173, 176-177, 182`: Tümü Türkçe (`"Seviye 0: altın nokta kapalı."`, `"her ~... balıkta çıkar ve ... sn sürer"`, `"Şimdi: ... → Sonraki: ..."`).
- **Bulunan tek Türkçe dışı metin (CLI araç çıktısı):**
  - **[H-6 · Düşük] `tools/denge-botu.ts:143`:** Konsol çıktısında İngilizce `"seed"` sözcüğü geçiyor (`ÖNCE · 10 dk (seed 0xD3A6CE, 1 balıkçı + 1 hamal + 1 satıcı): ...`). Ayrıca T4'te `porterRate` temel süresi `22.4` sn'ye düşürüldükten sonra aynı satır hâlâ `"ÖNCE"` etiketiyle basıldığı için güncel durumu yanlış etiketliyor.

---

## 3. Bulunan Hatalar Özeti (Öncelik Sırasıyla)

| Kod | Önem | Dosya ve Satır | Sorun |
|---|---|---|---|
| **H-7** | Yüksek | `src/three/cleaning.ts:129, 359, 367-370`, `src/data/balance.ts:28, 46`, `tools/denge-botu.ts:17-22` | `minTargetHits = 3` ve hedef vuruşunun `≥2` güç vermesi nedeniyle `level <= knife.lvl` Normal balıklarda (`need <= 4`) ve yüksek komboda `d <= 2` balıklarda temiz soyma (`×3`) matematiksel olarak ulaşılamaz; denge botu bu sınırı modellemediği için gerçek oynanışla ayrışır. |
| **H-1** | Orta | `src/App.tsx:204` | Gizli sekme dönüşünde 10–179 sn arası süreler `(seconds / 3600).toFixed(1)` yüzünden `"Sen yokken · 0.0 saat"` olarak görünür. |
| **H-8** | Orta | `src/three/cleaning.ts:118-126, 168-169, 265-268, 301-304, 367-370` | Altın nokta her zaman 1. hedefte açıldığı için mükemmel kritikle (`power = cleanNeed()`) tek seferde bitirilen balık `targetHits = 1 < 3` kuralına takılıp temiz soyma (`×3`) alamaz. |
| **H-9** | Orta | `src/three/cleaning.ts:129, 269-273, 360` | `if (mult === 1)` koşulu nedeniyle hedef isabeti (`mult = 2`), yakın halka (`mult = 4`) ve kaçan halka (`mult = 0`) `scrape` sesi çalmaz. |
| **H-2** | Düşük–Orta | `src/game/store.ts:432-445`, `src/App.tsx:201-210` | 0 NPC'de ≥10 sn sekme değişiminde `+0 🪙` boş rapor açılır; rapor açıkken ikinci sekme dönüşü ilk rapor özetinin üzerine yazar. |
| **H-3** | Düşük | `src/three/World.ts:360-363` | `this.last = performance.now()` koşulsuz çalıştığından `<10 sn` gizli sekmede 1 sn'lik `economyDt` telafisi de silinir. |
| **H-4** | Düşük | `src/three/visibilityAway.ts:2-11` | Arka plan sekmesinde açılan sayfada `hiddenAt` kurulmaz; ilk öne gelişte arka plan süresi simüle edilmez. |
| **H-5** | Düşük | `src/three/World.ts:360-363, 1341-1353` | `loop()` içinde `document.hidden` koruması olmadığından `rAF` `visibilitychange`'den önce ateşlerse en fazla `1 × speedup` sn çift sayım riski oluşur. |
| **H-6** | Düşük | `tools/denge-botu.ts:143` | Konsol çıktısında İngilizce `"seed"` kelimesi ve T4 sonrası eskimiş `"ÖNCE"` etiketi duruyor. |
| **H-10** | Düşük | `src/three/cleaning.ts:181, 272, 348-356` | Halka `miss` zaman aşımı `manual = true` geçerek `lastClick`/komboyu etkileyebilir. |
| **H-11** | Düşük | `src/three/cleaning.ts:119, 131, 186` | Aynı karede hedef sonrası hızlı ikinci tık `targetTimer === 0` nedeniyle `emptyClicks` artırır. |
| **H-12** | Düşük | `src/three/cleaning.ts:265-268, 372-376` | Kuyrukta `cleanOut` doluyken `perfect` kritik `A.cleanDone` başarısız olsa da `crit` sesi ve `"KRİTİK!"` yazısı gösterir. |
| **H-13** | Düşük | `src/three/cleaning.ts:137, 178-187`, `src/App.tsx:34-36, 223-254` | `ui.panel` açıkken hedefler arkada dönmeye devam eder; `guideOpen`/`controlsOpen` modalları `ui.panel` olmadığı için halkayı anında iptal etmez (0.8 sn'de `miss` olur). |
| **H-14** | Düşük | `src/game/store.ts:26-33`, `src/game/state.ts:100` | Kısmi/eski kayıtta `bait.counts.solucan` anahtarı yoksa `fill()` varsayılan `5` solucan ekler. |
| **H-15** | Düşük | `src/game/store.ts:169`, `src/ui/Panels.tsx:314` | UI `rail.rawBelow` değerini `51`'e çıkarabiliyor ama `sanitizeGame` yüklemede `50`'ye indiriyor (önceden mevcut). |

---

## 4. `ardai` Build ve Denge Sonucu

`ardai`'nin T10 öncesi son kontrol çıktısı:

### Build (`npm run build`)
- **Durum:** Geçti (`✓ built in 3.92s`)
- **Çıktı:** `dist/index.html` — `18,768.81 kB │ gzip: 13,602.32 kB` (`style-Fy-7Tjgi.css`)

### Denge Botu (`npm run denge`)
- **Durum:** Geçti
- **Öne çıkan dönüm noktaları:**
  - `6.7 sa`: Olta Atölyesi 2, Oduncu Kampı 5
  - `8.8 sa`: Patron: Koy Ahtapotu
  - `9.2 sa`: Olta 30
  - `9.6 sa` / `10.0 sa`: Pazar 2 / Pazar 3
  - `10.7 sa` / `12.7 sa`: Taş Ocağı 2 / Taş Ocağı 3
  - `11.4 sa` / `68.8 sa`: Balıkhane 3 / Balıkhane 4
  - `12.2 sa`: Bıçakçı 2
  - `13.1 sa`: Lonca 1
  - `13.9 sa`: Kulübe 6, Tersane 1
  - `14.4 sa`: Olta Atölyesi 3
  - `20.6 sa`: Olta 40
  - `46.6 sa`: Göç açıldı (köy seviyesi 8)
  - `59.7 sa`: Ray Atölyesi 1
- **Bitiş özeti:** `80.1 saat · olta 40 · bıçak 30 · köy 8 · NPC 12 · sikke 4.33e+8`
- **Akış/dk:** `tutulan 45.2 · taşınan 45.2 · soyulan 45.2 · satılan 44.8`
- **10 dk darboğaz ölçümü (`seed 0xD3A6CE`, 1 balıkçı + 1 hamal + 1 satıcı):**
  - `yakalanan 59 · taşınan 53 · satılan 53 · kıyı deposu ilk dolum yok · dolu 0 sn`
  - **Değerlendirme:** Taşınan (`53`) ve satılan (`53`), yakalananın (`59`) `-%10,2` içinde (`±%15` T4 kabul bandında) ve kıyı deposu 10 dk boyunca hiç dolmuyor (`0 sn`).
