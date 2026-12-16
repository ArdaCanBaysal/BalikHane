# Balıkhane — Test Rehberi ve Bilinen Eksikler

> **Not:** Bu rehber kaynak kodun doğrudan incelenmesine (`src/**`, `tools/denge-botu.ts`, `package.json`, `dist/index.html`, `DECISIONS.md`, `BACKLOG.md`, `analiz/bitis.md`, `analiz/T20.md`) dayanır. T13 görevi sırasında komut çalıştırma kısıtı nedeniyle `npm run build` ve `npm run denge` çalıştırılmamıştır; **çalıştırılamayan hiçbir komut geçti sayılmamıştır**.

---

## 1. Çalıştırma Adımları

### Önkoşullar
- Node.js (LTS önerilir) ve npm
- WebGL ve WebAudio destekli güncel masaüstü tarayıcı (Chrome / Edge / Firefox)

### Komutlar
Proje kök klasöründe (`balik-oyunu/`) sırasıyla çalıştırın:

```bash
# 1. Bağımlılıkları kur
npm install

# 2. Geliştirme sunucusunu başlat (varsayılan: http://localhost:5173)
npm run dev

# 3. Tip denetimi (tsc --noEmit) + tek dosyalık üretim derlemesi (dist/index.html)
npm run build

# 4. (İsteğe bağlı) Üretim çıktısını yerel sunucuda önizle
npm run preview

# 5. Ekonomi ve ilerleme temposu simülasyonu
npm run denge
```

### Üretim Çıktısını Doğrudan Açma
- `npm run build` başarılı olduğunda `dist/index.html` (`vite-plugin-singlefile` ile tüm JS, CSS ve gömülü dokular tek dosyada) üretilir.
- Bu dosya doğrudan tarayıcıda açılarak veya `npm run preview` ile test edilebilir.

### Hızlı Elle Test İçin Tarayıcı Konsolu Yardımcıları
Oyun açıkken geliştirici konsolunda `window.balikhane.debug` kullanılabilir (`src/three/World.ts:1358-1373`):
- `balikhane.debug.time(0.8)` — Günün saatini değiştirir (`0.0–1.0`; örn. `0.8` gece, `0.65` günbatımı).
- `balikhane.debug.weather('rain' | 'fog' | 'storm' | 'clear')` — Hava durumunu zorlar.
- `balikhane.debug.storm(true | false)` — Açık deniz fırtınasını açar/kapatır.
- `balikhane.debug.speed(5)` — Oyun zamanını hızlandırır.
- `balikhane.debug.win()` / `balikhane.debug.skip()` — Aktif mini oyunu kazanır / bekleme süresini atlar.
- `balikhane.debug.perf()` — Son kare `[güncelleme ms, çizim ms]` süresini döndürür.

---

## 2. 15 Maddelik Elle Test Listesi

> **Doğrulama Ayrımı:** Aşağıdaki 15 maddenin tamamı **elle test gerektirir** (WebGL sahne, WebAudio ses, canlı girdi, tarayıcı çözünürlüğü ve gerçek `localStorage` davranışı kod incelemesiyle tek başına doğrulanamaz). Parantez içinde koddan doğrulanmış ön koşullar belirtilmiştir.

1. **İlk açılış, karşılama ekranı ve adım adım rehber** *(Elle test gerekir · akış koddan doğrulandı: `App.tsx:48-72, 185-213`)*
   - Tarayıcı `localStorage` temizken oyunu açın (`balikhane-kayit-v2` ve `balikhane-kayit-v1` yok).
   - **Beklenen:** Karşılama ekranında **Başla**'ya tıklayınca 4 adımlı *İlk oyun rehberi* açılır; **Sonraki / Geri / Rehberi atla** çalışır; üstte **🎯 Sıradaki hedef** çubuğu görünür; sayfa yenilenince rehber tekrar kendiliğinden açılmaz.
2. **Hareket, 1./3. şahıs kamera ve kırpılma kontrolü** *(Elle test gerekir · kamera ışın kırpması koddan doğrulandı: `World.ts:970-1061`)*
   - `WASD` + `Shift` ile ada ve iskelelerde yürüyün; fare ile bakın (tıkla kilitle, `Esc` bırak), tekerlekle yakınlaşın, `V` ile 1. ve 3. şahıs arasında geçiş yapın.
   - **Beklenen:** Yumuşak geçiş olur; binalara, kayalara ve suya yaklaşınca kamera duvar/zemin içine kırpılmaz; 1. şahısta karakter gövdesi görüşü kapatmaz.
3. **İskeleden avlanma ve 4 çekme mini oyunu** *(Elle test gerekir · Y-1 düzeltmesi ve geri bildirimler koddan doğrulandı: `World.ts:518-635`, `minigames.ts:83-366`)*
   - Güney iskelesinin ucunda `E` ile olta atın; güç barını yeşil bölgede yakalayıp ısırmada çekin. **Takip**, **Gerilim**, **Ritim** ve **Hamle** (`A`/`D` veya `←`/`→`) mini oyunlarını oynayın; her birinde kazanma, kaybetme ve `Esc` ile iptal durumlarını deneyin.
   - **Beklenen:** Ritim oyununda ilk karede haksız ıska olmaz; gerilim çubuğu, görsel/sesli geri bildirimler çalışır; kazanma, kaybetme ve `Esc` iptali sonunda normal yürüme kontrolüne dönülür. (Bölge patronu avında 3 aşamalı `BossGame` bitirilebilmelidir.)
4. **Olta sekmesi, yem tüketimi ve çift para birimi** *(Elle test gerekir · koddan doğrulandı: `Panels.tsx:76-123, 340-344`, `actions.ts:276-327`)*
   - `Tab` → **Olta** sekmesinden olta seviyesi/modeli ve `Solucan` / `Karides` / `Parlak Yem` alıp seçin. Birkaç atış yapıp yemi sıfırlayın.
   - **Beklenen:** Üst HUD'da hem **🪙 Sikke** hem **🦪 Deniz İncisi** görünür (Pano/Göç sekmelerinde kazanım ve harcama açıklamaları vardır); seçili yem her atışta 1 azalır ve 0 olunca oyun kilitlenmeden **Yemsiz**'e geçer.
5. **İsteğe bağlı balık soyma ve Pazar satışı** *(Elle test gerekir · Y-2 düzeltmesi koddan doğrulandı: `World.ts:387, 659-783`, `Panels.tsx:487-519`)*
   - Önce soyma yapmadan Pazar'da çiğ balık satın (`×1`). Ardından ilk tezgâhı alıp `E` ile soyma moduna girin; normal balıkta tıklayın, yassı/uzun/yılan türde kesik çizgiyi sürükleyin; soyma sırasında `Space` tuşuna basın; sonra soyulmuş balığı satın.
   - **Beklenen:** `Space` tuşu ilerlemeyi veya seçimi sıfırlamaz; soyulmuş balık `×2,5` (temiz soyma `×3`) değerle satılır; Pazar doygunluk çubuğu ve malzeme `+1`/`+10` alımı çalışır.
6. **Kontratlar ve kayıt/yükleme bütünlüğü (K-1, K-2)** *(Elle test gerekir · düzeltmeler koddan doğrulandı: `store.ts:20, 29, 109-120, 217-228`, `actions.ts:243-273`)*
   - **Pano** sekmesinden bir kontrat kabul edin ve kısmen ilerletin; ayrıca `Karides` ve `Parlak Yem` satın alın. Sayfayı yenileyin (`F5`). Sonra kontratı tamamlayıp **Teslim et** deyin ve tekrar yenileyin.
   - **Beklenen:** Yenileme sonrası aktif kontrat ilerlemesi ile `Karides`/`Parlak Yem` stokları kaybolmaz; teslim edilen kontrat ödülü (sikke + inci + itibar) yalnızca bir kez verilir ve yenilemeyle tekrar alınamaz.
7. **Köy binaları, eksik kaynak uyarısı ve Gemini dokuları** *(Elle test gerekir · kod ve `dist/index.html` gömme doğrulandı: `Panels.tsx:21-28, 160-176`, `textures.ts`, `models.ts:518-718`)*
   - Koru/Taşlık'ta odun ve taş toplayın; **Köy** sekmesinde kaynağı yetmeyen bir binaya bakın, ardından `Kulübe`, `Balıkhane`, `Pazar` ve `Olta Atölyesi` kurup yükseltin.
   - **Beklenen:** Yetersiz kaynakta tam eksik miktar (`Eksik kaynak: ...`) gösterilir; kurulan binalar 3D sahnede görünür ve seviye arttıkça görsel olarak gelişir; arazi (çim), iskele/tezgâh (ahşap), taş ve çatılarda Gemini dokuları low-poly stili bozmadan görünür.
8. **NPC sınıfları, sınıf yükseltmeleri ve ray hattı** *(Elle test gerekir · koddan doğrulandı: `Panels.tsx:178-311`, `village.ts:44-53, 160-308`)*
   - 5 NPC sınıfından (Balıkçı, Soyucu, Hamal, Satıcı, İşçi) alım yapın, sınıf hızlarını yükseltin ve `Ray Atölyesi` kurup ray hattı, vagon, ayıklayıcı ve soyma makinesi ekleyin.
   - **Beklenen:** 5 NPC sınıfı uzaktan şapka/sırt ekipmanı/aletlerle ayırt edilir; hız yükseltmeleri hem akış çubuğunu (`Tutulan/Taşınan/Soyulan/Satılan`) hem 3D animasyon temposunu artırır; raylar, hareketli vagonlar, ayıklayıcı ve makineler 3D sahnede görünür.
9. **Tekne, Açık Deniz/Derin Çukur, yakıt ve fırtına** *(Elle test gerekir · Y-4 düzeltmesi koddan doğrulandı: `World.ts:801-872`)*
   - `Tersane` kurup Sandal alın; ana iskele ucundan `F` ile binin, `WASD` ile 95 m+ (Açık Deniz) ve 3. kademe gövdeyle 190 m+ (Derin Çukur) gidin. Yakıtı bitirin, fırtınada olta atın, sonra iskeleye dönüp `F` ile yanaşın.
   - **Beklenen:** Yakıt 0 olunca *"Yakıt bitti..."* bildirimi yalnızca bir kez çıkar (sonsuz tekrar etmez); yanaşma sonrası ambar doluysa **Aktarım** paneli açılır.
10. **Göç akışı, yeni tur itibarı ve softlock kontrolü (K-3, T16)** *(Elle test gerekir · koddan doğrulandı: `World.ts:286-301, 1334`, `actions.ts:494-507`)*
    - Tekne modundayken veya soyma tezgâhındayken `Tab` → **Göç** (köy sv 8) veya **Ayarlar → Kaydı sıfırla** işlemini yapın. Yeni turda kontrat/bina/sipariş ile itibar kazanın.
    - **Beklenen:** Oyuncu `'boat'` veya `'cleaning'` modunda kilitlenmeden yürüyüş modunda başlangıç noktasına döner; göç sonrası yeni tur Köy sv 2 (`20 itibar`) ile başlar ve kontrat/bina/patron/sipariş yoluyla itibar kazanılır.
11. **Gün-gece döngüsü, gece okunabilirliği ve hava sesleri** *(Elle test gerekir · koddan doğrulandı: `World.ts:1078-1207`, `audio.ts:126-149`)*
    - `balikhane.debug.time(0.25)` (gündüz), `0.65` (günbatımı), `0.82` (gece) ve `balikhane.debug.weather('rain' | 'fog' | 'storm' | 'clear')` değerlerini deneyin; gece fenersiz tekneyle Derin Çukur'da avlanmayı deneyin.
    - **Beklenen:** Gökyüzü, sis, su ve gölge renkleri yumuşak geçer; yağmurda çizgi parçacıkları ve yağmur sesi başlar, açık havaya dönünce durur; gece yol fenerleri ve bina pencereleri parlayarak sahneyi okunabilir kılar; gece fenersiz Derin Çukur avı uyarıyla engellenir.
12. **Çevrimdışı kazanç (%10 sınırı) ve dönüş özeti** *(Elle test gerekir · koddan doğrulandı: `balance.ts:176`, `logic.ts:132`, `store.ts:383-396`, `App.tsx:174-183`)*
    - En az 1 NPC balıkçı/hamal/satıcı varken sekmeyi 2+ dakika gizleyip geri dönün (veya `localStorage` kaydındaki `seen` değerini 1 saat geri alıp sayfayı yenileyin). `Gece Vardiyası` yeteneği 4/4 iken Ayarlar metnini kontrol edin.
    - **Beklenen:** *"Sen yokken · X saat"* özet penceresi açılır; çevrimdışı verim her koşulda en fazla **%10** olarak uygulanır ve raporlanır.
13. **Kayıt dışa/içe aktarma, bozuk kayıt ve v1 göçü** *(Elle test gerekir · koddan doğrulandı: `store.ts:314-361, 416-427`, `Panels.tsx:459-468`)*
    - **Ayarlar**'da **Kayıt kodunu göster** ile yedek alın; geçersiz bir metinle **Koddan yükle** deneyin; `localStorage.setItem('balikhane-kayit-v2', '{bozuk')` yazıp sayfayı yenileyin; ardından geçerli yedeği geri yükleyin.
    - **Beklenen:** Geçersiz kodda `"Kod geçersiz."` mesajı çıkar; bozuk `localStorage` kaydında beyaz ekran olmaz, oyun temiz durumla açılır; geçerli kod sorunsuz yüklenir.
14. **Arayüz düzeni (1280×720 ve 1920×1080), Kontroller ve Ses kapatma** *(Elle test gerekir · CSS/HUD koddan incelendi: `App.tsx:96-134, 215-227`, `styles.css`)*
    - Pencereyi hem **1280×720** hem **1920×1080** boyutuna ayarlayın; tüm yönetim sekmelerini, Pazar/Aktarım panellerini, **⌨ Kontroller** penceresini açın; sağ üstten **🔊 Sesi kapat / 🔇 Sesi aç** düğmesini test edin.
    - **Beklenen:** Paneller ekran dışına taşmaz, kaydırma çubuğuyla erişilebilir kalır; ses tek tıkla kapanıp eski düzeyine geri açılır. *(Özellikle 1280×720'de üst HUD + Sıradaki hedef + Tekne HUD çakışması kontrol edilmelidir.)*
15. **Grafik kalitesi geçişi, performans ve `dist/index.html` paket testi** *(Elle test gerekir · koddan doğrulandı: `App.tsx:83-89, 116`, `World.ts:272-284`, `dist/index.html`)*
    - Sağ üstteki **🎨 Grafik: Düşük / Yüksek** düğmesini ve **Ayarlar → Grafik** seçeneklerini test edin; 3–5 dakika köyde dolaşıp `balikhane.debug.perf()` ile kare sürelerini izleyin; `npm run build` sonrası `dist/index.html`'i doğrudan tarayıcıda açın.
    - **Beklenen:** Sağ üst düğme sayfa yenilemeden gölge/bloom/DPR ayarını değiştirir; takılma veya bellek şişmesi oluşmaz; tek dosyalık `dist/index.html` dokularla birlikte dış ağ isteği olmadan açılır.

---

## 3. Bilinen Eksikler ve Doğrulama Durumu

### A. Çalıştırılamayan Komutlar (Geçti Sayılmadı)
- **`npm run build`:** T13 sırasında komut çalıştırma kısıtı nedeniyle çalıştırılmadı; `analiz/T20.md` kaydında da güncel kaynak için doğrulanmış bir build çıktısı yoktur. Mevcut `dist/index.html` dosyası T9–T12 kodunu ve 4 JPEG dokuyu içerse de güncel kaynakta derlemenin hatasız olduğu **tekrar çalıştırılmadan geçti sayılamaz**.
- **`npm run denge`:** T13 sırasında çalıştırılmadı. Son kayıtlı gerçek çıktı `analiz/T20.md` (2026-12-16) içindedir: `80.2 sa · olta 40 · bıçak 30 · köy 7`, `İlk satış: 0.0 sa`, `İlk işçi: 5.1 sa`, `Olta Atölyesi 1/2/3: 1.1/6.9/16.0 sa`, `Bıçakçı 1/2: 4.3/14.3 sa`, `Ray Atölyesi 1: 68.1 sa` — **`İlk ray` ve `İlk tekne` 80.2 saatte hâlâ açılamamıştır**.

### B. Koddan Doğrulanan Açık Hatalar ve Eksikler

#### Yüksek (1)
- **Y-3 (`World.ts:718`, `actions.ts:181`):** Soyma kombosu `Math.min(20, this.combo + 1)` ile 20'de kesildiği için `kombo50` (*Ritim Ustası*, 50 kombo) başarımı kod gereği imkânsızdır.

#### Orta (9 açık + 1 kısmen açık)
- **O-1 (`World.ts:458-463`):** `canFishHere()` yalnız `ui.mode === 'boat'` kontrol ediyor (`this.boatMode` yok); teknede av sonunda `[E] Tekrar at` çalışmayıp avı kapatır.
- **O-2 (`World.ts:315-359, 886, 1336`, `App.tsx:174-227`):** Karşılama (`!ui.started`), çevrimdışı özet (`offlineReport`), ilk oyun rehberi (`guideOpen`) ve kontroller (`controlsOpen`) modalları açıkken arkada klavye hareketi/etkileşim ve simülasyon durmuyor.
- **O-3 (`World.ts:1343`):** Av sırasında `Tab` ile panel açılınca `updateFishing(dt)` akmaya devam eder; balık kaçabilir ve yem boşa gidebilir.
- **O-4 (`World.ts:707, 768`):** Kesim (`SLICE_SHAPES`) balıklarında `sliceMove()` 2.0 sn kombo penceresi verirken `updateCleaning()` sabit `0.95 sn`'de komboyu ve temiz soyma bonusunu bozar.
- **O-5 (`tick.ts:136`):** Soyma makinesi `p.level < g.rail.machineLvl` sıkı eşitsizliği nedeniyle sv 1'de hiçbir balığı, sv 50'de sv 50 balığı soyamaz.
- **O-6 (`Panels.tsx:329, 524`):** `shore4` (Derin Çukur liman kasası) `Aktarım` panelinde seçilemiyor; `Tekne` sekmesindeki ambar listesinde boşaltma/aktarım düğmesi yok.
- **O-7 (`actions.ts:409-419`, `tick.ts:86-91`):** `assignFisher()` `npcBoats` sınırını kontrol etmiyor; yetersiz teknede `tick()` tekneleri `r = 3`'e verip daha değerli `r = 4`'ü boş bırakıyor.
- **O-8 (`logic.ts:47`):** `g.mUsed` üst sınırı olmadığından tek büyük satış pazarı uzun süre %50 indirimde bırakabiliyor.
- **O-9 (`store.ts:135-161, 262-268`):** `sanitizeGame()` yetenek anahtar/tavanlarını (`TALENTS.max`), NPC atama toplamlarını (`fisher.assign`, `worker`) ve `benches <= benchSlots(g)` sınırını kırpmıyor.
- **O-10 (kısmen açık — `models.ts:265, 440, 456, 547, 647`, `World.ts:826`):** `disposeTree()` ve paylaşılan geometri/materyal/Sprite temizliği eklendi; ancak 5 yerde satır içi `glow()` çağrısı her bina/makine/NPC yenilemesinde `glowMats[]` dizisini büyütmeye devam ediyor ve `World.ts:826` eski tekneyi `dispose` etmiyor.

#### Kısmen Giderilen İlerleme/Denge Maddeleri (2)
- **Y-5 (`actions.ts:122-124, 374, 502`):** Göç sonrası `ng.rep = VILLAGE_REP[1]` + kontrat/sipariş/bina/patron ile itibar kazanılabiliyor (T16 sağlanıyor); ancak `meta.log` ve `meta.museum` tur bazlı olmadığından keşif/müze itibarları 2. turdan itibaren tekrar gelmiyor.
- **Y-6 (`balance.ts:62-123`):** `oltaAtolyesi` ve `bicakci` 30× büyüme ile hafifletildi; ancak `tasOcagi`, `muze`, `denizFeneri`, `COST.rod/knife (1.5)` ve `VILLAGE_REP` yüksek kaldığından `analiz/T20.md` 80.2 sa çıktısında `ilk ray` ve `ilk tekne` hâlâ açılmadı.

#### Düşük Öncelikli ve Arayüz/Görsel Notları
- **D-1..D-11 (`analiz/bitis.md`):** `ruzgarli` pazar yenileme eksikliği (`tick.ts:154`), `rawBelow = 51` kırpılması (`store.ts:168`), `+10` malzeme `surge` kontrolü (`Panels.tsx:513`), `donate()` rastgele değerli balık bağışı (`actions.ts:375`), kontrat tekliflerinin seviye atlayınca tazelenmemesi, pointer lock'ta `Hamle` tıklama ipucu (`World.ts:340`), gelecek tarihli `seen` kilidi (`store.ts:375`), `cleanOut` doluyken yan liste ve `auto` döngüsü (`App.tsx:45`, `World.ts:771`), teknede harita sınırı/mesafe göstergesi eksikliği (`World.ts:838`, `App.tsx:128`), `Deniz Feneri` tabelasının kule içinde kalması (`village.ts:111`), hamal `r = 0..4` sırası (`tick.ts:110`).
- **Ayarlar vs HUD grafik düğmesi (`Panels.tsx:454` vs `App.tsx:83-89, 116`):** Sağ üst HUD düğmesi sayfa yenilemeden `Düşük`/`Yüksek` geçer (çimen yoğunluğu ve MSAA render target değişmez; `Orta` seçiliyse `Yüksek` yazar); `Ayarlar` sekmesindeki 3 kademeli düğme hâlâ `window.location.reload()` yapar.
- **Metin/UI küçük eksikler:** `Panels.tsx:319` Tersane şartını *"köy seviyesi 6"* yazıyor (gerçek değer `balance.ts:93`: `vlvl: 5`); `Tekne` sekmesinde gövde/NPC tekne satırlarında `reason` (eksik kaynak detayı) verilmemiş (`Panels.tsx:320-328`); 1280×720'de `.hud.objective` (`top: 88px`) ile `.hud.boathud` (`top: 96px`) çakışma riski taşır.
- **Eksik doku ve eski dosya:** `src/assets/scene/` altında `terrain`, `pier`, `stone`, `roof` için 4 Gemini JPEG dokusu var, ancak `wall` dokusu olmadığından duvarlar 1×1 düz beyaz yedek dokuya düşer; arayüzde Gemini ikon seti yerine emoji kullanılıyor; eski `GEMINI-PROMPTLARI.md` dosyası hâlâ repoda duruyor.

---

## 4. Doğrulama Yöntemi Özeti

| Doğrulama Yöntemi | Kapsam |
|---|---|
| **Yalnızca koddan doğrulandı** | K-1/K-2/K-3, Y-1/Y-2/Y-4, T2–T6/T9–T12/T15–T19 kod yapıları, çevrimdışı `%10` tavan formülü, kontrat/sipariş çift ödül engeli (`claimed` + `persist`), `textures.ts` yedek düz renk dönüşü, `dist/index.html` içinde 4 JPEG doku gömülmesi, açık kalan Y-3 / O-1..O-10 / D-1..D-11 bulguları. |
| **Elle test gerekir** | Yukarıdaki 15 maddenin tamamı: 3D/WebGL görünüm, kamera kırpılması, gece okunabilirliği, Gemini dokularının görsel kalitesi, 4 mini oyun + patron oynanış hissi, WebAudio hava/efekt sesleri, 1280×720 ve 1920×1080 panel/HUD düzeni, gerçek `localStorage` yenileme ve FPS/bellek kararlılığı. |
| **Komut çalıştırılamadı (geçti sayılmadı)** | Son değişikliklerden sonra `npm run build` (TypeScript + Vite tek dosya derlemesi) ve `npm run denge` (ekonomi/dönüm noktaları botu). |
