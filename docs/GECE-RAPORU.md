# Gece görevi raporu — 2026-12-19 (T28 güncellemesi, T24–T27 sonrası)

Bu rapor `ardai-sonuclar/hedef.md` ve `docs/GECE-GOREVI.md` içindeki G1–G8 maddelerinin, T24–T27 döneminde tamamlanan `1.21.0` (çok oyunculuda tam görünüm) ve `1.21.1` (rehber ve tanıtım pencereleri) güncellemeleri sonrasındaki kaynak kod (`CURRENT_VERSION = 1.21.1`) ile son `ardai` kontrol çıktısına göre durumunu özetler.

**Genel durum: Bitti DEĞİL.**
- G5 uygulanmadı ve FPS / draw call / üçgen / CPU ölçümü **denenemedi**.
- G1, G2, G4 ve G8'de koddaki açık eksikler sürüyor (G2 tavanlar ve 4 ustalık arayüzü, G4 3B hedef ok/işareti, G8 kilitli yeni gardırop parçalarının kazanma yolları, G1 eski kontrol açıklaması ve 2B HUD çakışma koruması).
- G3, G6 ve G7 dahil hiçbir görsel/canlı akış tarayıcıda (masaüstü), telefonda veya iki canlı tarayıcı oturumuyla **denenemedi**.
- Bu oturumda (T28) komut çalıştırma yasağı nedeniyle yerel `npm run server:test`, `npm run build`, `npm run denge`, `npm run test:kayit`, `npm run toplama`, `tools/test-perf.ts`, git yedek etiketleri, `gece-2026-12-19` dalı ve SQLite yedeği **denenemedi** / doğrulanamadı.

> Not: Bu görevde (T28) koda dokunulmadı ve yerel shell, git, build, test, denge botu veya tarayıcı komutu çalıştırılmadı. Aşağıdaki tüm bulgular kaynak kodun doğrudan okunmasına ve görev isteminde iletilen son `ardai` kontrol çıktısına dayanır. Denenmemiş hiçbir davranış "çalışıyor" veya "bitti" olarak işaretlenmemiştir.

---

## Son Kontrol Çıktısı (`ardai`) ve Çalıştırılmayan Denemeler

### `ardai` tarafından iletilen son çıktı
- **`npm run denge`:**
  - `✓ Zorunlu denge kuralları tuttu.` (`HEDEF (henüz zorunlu değil):` uyarı bloğu basılmadı.)
  - Göç kazancı (`%80` ilerlemeye): `ilk tur 4.5 sa / göç sonrası en iyi ikinci tur 1.4 sa = 3.21 kat` (hedef `1.3`).
  - Görünür son profil (`göç (40 saatte bir)`): `2722 alım · en uzun boşluk 40 dk (19.9 sa anında) · en yüksek ilerleme %93 · elle toplama 79 dk`; 1. tur `%50 → 3.9 sa · %65 → 4.3 sa · %80 → 4.5 sa · %90 → 5.8 sa`; 2. tur `%50 → 1.0 sa · %65 → 1.2 sa · %80 → 1.4 sa · %90 → 3.0 sa`; 3. tur `%50 → 1.1 sa · %65 → 1.2 sa · %80 → 1.4 sa · %90 → 3.0 sa`; göçler `40.0 sa (+128 inci), 80.4 sa (+136 inci)`.
  - Çıktının üst bölümü istemde kesik olduğundan (yalnız 25 saatlik profilin son göç satır ucu görünüyor: `50.6 sa (+126 inci), 75.6 sa (+126 inci), 100.8 sa (+129 inci)`) göçsüz profillerin ve 15/25 saatlik göç profillerinin tek tek boşluk/ilerleme değerleri bu metinden okunamamıştır.
  - Kod gerçeği (`tools/denge-kurallari.ts`): `zorunlu().yeniSeviyeler` koşulu `COST.tool.max > 15` kontrolüne bağlıdır; `src/data/balance.ts` içinde `COST.tool.max = 15` kaldığı için 100 saatlik boşluk ve göçsüz `%97` kuralları henüz zorunlu katmana geçmemiştir.
- **`$ npm run server:test → geçti`:**
  - `ardai` kontrolünde `server/test.ts` (HTTP/WS, ortak gemi sunucu kuralları) ve `server/test-client.ts` (iki oyunculu istemci mantığı + `1.21.0` sahip olunmayan kozmetik reddi ve kozmetik yayını) geçti olarak raporlandı.

### Açıkça "denenemedi" olan kontroller
- **Yerel `npm run server:test` (bu oturumda) ve eksik test kapsamı:** Bu oturumda komut çalıştırma yasağı nedeniyle `npm run server:test` yerel olarak çalıştırılamadı (**denenemedi**). Ayrıca `server/test.ts` ve `server/test-client.ts` içinde G3 Ustabaşı (kişi başına istasyon hızlandırma) ve G4 Rehber/Tanıtım için otomatik sunucu testi bulunmadığından bu davranışlar `server:test` ile de **denenemedi**.
- **Tarayıcı (masaüstü):** Hiçbir görev (G1–G8) masaüstü tarayıcıda canlı açılarak ve ekran görüntüsü incelenerek **denenemedi**.
- **Telefon (dar ekran / dokunmatik):** Hiçbir görev telefon boyutunda veya dokunmatik girdiyle **denenemedi**.
- **İki canlı tarayıcı oturumu:** G6 ortak gemi, G3 oyuncu başına Ustabaşı ve G8 diğer oyuncuların tam görünümü/yoldaşları iki gerçek tarayıcı oturumuyla **denenemedi**.
- **FPS ve sahne performans ölçümü (G5):** Köy, açık deniz, kalabalık köylü, gece ve fırtına sahnelerinde draw call, üçgen, kare başı CPU süresi ölçümü, önce/sonra ekran görüntüsü karşılaştırması ve `npx tsx tools/test-perf.ts` **denenemedi**.
- **Diğer çalıştırılmayan yerel araçlar:** `npm run build`, `npm run test:kayit` ve `npm run toplama` bu oturumda çalıştırılmadı ve çıktısı görülmedi (**denenemedi**).

---

## T23 Sonrası Değişiklikler (T24–T27)

### `1.21.0` — Çok oyunculuda tam görünüm (G8)
- `server/sim.ts`:
  - `sendPoses` artık her oyuncu için `hat`, `outfit`, `rodSkin` (sahiplik doğrulamalı) ve `wardrobe` (`pe.wardrobeEquipped`) bilgisini diğer oyunculara gönderiyor.
  - `command` içinde `setHat`, `setOutfit`, `setWardrobeItem` ve `setRodSkin` komutlarının tamamı `room.posDirty = true` işaretliyor (T23'te `setWardrobeItem` için açık bırakılan anında yayın eksiği giderildi).
- `server/commands.ts`: `runCommand` içinde sahip olunmayan kozmetikler sunucuda reddediliyor (`setWardrobeItem`, `setHat`, `setRodSkin`, `setBoatLook.paint` ve `setBoatLook.flag` → `false`).
- `src/net/client.ts` ve `src/net/peers3d.ts`:
  - `PeerPos` tipine `rodSkin` ve `wardrobe` eklendi.
  - Diğer oyuncuların 3B modeline `applyWardrobe` uygulanıyor; şapka stili değiştiğinde eski şapka/üniforma 3B modelleri `disposeGroupChildren` ile temizleniyor.
  - Diğer oyuncuların elindeki olta (`makeRod`, `applyRodWardrobe`, `rodSkin`) ve peşinden gelen yoldaşı (`makeCompanion`, değişimde `dispose`) eklendi.
- `src/three/World.ts`: Ortak gemide kaptanın burun süsü (`getPeer(shared.captain)?.wardrobe?.boatFigure`), tekne boyası ve bayrağı diğer oyunculara yansıtılıyor.
- `src/three/casting.ts`: Oyun içi atışta `rodWardrobeDef(g.meta.wardrobeEquipped.rod)` ile şamandıra (`bobTop.color`) ve misina (`line.material.color`) renkleri uygulanıyor (T23 raporunda eksik sanılan bu bağlantı kodda mevcuttur).
- `server/test-client.ts`: Sahip olunmayan kozmetiklerin sunucuda `uygulanamadi` ile reddedildiği ve sahip olunan `top`/`rod`/`companion`/`boatFigure`/`rodSkin` değişikliklerinin diğer oyuncunun `peers` listesine iletildiği otomatik entegrasyon testine eklendi.
- `src/changelog.ts`: `1.21.0` (`Çok oyunculuda tam görünüm`) sürüm notu eklendi.

### `1.21.1` — Rehber ve tanıtım pencereleri (G4)
- `src/game/guide.ts`:
  - `yem` tanıtımı artık `g.bait.selected !== 'yemsiz'` ile ilk yem seçildiğinde (`solucan` dahil) açılıyor (T23'teki açık nokta giderildi).
  - `altin-agac` tanıtımı `prompt.startsWith('✨ Altın ')` ile hem altın ağaç hem altın kaya bulunduğunda tetikleniyor.
  - `ustabasi` tanıtımı `g.workerAssist.left > 0 && g.workerAssist.kind !== null && foremanWorkerCount(g, g.workerAssist.kind) > 0` koşuluyla yalnızca ilgili köylü varken çıkıyor.
- `src/App.tsx` ve `src/three/World.ts`:
  - `useLayoutEffect` ile `pauseOverlay` (`guideOpen || activeIntro || controlsOpen || offlineReport || !ui.started || netBlocked || ui.crate || ui.feedbackOpen`) yönetiliyor; `World.ts` içinde `isPaused()` durumunda klavye tuşları, `held`, `dragging`, `tap`, `dir`, `touchInput` sıfırlanıyor ve aktif fare kilidi (`pointerLockElement`) bırakılıyor.
  - `guideOpen` veya `activeIntro` açıkken `TouchControls` gizleniyor.
  - Ayarlar üzerinden `guideHook.show` ("Rehberi yeniden göster") çağrıldığında `setUi({ panel: null })` ile açık panel kapatılıyor.
  - `previousIntros` etkisi `!ui.started` iken tanıtım kuyruğuna ekleme yapmıyor (başlangıç ekranında eski kayıtlar için tanıtım birikmiyor).
- `src/changelog.ts`: `1.21.1` (`Rehber ve tanıtım pencereleri`) sürüm notu eklendi.

---

## G1–G8 Güncel Özeti

| Madde | Başlık | Durum | Özet |
|---|---|---|---|
| G1 | Toplama mini oyunu (odun ve taş) | **Kısmen yapıldı — bitti değil** | `1.17.0` + T21 kodlandı; Ayarlar→Kontroller metni eski, 2B HUD çakışma koruması yok; tarayıcı, telefon ve `npm run toplama` **denenemedi**. |
| G2 | Göç ve pahalılanan seviyeler | **Kısmen yapıldı — bitti değil** | `1.19.0`, `1.20.1`, `1.20.2` kodlandı ve `ardai` `npm run denge` geçti; fakat mevcut eşya/bina/köylü tavanları artmadı (`COST.tool.max = 15`), `MAX_LEVEL = 100`, 4 ustalığın satın alma arayüzü (`Panels.tsx`) hâlâ yok; tarayıcı/telefon **denenemedi**. |
| G3 | Ustabaşı: her istasyonda | **Kodlandı — bitti değil** | `1.12.0`, `src/game/foreman.ts`, HUD rozeti, köylü/tekne üstü `👷` simgesi ve sunucu ayrımı kodlandı; `server:test` içinde Ustabaşı senaryosu yok, tarayıcı, telefon ve iki oturumla **denenemedi**. |
| G4 | İlk 10 dakika rehberi ve tanıtım pencereleri | **Kısmen yapıldı — bitti değil** | `1.18.0` + `1.21.1` ile sıralı adımlar, tanıtım tetikleri, tam girdi/fare kilidi durdurma ve eski kayıt koruması kodlandı; 3B dünyada hedef ok/işareti hâlâ yok (yalnız HUD'da `➡️`), tarayıcı ve telefonda **denenemedi**. |
| G5 | FPS optimizasyonu | **Kodlandı — tarayıcı ölçümü bekleniyor** | `perfMonitor.ts` (`PerfSnapshot` / `getSnapshot()`), `World.debug.metrics()`, bulut/nilüfer/toplanabilir ağaç-kaya `mergeStatic`, `shadowFish` `InstancedMesh`, gece martı & boş parçacık havuzu atlama ve uzak NPC seyreltme kodlandı; tarayıcıda önce/sonra ölçümü ve `test-perf.ts` / `build` / `server:test` / `denge` çalıştırması **ölçülmedi / denenemedi**. |
| G6 | Ortak gemi (çok oyunculu) | **Kodlandı — bitti değil** | `1.20.0`, `server/boat.ts`, `server/sim.ts` ve `src/three/sharedBoat.ts` kodlandı; `ardai` `server:test` sunucu kurallarını doğruladı, ancak yerel `server:test`, `hookRecovered` istemci olta kapanışı, masaüstü/telefon ve iki canlı tarayıcı oturumu **denenemedi**. |
| G7 | Gemi adı ekranı kapatıyor | **Kodlandı — bitti değil** | `1.19.1` ve `src/three/boatLabel.ts` kodlandı; 1. ve 3. şahıs gizlenme ve kıyıdan yaklaşınca ölçeklenme tarayıcı ve telefonda **denenemedi**. |
| G8 | Kişiselleştirme (Gardırop büyüsün) | **Kısmen yapıldı — bitti değil** | Katalog, 3B modeller, yoldaşlar, 3B dönen önizlemeli/silüetli panel, oyun içi şamandıra/misina rengi ve `1.21.0` çok oyunculu tam görünüm + sunucu doğrulaması kodlandı; kilitli yeni parçaları açan kazanma yolları hâlâ bağlı değil, yeni gemi boyası/bayrağı eklenmedi; tarayıcı, telefon ve iki canlı oturum **denenemedi**. |

---

## Madde Madde Ayrıntılar

### G1. Toplama mini oyunu (odun ve taş)
- **Durum:** Kısmen yapıldı — bitti değil (kodlandı; metin/yerleşim eksikleri ve canlı test eksiği var).
- **Yapılanlar:** `src/three/World.ts`, `src/three/playerCamera.ts`, `src/three/gather.ts`, `src/game/gatherYield.ts`, `src/game/logic.ts`, `src/game/tick.ts`, `src/data/balance.ts`, `src/ui/Panels.tsx` ve `src/changelog.ts` (`1.17.0`) + T21:
  - E ile sabit toplama kipi (`mode === 'gather'`), yürümeyi kilitleme, sabit kamera ve pointer lock bırakma.
  - Aynı anda 4 nokta (`GATHER.spotCount = 4`), basılı tutmanın saymaması, iki tık arası en az 80 ms, 4 isabet, süresi dolan noktanın yerine cezasız yenisi, panel/pencere açıkken sürelerin durması (`isPaused()`), E/Esc ile ilerlemeyi koruyan çıkış, vuruş sesi/parçacık/sarsıntı/uçan `+1`.
  - Ödül kademeleri (`Alet 0/3/6/9/12/15 → 2/4/8/16/32/64`), altın ağaç/kaya (`×4`), işçi üretiminin `gatherYield(g.knife.tool)` ile ölçeklenmesi, şapka/inci yeteneği ile `spotLife` uzaması ve `tasli` kıyı özelliği (`×2` taş, `÷2` en az `1` odun).
- **Koddaki açık eksikler:**
  - `src/ui/Panels.tsx` (`Ayarlar → Kontroller`) metninde hâlâ eski "Koruda: fareyi basılı tutup hızla aşağı çek (balta) · Taşlıkta: tıkla, çatlağa tekrar tıkla (kazma)" açıklaması kalmış.
  - `src/three/gather.ts` noktaları 3B uzaklık denetimiyle üretiyor; 2B ekran projeksiyonu sonrası HUD alanlarıyla (üst çubuk, dokunmatik düğmeler, mini harita) çakışma koruması yok.
- **Nasıl denendi:** `ardai` kontrol çıktısında `npm run denge` ve `npm run server:test` geçti.
- **Denenemeyenler:** Bu oturumda yerel `server:test` ve `npm run toplama` **denenemedi**; tarayıcıda masaüstü ve telefon boyutlarında kadraj, noktaların birbirine/HUD'a binmemesi, parmakla dokunma boyutu ve çıkışta kameranın eski haline dönüşü **denenemedi**.

### G2. Göç ve pahalılanan seviyeler
- **Durum:** Kısmen yapıldı — bitti değil (`ardai` `npm run denge` geçti ancak hedef kapsamından sapmalar ve arayüz eksiği sürüyor).
- **Yapılanlar:**
  - `src/data/balance.ts`: `MASTERY_MAX = 100` ve 4 ustalık (`value`, `worker`, `gather`, `market` — `base: 3_000_000_000_000`, `growth: 1.055`), `MAX_LEVEL = 100`, `fisherMastery` ve `cleanerMastery` (`growth: 1.25`).
  - `src/game/state.ts`, `src/game/parse.ts`, `src/game/actions.ts`, `server/split.ts`, `server/commands.ts` (`buyMastery`), `tools/denge-katalog.ts`: `g.mastery` alanı `v: 2` kayıt sürümü korunarak eklendi, göçte `freshGame` ile sıfırlanır; göç kilidi veya "göçle açılır" yazısı eklenmedi.
  - `src/changelog.ts`: `1.19.0`, `1.20.1`, `1.20.2` sürüm notları eklendi.
- **Koddaki açık eksikler / hedefle farklar:**
  - Alet, makara, misina, kova, pazar, kuyruk ve köylü sınıf yükseltmelerinin mevcut tavanları artırılmadı (`COST.tool.max = 15`, `SUB_MAX = 20`, `COST.bucket.max = 30`, `COST.queue.max = 10`, `pazar.max = 12`, `COST.classUp.max = 30`, `COST.haggle.max = 15`, `lonca.max = 5`). Bu nedenle `tools/denge-kurallari.ts` içindeki `zorunlu().yeniSeviyeler` (`COST.tool.max > 15`) hâlâ `false`.
  - Hedefte "Olta ve bıçak 50'de kalır" denmesine karşın `MAX_LEVEL = 100` yapıldı (`1.19.0`); `Olta Atölyesi` ve `Bıçakçı` tavanı 4 olduğu için `rodCap` ve `knifeCap` fiilen 50'de duruyor (`10 + 4×10 = 50`).
  - **Önemli eksik:** 4 yeni ustalığı (`value`, `worker`, `gather`, `market`) oyuncunun satın alabileceği bir arayüz bölümü `src/ui/Panels.tsx` içinde hâlâ yok (`buyMastery` yalnız denge botu ve sunucu komut katmanından çağrılabiliyor).
- **Nasıl denendi:** `ardai` kontrol çıktısında `npm run denge` zorunlu kuralları geçti, `HEDEF` uyarısı çıkmadı, 40 saatte bir göç profilinde en uzun boşluk `40 dk`, en yüksek ilerleme `%93`, göç kazancı `3.21 kat` (hedef `1.3`) ölçüldü; `npm run server:test` geçti.
- **Denenemeyenler:** Yerel `server:test` ve `test:kayit` bu oturumda **denenemedi**; `npm run denge` çıktısının kesik üst satırlarındaki diğer profillerin boşluk/ilerleme sayıları doğrulanamadı; tarayıcıda ve telefonda büyük sayıların (`fmt`) okunurluğu ile yüksek seviye mini oyunlar **denenemedi**.

### G3. Ustabaşı: Her istasyonda
- **Durum:** Kodlandı — bitti değil (otomatik sunucu senaryosu ve canlı doğrulama eksik).
- **Yapılanlar:** `src/game/foreman.ts` (`FOREMAN_MULTIPLIER = 1.4`, `FOREMAN_WINDOW = 10`; `wood`, `stone`, `brick`, `cleaner`, `seller`, `porter`, `fisher-0..4`), `src/game/actions.ts` (`startForeman`), `src/game/tick.ts` (üst üste binmeme ve çevrimdışı/sessiz modda devre dışı), `src/game/parse.ts` (yüklemede sıfırlama), `src/App.tsx` (`"Ustabaşı: <istasyon> +%40"` HUD rozeti), `src/three/village.ts` (etkilenen köylülerin ve açık deniz balıkçı teknelerinin üstünde `👷` simgesi), `server/split.ts` ve `server/sim.ts` (çok oyunculuda oyuncu başına kişisel `workerAssist`, bağlantı kopunca sıfırlama) kodlandı (`1.12.0`).
- **Nasıl denendi:** `ardai` kontrolünde `npm run denge` ve `npm run server:test` geçti; ancak `server/test.ts` içinde Ustabaşı'na özel bir test senaryosu bulunmamaktadır.
- **Denenemeyenler:** Ustabaşı için `server:test` senaryosu **denenemedi**; tarayıcıda (masaüstü ve telefon) her istasyonun aktif işte `+%40` hızlandığı, iş bitince 10 sn sürdüğü, AFK'da çalışmadığı, köylü üstü `👷` simgesi ve iki canlı oturumda ayrı istasyon hızlandırma **denenemedi**.

### G4. İlk 10 dakika rehberi ve tanıtım pencereleri
- **Durum:** Kısmen yapıldı — bitti değil (`1.21.1` ile girdi/tetik eksikleri giderildi; 3B hedef işareti ve canlı test eksik).
- **Yapılanlar:** `src/game/guide.ts`, `src/game/parse.ts`, `server/split.ts`, `src/App.tsx`, `src/three/World.ts`, `src/ui/Panels.tsx` ve `src/changelog.ts` (`1.18.0`, `1.21.1`):
  - 9 sıralı adım (`GUIDE_STEPS`) ve tezgâh, binalar, 5 köylü türü, ustabaşı, yem, tekne, ray, makine, sipariş, kontrat, müze, göç, fırtına, altın ağaç/kaya tanıtım pencereleri.
  - `1.21.1` ile ilk yem seçiminde (`solucan` dahil) ve altın kayada tanıtım tetiklenmesi, ustabaşı tanıtımının yalnız ilgili köylü varken çıkması, pencere açıkken fare kilidi ve dokunmatik hareket dahil tüm girdinin durdurulması (`pauseOverlay` + `isPaused()`), başlangıç ekranında eski kayıtlar için tanıtım birikmemesi ve Ayarlar'dan "Rehberi yeniden göster" basıldığında açık panelin kapatılması eklendi.
- **Koddaki açık eksik:**
  - Hedefteki "Hedef yerde ok/işaret" 3B sahnede hedef konumda duran bir ok/işaret olarak hâlâ yok; yalnız HUD hedef çubuğunda `➡️` işareti gösteriliyor.
- **Nasıl denendi:** `ardai` kontrolünde `npm run server:test` ve `npm run denge` geçti (ancak rehber/tanıtım akışı için otomatik test yok).
- **Denenemeyenler:** Rehber/tanıtım için `server:test` veya tarayıcı testi **denenemedi**; masaüstü ve telefon ekranlarında yeni kayıtla 9 adımın akışı, eski kayıtla rehberin atlanıp yalnız yeni özellik pencerelerinin açılması, pencere açıkken girdinin ve fare kilidinin durması, "Rehberi yeniden göster" düğmesi **denenemedi**.

### G5. FPS optimizasyonu (T7)
- **Durum:** Kodlandı — tarayıcı ölçümü bekleniyor (grafik kalitesi: gölge, çözünürlük, model ayrıntısı ve görüş mesafesi düşürülmedi).
- **Ölçüm aracı (`src/three/perfMonitor.ts`, `src/three/World.ts`, `tools/test-perf.ts`):**
  - `PerfMonitor` (`?debug` URL parametresi) ve `window.balikhane.debug.metrics()` üzerinden aynı sahnede `fps`, `cpuUpdateMs`, `cpuRenderMs`, `cpuTotalMs`, `drawCalls` (`renderer.info.render.calls`), `triangles` (`renderer.info.render.triangles`), `geometries`, `textures`, `gfx`, `dpr` okunur.
  - `tools/test-perf.ts` içinde `getSnapshot()` ile draw call, üçgen ve CPU kare süresi ölçümü doğrulaması eklendi.
- **Uygulanan optimizasyonlar:**
  - `src/three/scenery.ts`: 16 bulut grubundaki alt küreler `mergeStatic(c)` ile tek mesh'e birleştirildi; göldeki nilüfer yaprakları/çiçekleri `world` grubuna alınıp `mergeStatic` ile birleştirildi; toplanabilir ağaç ve kayaların (`trees`, `stones`) kendi iç statik parçaları `mergeStatic` ile birleştirildi (`goldMarker` sprite korunarak).
  - `src/three/scenery.ts` & `src/three/World.ts`: Su altı balık gölgeleri (`shadowFish`) tek `THREE.InstancedMesh` (`shadowFishMesh`) ile tek draw call'a indirildi.
  - `src/three/World.ts`: Gece görünmeyen martıların (`!b.g.visible`) animasyonu atlandı; aktif parçacık yokken (`activeParts === 0`) parçacık havuzu döngüsü atlandı; `fadeLabels` sahne tarama aralığı 2.5 sn'ye çıkarıldı.
  - `src/three/village.ts`: Kameradan 42 m'den uzak balıkçı, soyucu ve satıcı NPC'lerin eklem animasyonları 3 karede bir güncellendi.
- **Ölçüm adımları (önce ve sonra):**
  1. **Önceki hâli ölçmek için:** Optimizasyon öncesi commit'e (`git checkout <onceki-commit>`) geçip `npm run dev` ile oyunu `?debug` parametresiyle açın (veya tarayıcı konsolunda `balikhane.debug.metrics()` çalıştırın).
  2. **Sonraki hâli ölçmek için:** Güncel commit üzerinde aynı `?debug` / `balikhane.debug.metrics()` adımını tekrarlayın.
  3. **Aynı sahnelerde karşılaştırın:** Köy (başlangıç meydanı), Açık deniz (`balikhane.debug.teleport(0, 120)`), Kalabalık köylü (köylüler tam doluyken), Gece (`balikhane.debug.time(0.8)`), Fırtına (`balikhane.debug.weather('storm')`).
- **Önce / Sonra tablosu:** (Bu oturumda tarayıcı ve komut çalıştırma yasağı nedeniyle hiçbir değer tarayıcıda ölçülmemiştir.)

| Sahne | Draw Call (Önce / Sonra) | Üçgen (Önce / Sonra) | CPU Güncelleme + Çizim ms (Önce / Sonra) | FPS (Önce / Sonra) |
|---|---|---|---|---|
| Köy | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |
| Açık deniz | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |
| Kalabalık köylü | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |
| Gece | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |
| Fırtına | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi | ölçülmedi / ölçülmedi |

- **Denenemeyenler:** Tarayıcıda önce/sonra ölçüm ve ekran görüntüsü karşılaştırması, `npx tsx tools/test-perf.ts`, `npm run build`, `npm run server:test` ve `npm run denge` bu oturumda komut çalıştırma yasağı nedeniyle **ölçülmedi / denenemedi**.

### G6. Ortak gemi (çok oyunculu)
- **Durum:** Kodlandı — bitti değil (sunucu kuralları `ardai` `server:test` ile geçti; iki canlı tarayıcı oturumuyla denenmedi).
- **Yapılanlar:** `server/boat.ts`, `server/sim.ts`, `src/three/sharedBoat.ts`, `src/three/World.ts`, `src/net/peers3d.ts` ve `src/changelog.ts` (`1.20.0`):
  - İskelede `[E] Gemiye bin`, ilk binenin kaptan olması ve sürmesi, gövdeye göre `2/3/4/6` yolcu kapasitesi.
  - Hareket ederken kaptan olmayan olta atamaz; atılmış oltası balık ve yem kaybettirmeden sunucuda toplanır (`refundHooks` + `hookRecovered`). Gemi durunca güverteden olta atılabilir.
  - Güvertede `passengerSeat` yerleşimi ve `SharedBoatMotion` yumuşatması; iniş yalnız iskelede; kaptan kopunca gemi iskeleye döner ve yolcu/balık korunur; `stormLoss` tüm yolculara uygulanır.
- **Koddaki dikkat notu:** `src/net/client.ts` (`msg.t === 'boat'`) `msg.event` (`hookRecovered`) bilgisini `onBoat` geri çağrısına iletmiyor; sunucu yemi iade edip yakalamayı reddediyor ancak hareket başladığında istemcideki açık olta fazının görsel kapanışı canlı oturumda doğrulanmadı.
- **Nasıl denendi:** `ardai` kontrolünde `npm run server:test` geçti (`server/test.ts` kapasite `2/3/4/6`, kaptanlık/sürüş yetkisi, iskele dışı ret, harekette olta/yem iadesi ve balık korunması, durunca yolcu atışı, kaptan kopunca dönüş ve fırtınanın herkese uygulanmasını doğruladı).
- **Denenemeyenler:** Bu oturumda yerel `server:test` **denenemedi**; iki gerçek tarayıcı oturumuyla canlı 3B test (güvertede yerleşim, titremesiz hareket, hareket başlayınca istemci olta fazı, kaptan kopması, masaüstü ve telefon arayüzü) **denenemedi**.

### G7. Gemi adı ekranı kapatıyor
- **Durum:** Kodlandı — bitti değil (görsel doğrulama eksik).
- **Yapılanlar:** `src/three/boatLabel.ts`, `src/three/World.ts` ve `src/changelog.ts` (`1.19.1`): gemideyken (1. ve 3. şahısta `active` iken) kendi teknenin ad etiketi gizlenir; dışarıdayken görünür kalır ve `Math.min(1, distance / 5)` ölçeğiyle yaklaşınca ekranı kapatacak kadar büyümez.
- **Nasıl denendi:** Görsel doğrulama yapılmadı (`ardai` `server:test` görsel kontrol sağlamaz).
- **Denenemeyenler:** Masaüstü ve telefon tarayıcıda 1. ve 3. şahıs kamerada tekne içinden gizlenme ve kıyıdan yaklaşınca etiketin ekranı kaplamadığı **denenemedi**.

### G8. Kişiselleştirme (Gardırop büyüsün)
- **Durum:** Kısmen yapıldı — bitti değil (3B modeller, panel ve `1.21.0` çok oyunculu görünüm + sunucu doğrulaması kodlandı; kilit açma yolları ve canlı doğrulama eksik).
- **Yapılanlar:**
  - `src/data/cosmetics.ts`: 8 üst, 5 alt, 4 ayakkabı, 8 aksesuar, 10 şapka, 10 olta görünümü (kendi şamandıra ve misina rengiyle), 5 balta/kazma görünümü, 4 yoldaş (`marti`, `kedi`, `yengec`, `papagan`) ve 3 gemi burun süsü (`boatFigure`); her kategoriden 2 parça `source: 'start'` ile başlangıçta bedava açık. Mevcut pasifli şapkalar (`HATS`), olta kaplamaları, gemi boyaları ve bayrakları korundu.
  - `src/three/wardrobeModels.ts`, `src/three/wardrobeCompanions.ts`, `src/three/World.ts`, `src/three/firstPersonView.ts`, `src/three/casting.ts`: tüm low-poly 3B modeller, belde/önizlemede aletler, peşinden gelen yoldaşlar, gemi burun süsü ve oyun içi şamandıra/misina renkleri kodlandı.
  - `src/ui/WardrobePanel.tsx` ve `src/ui/WardrobePreview3D.tsx`: kategorili arayüz, sürüklenip dönen 3B önizleme, kilitli parçada koyu silüet (`applySilhouette`) ve "Nasıl açılır" metni.
  - `1.21.0` (`server/sim.ts`, `server/commands.ts`, `src/net/client.ts`, `src/net/peers3d.ts`, `src/three/World.ts`, `server/test-client.ts`): çok oyunculuda diğer oyuncuların kıyafet, şapka, aksesuar, olta, alet, yoldaş ve kaptan gemi burun süsü/boya/bayrağının görünmesi, `posDirty` anında yayını, eski 3B modellerin temizlenmesi ve sahip olunmayan kozmetiklerin sunucuda reddedilmesi eklendi.
- **Koddaki açık eksikler:**
  - Yeni `WARDROBE` kataloğundaki kilitli parçaları başarımlar, patronlar, kasalar, gezgin tüccar, hazine, usta siparişleri ve koleksiyon dönüm noktalarından açan dağıtım fonksiyonu (`grantWardrobeItem` vb.) `src/game/actions.ts`, `src/data/crates.ts`, `src/data/bossRewards.ts` ve `src/game/events.ts` içinde hâlâ yok (yalnız başlangıçtaki her kategoriden 2 parça açık; mevcut `HATS` / `ROD_SKINS` / `BOAT_PAINTS` / `BOAT_FLAGS` kazanma yolları korunuyor).
  - Hedefte geçen "Gemi: yeni boya, bayrak ve burun süsü" maddesinde 3 burun süsü (`boatFigure`) eklendi, ancak `BOAT_PAINTS` ve `BOAT_FLAGS` listelerine yeni boya/bayrak eklenmedi.
- **Nasıl denendi:** `ardai` kontrolünde `npm run server:test` geçti (`server/test-client.ts` sahip olunmayan kozmetik reddini ve kozmetik değişikliklerinin diğer oyuncuya iletimini doğruladı).
- **Denenemeyenler:** Bu oturumda yerel `server:test` **denenemedi**; masaüstü ve telefon tarayıcıda Gardırop paneli, 3B dönen önizleme, kilitli silüetler, oyun içi şamandıra/misina renkleri, yoldaş takibi ve iki canlı tarayıcı oturumunda diğer oyuncuların tam görünümü ile kaptan gemi süsü **denenemedi**.

---

## Denenemeyenler Özeti

Komut ve tarayıcı çalıştırma yasağı nedeniyle aşağıdaki denemelerin **hiçbiri** bu oturumda yapılmamıştır (**denenemedi**):
- **`server:test` (yerel ve eksik kapsam):** Bu oturumda yerel `npm run server:test` çalıştırılamadı (**denenemedi**; yalnızca `ardai`'nin önceki çıktısında geçtiği bildirildi). Ayrıca G3 Ustabaşı ve G4 Rehber/Tanıtım için `server:test` içinde otomatik test senaryosu bulunmadığından bu alanlar `server:test` ile **denenemedi**.
- **Tarayıcı (masaüstü):** G1 toplama kamerası/noktaları/HUD yerleşimi, G2 büyük sayı okunurluğu ve yüksek seviye mini oyunlar, G3 Ustabaşı rozet ve `👷` simgeleri, G4 yeni/eski kayıt rehber/tanıtım ve girdi durdurma akışı, G5 sahne ölçümleri ve ekran görüntüsü karşılaştırması, G7 gemi adı etiketi (1. ve 3. şahıs), G8 Gardırop 3B önizleme/silüet/yoldaşlar/şamandıra-misina renkleri **denenemedi**.
- **Telefon (dar ekran / dokunmatik):** G1 nokta dokunma büyüklüğü ve HUD çakışması, G4 tanıtım pencereleri ve dokunmatik girdi durdurma, G6/G7 tekne görünümü, G8 Gardırop düzeni ve genel dar ekran yerleşimi **denenemedi**.
- **İki canlı tarayıcı oturumu:** G6 ortak gemiye binme/sürme/güvertede titremesiz hareket/olta toplama/kaptan kopması/fırtına görsel akışı, G3 oyuncu başına istasyon hızlandırma, G8 diğer oyuncuların tam görünümü, yoldaşları ve kaptan gemi süsü **denenemedi**.
- **FPS ve sahne performans ölçümü:** Köy, açık deniz, kalabalık köylü, gece ve fırtına sahnelerinde draw call, üçgen ve kare başı CPU süresi ölçümü, önce/sonra ekran görüntüleri ve `npx tsx tools/test-perf.ts` **denenemedi**.
- **Diğer araçlar:** `npm run build`, `npm run test:kayit` ve `npm run toplama` bu oturumda **denenemedi**.

---

## Verilen Kararlar

- **Dal ve yedek akışı:** Komut çalıştırma yasağı nedeniyle `gece-2026-12-19` dalı açılmadı, `yedek-gece-baslangic` veya görev başı yedek etiketleri oluşturulmadı, `sqlite3 .backup` alınmadı ve remote push yapılmadı; çalışma `otopilot` dalında kaldı.
- **G8 çok oyunculu güvenlik ve temizlik (`1.21.0`):** Sahip olunmayan kozmetikler sunucu komut katmanında (`server/commands.ts`) reddedildi; `setWardrobeItem` ve `setRodSkin` için `posDirty` anında yayını eklendi; diğer oyuncuların eski şapka/üniforma ve yoldaş 3B modelleri değişim sırasında `dispose` ile temizlendi. Kilitli yeni parçaların kazanma yolları henüz kodlanmadığından G8 "kısmen yapıldı" olarak bırakıldı.
- **G4 girdi durdurma ve tetik düzeltmeleri (`1.21.1`):** Rehber/tanıtım pencereleri açıkken fare kilidinin bırakılması, dokunmatik ve klavye girdisinin sıfırlanması, başlangıç ekranında eski kayıtlar için tanıtım birikmemesi ve Ayarlar'dan yeniden başlatmada açık panelin kapanması uygulandı. 3B dünyada hedef ok/işareti bulunmadığından G4 "kısmen yapıldı" olarak bırakıldı.
- **G2 seviye ve ustalık yaklaşımı:** `1.20.2` ustalık fiyat eğrisi (`base: 3_000_000_000_000`, `growth: 1.055`) korundu; eski tavanların artırılması ve 4 ustalığın arayüze (`Panels.tsx`) eklenmesi yapılmadığından G2 "kısmen yapıldı" olarak bırakıldı.
- **Dürüst raporlama ilkesi:** Yalnızca kaynak kodda doğrudan görülenler ve `ardai`'nin ilettiği son `npm run denge` + `npm run server:test` sonuçları yazıldı; eksik kalan hiçbir madde "bitti" gösterilmedi ve çalıştırılmayan tüm denemeler açıkça "denenemedi" diye belirtildi.

---

## Yedek Etiketleri ve Geri Dönüş Komutları

- **Oluşturulan / doğrulanan yedek etiketleri:** Bu oturumda komut çalıştırma yasağı nedeniyle yeni yedek etiketi oluşturulmadı ve depodaki mevcut `yedek-*` etiketleri ya da commit hash'leri sorgulanamadı (**denenemedi**).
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
