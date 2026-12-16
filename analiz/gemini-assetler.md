# Gemini Asset Envanteri: Arayüz İkonları ve Duvar Dokusu (T2)

> **Kapsam ve Yöntem:** Bu belge salt kod ve dosya analizidir; kaynak koda veya [DECISIONS.md](file:///home/arda/ardai-projects/balik-oyunu/DECISIONS.md) dosyasına dokunulmamış, yeni paket eklenmemiş ve hiçbir shell komutu çalıştırılmamıştır. Bulgular [src/App.tsx](file:///home/arda/ardai-projects/balik-oyunu/src/App.tsx), [src/ui/Panels.tsx](file:///home/arda/ardai-projects/balik-oyunu/src/ui/Panels.tsx), [src/ui/FishIcon.tsx](file:///home/arda/ardai-projects/balik-oyunu/src/ui/FishIcon.tsx), [src/data/balance.ts](file:///home/arda/ardai-projects/balik-oyunu/src/data/balance.ts), [src/game/actions.ts](file:///home/arda/ardai-projects/balik-oyunu/src/game/actions.ts), [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts), [src/three/minigames.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/minigames.ts), [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts), [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts), [src/three/textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts), [src/assets/scene/README.md](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/README.md) ve [vite.config.ts](file:///home/arda/ardai-projects/balik-oyunu/vite.config.ts) dosyalarının doğrudan incelenmesine dayanır.

---

## 1. Yönetici Özeti

- **Depoda hazır Gemini sahne dokuları:** **4 adet** JPEG doku `src/assets/scene/` altında mevcut (`terrain_grass.jpg`, `wood_planks.jpg`, `stone_cobble_texture.jpg`, `roof_tiles.jpg`).
- **Eksik Gemini sahne dokusu:** **1 adet** — bina sıva/badana duvar dokusu (`src/assets/scene/wall_plaster.jpg`). [src/three/textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts#L5) ve [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L469) `wall` anahtarını zaten çağırıyor; dosya olmadığı için 7 binadaki 12 duvar yüzeyi `1×1` beyaz yedek dokuya düşüyor.
- **Depoda hazır Gemini arayüz ikonu:** **0 adet** (`src/assets/icons/` klasörü ve ikon yükleyici bileşen henüz yok).
- **Eksik Gemini arayüz ikonları:** React arayüzünde (`App.tsx`, `Panels.tsx`, `balance.ts`) kullanılan **65 benzersiz ikon** (`src/assets/icons/<id>.png`) + yalnızca toast/2D canvas metninde geçen **2 opsiyonel ikon** (`bottle.png`, `whale.png`).
- **Balık küçük resimleri:** [FishIcon.tsx](file:///home/arda/ardai-projects/balik-oyunu/src/ui/FishIcon.tsx#L4-L6) ve [fishMesh.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/fishMesh.ts#L160-L185) 50 türün küçük resimlerini 3D modelden üretir; Gemini dosyası gerekmez.
- **T4/T5 için kritik teknik uyarı:** [textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts#L7-L16) şu an `../assets/**/*.{png,jpg,jpeg,webp}` glob'u ile tüm `src/assets/` ağacını taramaktadır. `src/assets/icons/` eklendiğinde `wood.png` veya `stone.png` gibi ikonların sahne dokusu taramasına karışmaması için `textures.ts` glob'u `../assets/scene/**/*.{png,jpg,jpeg,webp}` ile sınırlandırılmalıdır.

---

## 2. Arayüzdeki Mevcut İkon ve Emoji Kullanımları (Dosya ve Konum)

### 2.1 [src/App.tsx](file:///home/arda/ardai-projects/balik-oyunu/src/App.tsx)

| Konum (Satır) | Bileşen / Bölge | Mevcut Emoji / Sembol | Anlam / Bağlam | Beklenen İkon Anahtarı |
|---|---|---|---|---|
| `L18` | `hooks.sell` (FX patlaması) | `👑`, `✨` | Patron / nadir balık satış öneki | `crown.png`, `sparkle.png` |
| `L19` | `hooks.sell` (FX patlaması) | `🪙` | Kazanılan sikke | `coin.png` |
| `L42` | `clock` → `L111` HUD çipi | `☀️`, `🌇`, `🌙`, `🌅` | Gündüz, günbatımı, gece, şafak | `weather_sun.png`, `time_sunset.png`, `time_night.png`, `time_dawn.png` |
| `L43` | `weatherIcon` → `L111` HUD çipi | `⛈️`, `🌧️`, `🌫️`, `☀️` | Fırtına, yağmur, sis, açık hava | `weather_storm.png`, `weather_rain.png`, `weather_fog.png`, `weather_sun.png` |
| `L97` | `.hud.top` (`.chip.coin`) | `🪙` | Sikke bakiyesi | `coin.png` |
| `L98` | `.hud.top` (`.chip.pearl`) | `🦪` | Deniz İncisi bakiyesi | `pearl.png` |
| `L101` | `.hud.top` (aktif kontrat) | `📋` | Aktif kontrat ilerlemesi | `contract.png` |
| `L104` | `.hud.top` (kova) | `🪣` | Kova doluluk (`count/cap`) | `bucket.png` |
| `L105` | `.hud.top` (tekne ambarı) | `⛵` | Ambar doluluk (`holdUsed/holdCap`) | `boat.png` |
| `L106` | `.hud.top` (olta) | `🎣` | Olta seviyesi | `rod.png` |
| `L107` | `.hud.top` (aktif yem) | `{bait.icon}` (`🪝`, `🪱`, `🦐`, `✨`) | Seçili yem ve kalan adet (`balance.ts:55-58`) | `bait_none.png`, `bait_worm.png`, `bait_shrimp.png`, `sparkle.png` |
| `L108` | `.hud.top` (bıçak) | `🔪` | Bıçak seviyesi | `knife.png` |
| `L109` | `.hud.top` (malzemeler) | `🪵`, `🪨`, `⛓️` | Odun, taş, demir stoğu | `wood.png`, `stone.png`, `iron.png` |
| `L110` | `.hud.top` (köy) | `🏘️` | Köy seviyesi | `village.png` |
| `L111` | `.hud.top` (gün/hava/FOTD) | `{clock}`, `{weatherIcon}` | Saat + hava + günün balığı | bkz. `L42–43` |
| `L114` | `.hud.right` (`Yönetim`) | `📋` | Yönetim paneli düğmesi | `contract.png` |
| `L115` | `.hud.right` (kamera) | `🎥` | 1./3. şahıs geçiş düğmesi | `camera.png` |
| `L116` | `.hud.right` (grafik) | `🎨` | Grafik kalitesi düğmesi | `graphics.png` |
| `L117` | `.hud.right` (kontroller) | `⌨` | Kontroller modalı düğmesi | `controls.png` |
| `L118` | `.hud.right` (ses) | `🔊`, `🔇` | Sesi kapat / Sesi aç düğmesi | `sound_on.png`, `sound_off.png` |
| `L121` | `.hud.objective` | `🎯` | Sıradaki hedef ve rehber çubuğu | `objective.png` |
| `L126` | `.hud.boathud` | `⛈️` | Tekne HUD fırtına uyarısı | `weather_storm.png` |
| `L127` | `.hud.boathud` | `⛽` | Tekne yakıt çubuğu | `fuel.png` |
| `L166, L199, L218` | `.close` modal kapatma | `✕` | Kapatma düğmesi *(tipografik glif)* | *(ikon dosyası gerekmez)* |
| `L179` | Çevrimdışı dönüş özeti | `🪙` | Çevrimdışı kazanılan sikke | `coin.png` |

### 2.2 [src/ui/Panels.tsx](file:///home/arda/ardai-projects/balik-oyunu/src/ui/Panels.tsx)

| Konum (Satır) | Bileşen / Sekme | Mevcut Emoji / Sembol | Anlam / Bağlam | Beklenen İkon Anahtarı |
|---|---|---|---|---|
| `L20, L23–26` | `costText`, `missingText` | `🪙`, `🪵`, `🪨`, `⛓️` | Maliyet ve eksik kaynak biçimleyici | `coin.png`, `wood.png`, `stone.png`, `iron.png` |
| `L35` | `Row` (`.big` slotu) | `{p.icon}` | Tüm yükseltme/bina/NPC/ray/tekne/pano satırlarının ana ikon noktası | *(satır bazında atanır)* |
| `L49–50` | `Up` | `🪙` | Seviyeli yükseltme maliyet ve eksik sikke metni | `coin.png` |
| `L64–65` | `Stacks` | `★`, `🪙` | Temiz av yıldızı *(glif)* ve birim balık fiyatı | *(glif)*, `coin.png` |
| `L82–83` | `Olta` | `🎣`, `🪙` | Olta seviyesi ve sıradaki balık fiyatı | `rod.png`, `coin.png` |
| `L84` | `Olta` | `🌀` | Makara yükseltmesi | `reel.png` |
| `L86` | `Olta` | `🧵` | Misina yükseltmesi | `line.png` |
| `L88` | `Olta` | `🍀` | Şans yükseltmesi | `luck.png` |
| `L90` | `Olta` | `🪣` | Kova yükseltmesi | `bucket.png` |
| `L97, L99` | `Olta` (Olta seçimi) | `{r.icon}` (`🎣`, `⚡`, `🍀`, `👑`), `🪙` | 4 olta modeli (`balance.ts:43-46`) ve fiyat | `rod.png`, `rod_fast.png`, `luck.png`, `crown.png`, `coin.png` |
| `L111, L119` | `Olta` (Yem listesi) | `{b.icon}` (`🪝`, `🪱`, `🦐`, `✨`), `🪙` | 4 yem türü (`balance.ts:55-58`) ve paket fiyatı | `bait_none.png`, `bait_worm.png`, `bait_shrimp.png`, `sparkle.png`, `coin.png` |
| `L128–129` | `Olta` (Bölgeler) | `✅`, `🔒`, `👑` | Açık/kilitli bölge ve yakalanmış patron rozeti | `unlocked.png`, `locked.png`, `crown.png` |
| `L143` | `Bicak` | `🔪` | Bıçak seviyesi | `knife.png` |
| `L145` | `Bicak` | `💥` | Kritik tık | `crit.png` |
| `L147` | `Bicak` | `✋` | Basılı tutarak soyma | `auto_clean.png` |
| `L149` | `Bicak` | `🪓` | Alet (balta ve kazma) | `axe.png` |
| `L152–153` | `Bicak` | `🧰`, `🪙` | Soyma tezgâhı ve fiyatı | `bench.png`, `coin.png` |
| `L154` | `Bicak` | `📥` | Kuyruk kapasitesi | `queue.png` |
| `L165` | `Koy` | `🪵`, `🪨`, `⛓️` | Malzeme özet satırı | `wood.png`, `stone.png`, `iron.png` |
| `L168` | `Koy` (`BUILDINGS`) | `{b.icon}` (12 bina) | `balance.ts:84-95` bina satırları | bkz. Bölüm 2.3 |
| `L183–184` | `Koyluler` (`hire`) | `🪙` | NPC alım fiyatı / eksik sikke | `coin.png` |
| `L189` | `Koyluler` (`up`) | `⬆️` | Tüm NPC sınıf yükseltmeleri | `upgrade.png` |
| `L196, L198` | `Koyluler` (Balıkçı) | `🎣`, `⭐` | Balıkçı alımı ve ustalığı | `rod.png`, `mastery.png` |
| `L212, L214` | `Koyluler` (Soyucu) | `🔪`, `⭐` | Soyucu alımı ve ustalığı | `knife.png`, `mastery.png` |
| `L217, L221` | `Koyluler` (Hamal) | `🧺`, `🛒` | Hamal alımı ve el arabası | `porter.png`, `cart.png` |
| `L225` | `Koyluler` (Satıcı) | `🪙` | Satıcı alımı | `coin.png` |
| `L230` | `Koyluler` (İşçi) | `🪓` | İşçi alımı | `axe.png` |
| `L285` | `Hat` (Ray hatları) | `🛤️` | 5 bölge ray hattı | `rail.png` |
| `L292` | `Hat` | `🚃` | Vagon sayısı | `wagon.png` |
| `L293` | `Hat` | `💨` | Vagon hızı | `speed.png` |
| `L294` | `Hat` | `📦` | Vagon kapasitesi | `cargo.png` |
| `L297` | `Hat` | `🔀` | Dağıtıcı ve pazar rayı | `rail_market.png` |
| `L300` | `Hat` | `🧮` | Ayıklayıcı | `sorter.png` |
| `L303, L305–306` | `Hat` | `⚙️`, `🪙` | Soyma makinesi ve fiyatı | `gear.png`, `coin.png` |
| `L307` | `Hat` | `⭐` | Makine seviyesi | `mastery.png` |
| `L320` | `Tekne` | `⛵` | Tekne gövdesi yükseltmesi | `boat.png` |
| `L323` | `Tekne` | `⚙️` | Tekne motoru | `gear.png` |
| `L324` | `Tekne` | `🔦` | Tekne feneri | `lamp.png` |
| `L325` | `Tekne` | `🏗️` | Tekne vinci | `winch.png` |
| `L327–328` | `Tekne` | `🚤`, `🪙` | Balıkçı teknesi (NPC) ve fiyatı | `npc_boat.png`, `coin.png` |
| `L342–343` | `Pano` (Para Birimleri) | `🪙`, `🦪` | Sikke ve Deniz İncisi açıklaması | `coin.png`, `pearl.png` |
| `L348, L351, L363–364` | `Pano` (Kontratlar) | `📋`, `🪙`, `🦪` | Aktif kontrat, teklifler ve ödüller | `contract.png`, `coin.png`, `pearl.png` |
| `L374–375` | `Pano` (Lonca Siparişleri) | `📜`, `🪙` | Sipariş satırları ve ödül | `scroll.png`, `coin.png` |
| `L395, L398` | `Defter` (Ansiklopedi) | `👑`, `🏛️` | Patron balık ve "müzede" rozeti | `crown.png`, `building_museum.png` |
| `L407` | `Defter` (Başarımlar) | `🏆`, `▫️` | Kazanılmış / kilitli başarım | `trophy.png` *(kilitli: soluk `trophy.png` veya `▫️`)* |
| `L410` | `Defter` (Şapkalar) | `🎩` | Şapka seçim düğmesi | `hat.png` |
| `L413` | `Defter` (Rekorlar) | `🪙` | En değerli balık ve tur kazancı | `coin.png` |
| `L434` | `Goc` (Yetenekler) | `🦪` | 7 kalıcı yetenek satırı | `pearl.png` |
| `L474–475` | `TABS` (10 sekme) | `🎣`, `🔪`, `🏘️`, `👥`, `🛤️`, `⛵`, `📜`, `📖`, `🌅`, `⚙️` | Olta, Bıçak, Köy, Köylüler, Hat, Tekne, Pano, Defter, Göç, Ayarlar | `rod.png`, `knife.png`, `village.png`, `villagers.png`, `rail.png`, `boat.png`, `scroll.png`, `book.png`, `time_dawn.png`, `gear.png` |
| `L503, L510–511` | `Pazar` | `🪙`, `🪵`, `🪨`, `⛓️` | Doygunluk metni + Odun/Taş/Demir satın alma satırları | `coin.png`, `wood.png`, `stone.png`, `iron.png` |
| `L531–532, L538, L542` | `Aktarim` | `→`, `←` | Aktarım yön okları *(tipografik glif)* | *(ikon dosyası gerekmez)* |

### 2.3 [src/data/balance.ts](file:///home/arda/ardai-projects/balik-oyunu/src/data/balance.ts) (Veri Tanımlı İkonlar)

| Konum (Satır) | Tablo / Kayıt | Mevcut Emoji | Beklenen İkon Anahtarı |
|---|---|---|---|
| `L43` | `RODS[standart]` — Dengeli Olta | `🎣` | `rod.png` |
| `L44` | `RODS[hizli]` — Atik Kamış | `⚡` | `rod_fast.png` |
| `L45` | `RODS[sansli]` — Uğurlu Olta | `🍀` | `luck.png` |
| `L46` | `RODS[usta]` — Usta Kamışı | `👑` | `crown.png` |
| `L55` | `BAITS[yemsiz]` — Yemsiz | `🪝` | `bait_none.png` |
| `L56` | `BAITS[solucan]` — Solucan | `🪱` | `bait_worm.png` |
| `L57` | `BAITS[karides]` — Karides | `🦐` | `bait_shrimp.png` |
| `L58` | `BAITS[parlak]` — Parlak Yem | `✨` | `sparkle.png` |
| `L84` | `BUILDINGS[kulube]` — Kulübe | `🏠` | `building_cabin.png` |
| `L85` | `BUILDINGS[balikhane]` — Balıkhane | `🔪` | `knife.png` |
| `L86` | `BUILDINGS[oltaAtolyesi]` — Olta Atölyesi | `🎣` | `rod.png` |
| `L87` | `BUILDINGS[bicakci]` — Bıçakçı | `⚒️` | `building_smith.png` |
| `L88` | `BUILDINGS[oduncuKampi]` — Oduncu Kampı | `🪓` | `axe.png` |
| `L89` | `BUILDINGS[tasOcagi]` — Taş Ocağı | `⛏️` | `building_quarry.png` |
| `L90` | `BUILDINGS[pazar]` — Pazar | `🪙` | `coin.png` |
| `L91` | `BUILDINGS[lonca]` — Lonca | `📜` | `scroll.png` |
| `L92` | `BUILDINGS[rayAtolyesi]` — Ray Atölyesi | `🛤️` | `rail.png` |
| `L93` | `BUILDINGS[tersane]` — Tersane | `⛵` | `boat.png` |
| `L94` | `BUILDINGS[denizFeneri]` — Deniz Feneri | `🗼` | `building_lighthouse.png` |
| `L95` | `BUILDINGS[muze]` — Müze | `🏛️` | `building_museum.png` |

### 2.4 Bildirim (Toast) ve 2D Canvas Overlay Kullanımları

Bu noktalar düz `string` olarak `.toasts` / `.prompt` veya `CanvasRenderingContext2D.fillText` içine yazılır; T4 ortak React ikon bileşenine doğrudan bağlı değildir (isteğe bağlı olarak toast/prompt metinleri de yapılandırılabilir):

- **[src/game/actions.ts](file:///home/arda/ardai-projects/balik-oyunu/src/game/actions.ts):**
  - `L25`: `🏆` (Başarım) · `L32`: `🏘️` (Köy seviyesi) · `L96, L250, L269`: `📋` (Kontrat; `L269`'da ayrıca `🪙`, `🦪`) · `L123`: `📖` (Yeni tür) · `L138`: `👑` (Patron) · `L153`: `🎩` (Şapka) · `L156`: `🍾` *(yalnızca burada — opsiyonel `bottle.png`)* · `L160`: `🧰` (Sandık) · `L238`: `📜` (Sipariş) · `L346`: `🔪` (İlk tezgâh) · `L361`: `🏗️` (Bina) · `L437`: `🛤️` (Ray hattı) · `L470`: `⛵` (Tekne) · `L504`: `🌅` (Göç).
- **[src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts):**
  - `L418`: `🔒` (kilitli bölge ipucu) · `L553–556`: `👑`, `✨`, `🐋` *(yalnızca burada — opsiyonel `whale.png`)*, `🪙` (2D canvas yüzen metinler) · `L744`: `👑`, `✨` (soyma yüzen metin) · `L795`: `🪵`, `🪨` (toplama yüzen metin) · `L853`: `⛈️` (fırtına toast) · `L1230–1231`: `‼`/`!` · `L1241`: `✖` · `L1251`: `✂` *(canvas glifleri)*.
- **[src/three/minigames.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/minigames.ts):**
  - `L236`: `↻`/`↺` · `L294–295`: `◀`/`▶` *(canvas yön glifleri)* · `L348`: `👑` (Patron aşama başlığı).

---

## 3. Duvar Malzemesi Kullanan 3D Modeller

Tüm bina duvarları [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts) içinde üretilir; [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts) ve [src/three/village.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/village.ts) doğrudan duvar geometrisi oluşturmaz.

### 3.1 `getTexture('wall', ...)` Kullanan Modeller (7 Bina, 12 Yüzey Noktası)

| # | Model / Bina (`BuildingId`) | Dosya ve Konum | Geometri ve Boyut | Materyal Renk Tonu (`color`) | Mevcut Tekrar (`repeatX, repeatY`) | Notlar |
|---|---|---|---|---|---|---|
| 1 | `house()` ortak şablonu | `src/three/models.ts:466–469` | `BoxGeometry(w, h, d)` | `o.wall` | `(2, 2)` | Aşağıdaki 6 binanın ana gövdesini üretir |
| 1a | `kulube` | `src/three/models.ts:522–524` | `3.2 × 2.1 × 3.0` (`house`) | `KULUBE_WALLS` (`0xf3e6cb`..`0xf1e2d0`, 5 varyant) | `(2, 2)` | 10 adede kadar kurulur |
| 1b | `oltaAtolyesi` (ana gövde) | `src/three/models.ts:528` | `4.4 × (2.3+0.35·lv) × 3.6` (`house`) | `0xe6eef2` | `(2, 2)` | Seviye 1–4 yükseklik artar |
| 1c | `bicakci` | `src/three/models.ts:545` | `4.2 × (2.2+0.3·lv) × 3.6` (`house`) | `0x9aa0a6` | `(2, 2)` | Gri sıva/taş ağırlıklı ton |
| 1d | `lonca` (ana gövde) | `src/three/models.ts:562` | `6.2 × (3.0+0.25·lv) × 4.4` (`house`) | `0xf1e3c6` | `(2, 2)` | Geniş cephe (`6.2 m`) — T5'te orantılı tekrar kontrol edilmeli |
| 1e | `tersane` (ofis binası) | `src/three/models.ts:625` | `3.6 × 2.4 × 3.0` (`house`) | `0xdfe8ee` | `(2, 2)` | Kızak yanındaki ev |
| 1f | `denizFeneri` (bekçi evi, `lv >= 2`) | `src/three/models.ts:649` | `2.2 × 1.6 × 2.0` (`house`) | `0xf7f3ea` | `(2, 2)` | Küçük kulübe — T5'te `(2, 2)` yoğunluğu kontrol edilmeli |
| 2 | `oltaAtolyesi` (`lv >= 3` çatı katı) | `src/three/models.ts:537` | `BoxGeometry(1.6, 0.9, 1.1)` | `0xe6eef2` | `(1, 1)` | Çatı üstü cumba bloğu |
| 3 | `lonca` (`lv >= 3` çatı kulesi) | `src/three/models.ts:571` | `BoxGeometry(1.3, 1.2, 1.3)` | `0xf1e3c6` | `(1, 1)` | Tepe kulesi gövdesi |
| 4 | `lonca` (`lv >= 4` sağ/sol kanatlar) | `src/three/models.ts:574` | `BoxGeometry(1.4, 2.2, 2.8)` ×2 | `0xf1e3c6` | `(1, 2)` | İki yan kanat duvarı |
| 5 | `denizFeneri` (ana kule katmanları) | `src/three/models.ts:645` | `CylinderGeometry(1.3-0.09i, 1.4-0.09i, 1.7, 20)` ×`(3+lv)` | `0xf7f3ea` / `0xd9483b` şeritli | `(3, 1)` | Silindirik çevrede yatay tekrar 3 |
| 6 | `muze` (ana sergi gövdesi) | `src/three/models.ts:655` | `BoxGeometry(5.6, 2.8, 3.6)` | `0xf2efe6` | `(3, 2)` | Sütunların arkasındaki ana duvar bloğu |
| 7 | `balikhane` (`lv >= 4` çatı feneri) | `src/three/models.ts:709` | `BoxGeometry(3.4, 0.9, 2.2)` | `0xf2efe6` | `(2, 1)` | Çatı mahyasındaki havalandırma katı |

### 3.2 Sıva Duvar Malzemesi Kullanmayan Diğer Binalar (Referans)

- **`rayAtolyesi`** (`models.ts:583`): Arka ve yan duvarlar ahşap tahta (`getTexture('pier', 3, 2)` / `(2, 2)`), zemin `stone`, çatı `roofMat`.
- **`oduncuKampi`** (`models.ts:598, 610`): Açık direkli ahşap sundurma ve `lv >= 5` ahşap çatı katı (`pier`).
- **`tasOcagi`** (`models.ts:614–621`): Açık vinç, kaya ve taş blokları (`stone`, `pier`).
- **`pazar`** (`models.ts:663–688`): Ahşap tezgâhlar (`pier`) ve düz renk çizgili tenteler.
- **Tekne kabini (`makeBoat`, `tier >= 3`)** (`models.ts:345`): Boyalı ahşap/fiberglas tekne kabini (`std(0xf7f3ea)`); bina sıva duvarı değildir.

### 3.3 T3 ve T5 İçin Duvar Dokusu Teknik Notları

- Three.js `MeshStandardMaterial` rengi `color × map` olarak çarptığı için `wall_plaster.jpg` **yüksek parlaklıklı, açık nötr krem/beyaz** (düşük doygunluklu) dikişsiz bir sıva dokusu olmalıdır; böylece `kulube`, `oltaAtolyesi`, `bicakci`, `lonca`, `denizFeneri` kırmızı şeritleri ve `muze` kendi renk kimliğini kaybetmez.
- [textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts#L75-L83) `RepeatWrapping`, `SRGBColorSpace` ve `anisotropy = 4` uygular; dosya yoksa `1×1` beyaz yedek dokuya düşer (`L89–93`). T5'te `house()` tekrar ölçeklerinin bina boyutuna (`w`, `h`) göre orantılanması (`Math.max(1, Math.round(w / 2))`, `Math.max(1, Math.round(h / 1.6))` gibi) `lonca` (`6.2 m`) ile `denizFeneri` bekçi evi (`2.2 m`) arasındaki ölçek farkını dengeler.

---

## 4. Depodaki Gemini Dosyalarının Durumu (Hazır vs Eksik)

### 4.1 Depoda Hazır Olan Gemini Dosyaları (4 Adet)

| Dosya Yolu | Format | Eşleşen `TextureKind` | Kullanıldığı Yerler | Durum |
|---|---|---|---|---|
| `src/assets/scene/terrain_grass.jpg` | JPEG | `terrain` (`textures.ts:24`) | `scenery.ts:163` (ada zemini, `60×60`) | **Hazır** |
| `src/assets/scene/wood_planks.jpg` | JPEG | `pier` (`textures.ts:25`) | `scenery.ts:231–233, 317`; `models.ts:200, 359–363, 371–373, 475, 583, 598, 603, 610, 618, 626, 648, 659, 666–667, 693–694, 703, 706` | **Hazır** |
| `src/assets/scene/stone_cobble_texture.jpg` | JPEG | `stone` (`textures.ts:28`) | `models.ts:88, 469, 473, 475, 547, 549, 563, 583, 617, 620–621, 651, 655–657, 659`; `scenery.ts:317` | **Hazır** |
| `src/assets/scene/roof_tiles.jpg` | JPEG | `roof` (`textures.ts:27`) | `models.ts:89, 532, 552, 567, 695, 709` | **Hazır** |

> **Adlandırma Notu:** [src/assets/scene/README.md](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/README.md#L13-L28) başlıklarında tireli isimler (`terrain-grass.jpg`, `wood-planks.jpg`, `stone-cobble.jpg`, `roof-tiles.jpg`) geçmektedir; depodaki gerçek dosyalar yukarıdaki alt-çizgili adlardır. T3 güncellerken gerçek dosya adlarıyla hizalanmalıdır.

### 4.2 Eksik Sahne Dokusu (1 Adet)

| Beklenen Dosya Adı | Hedef Klasör | Format & Özellik | Önerilen Boyut | Eşleşen `TextureKind` |
|---|---|---|---|---|
| `wall_plaster.jpg` | `src/assets/scene/` | Dikişsiz (seamless tileable) JPEG, üstten düz ışık, açık nötr krem-beyaz el boyaması sıva | `1024×1024` (veya `512×512`, `≤ 350 KB`) | `wall` (`textures.ts:26`) |

### 4.3 Eksik Arayüz İkonları (65 Çekirdek + 2 Opsiyonel — Hedef Klasör: `src/assets/icons/`)

Tüm arayüz ikonları **şeffaf arka planlı PNG** (`128×128 px`, low-poly / el boyaması stilize kıyı köyü estetiği, yüksek okunurluk) olarak `src/assets/icons/` klasöründe beklenir.

#### Grup A — Para Birimleri ve Malzemeler (5 İkon · Öncelik 1)

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Kullanıldığı Yerler |
|---|---|---|
| `src/assets/icons/coin.png` | `🪙` | `App.tsx:19, 97, 179`; `Panels.tsx:20, 23, 49–50, 65, 83, 99, 119, 153, 183–184, 225, 305–306, 328, 342, 351, 364, 375, 413, 503, 511`; `balance.ts:90` |
| `src/assets/icons/pearl.png` | `🦪` | `App.tsx:98`; `Panels.tsx:343, 351, 364, 434` |
| `src/assets/icons/wood.png` | `🪵` | `App.tsx:109`; `Panels.tsx:20, 24, 165, 510` |
| `src/assets/icons/stone.png` | `🪨` | `App.tsx:109`; `Panels.tsx:20, 25, 165, 510` |
| `src/assets/icons/iron.png` | `⛓️` | `App.tsx:109`; `Panels.tsx:20, 26, 165, 510` |

#### Grup B — Üst / Sağ / Tekne HUD ve Ana Arayüz (13 İkon · Öncelik 1–2)

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Öncelik | Kullanıldığı Yerler |
|---|---|---|---|
| `src/assets/icons/rod.png` | `🎣` | 1 | `App.tsx:106`; `Panels.tsx:82, 196, 474`; `balance.ts:43, 86` |
| `src/assets/icons/knife.png` | `🔪` | 1 | `App.tsx:108`; `Panels.tsx:143, 212, 474`; `balance.ts:85` |
| `src/assets/icons/bucket.png` | `🪣` | 1 | `App.tsx:104`; `Panels.tsx:90` |
| `src/assets/icons/boat.png` | `⛵` | 1 | `App.tsx:105`; `Panels.tsx:320, 475`; `balance.ts:93` |
| `src/assets/icons/village.png` | `🏘️` | 1 | `App.tsx:110`; `Panels.tsx:474` |
| `src/assets/icons/contract.png` | `📋` | 1 | `App.tsx:101, 114`; `Panels.tsx:348, 363` |
| `src/assets/icons/objective.png` | `🎯` | 1 | `App.tsx:121` |
| `src/assets/icons/fuel.png` | `⛽` | 1 | `App.tsx:127` |
| `src/assets/icons/camera.png` | `🎥` | 2 | `App.tsx:115` |
| `src/assets/icons/graphics.png` | `🎨` | 2 | `App.tsx:116` |
| `src/assets/icons/controls.png` | `⌨` | 2 | `App.tsx:117` |
| `src/assets/icons/sound_on.png` | `🔊` | 2 | `App.tsx:118` |
| `src/assets/icons/sound_off.png` | `🔇` | 2 | `App.tsx:118` |

#### Grup C — Gün Saati ve Hava Durumu (7 İkon · Öncelik 1)

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Kullanıldığı Yerler |
|---|---|---|
| `src/assets/icons/weather_sun.png` | `☀️` | `App.tsx:42, 43, 111` (gündüz ve açık hava) |
| `src/assets/icons/time_sunset.png` | `🌇` | `App.tsx:42, 111` (günbatımı) |
| `src/assets/icons/time_night.png` | `🌙` | `App.tsx:42, 111` (gece) |
| `src/assets/icons/time_dawn.png` | `🌅` | `App.tsx:42, 111`; `Panels.tsx:475` (şafak ve Göç sekmesi) |
| `src/assets/icons/weather_storm.png` | `⛈️` | `App.tsx:43, 111, 126` (fırtına) |
| `src/assets/icons/weather_rain.png` | `🌧️` | `App.tsx:43, 111` (yağmur) |
| `src/assets/icons/weather_fog.png` | `🌫️` | `App.tsx:43, 111` (sis) |

#### Grup D — Olta Modelleri, Yemler ve Bölge Durumları (11 İkon · Öncelik 2)

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Kullanıldığı Yerler |
|---|---|---|
| `src/assets/icons/reel.png` | `🌀` | `Panels.tsx:84` |
| `src/assets/icons/line.png` | `🧵` | `Panels.tsx:86` |
| `src/assets/icons/luck.png` | `🍀` | `Panels.tsx:88`; `balance.ts:45` |
| `src/assets/icons/rod_fast.png` | `⚡` | `balance.ts:44` (`Panels.tsx:97`) |
| `src/assets/icons/crown.png` | `👑` | `App.tsx:18`; `Panels.tsx:129, 395`; `balance.ts:46` |
| `src/assets/icons/bait_none.png` | `🪝` | `App.tsx:107`; `balance.ts:55` (`Panels.tsx:111`) |
| `src/assets/icons/bait_worm.png` | `🪱` | `App.tsx:107`; `balance.ts:56` (`Panels.tsx:111`) |
| `src/assets/icons/bait_shrimp.png` | `🦐` | `App.tsx:107`; `balance.ts:57` (`Panels.tsx:111`) |
| `src/assets/icons/sparkle.png` | `✨` | `App.tsx:18, 107`; `balance.ts:58` (`Panels.tsx:111`) |
| `src/assets/icons/unlocked.png` | `✅` | `Panels.tsx:128` |
| `src/assets/icons/locked.png` | `🔒` | `Panels.tsx:128` |

#### Grup E — Bıçak, Soyma ve Toplama (5 İkon · Öncelik 2)

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Kullanıldığı Yerler |
|---|---|---|
| `src/assets/icons/crit.png` | `💥` | `Panels.tsx:145` |
| `src/assets/icons/auto_clean.png` | `✋` | `Panels.tsx:147` |
| `src/assets/icons/axe.png` | `🪓` | `Panels.tsx:149, 230`; `balance.ts:88` |
| `src/assets/icons/bench.png` | `🧰` | `Panels.tsx:152` |
| `src/assets/icons/queue.png` | `📥` | `Panels.tsx:154` |

#### Grup F — Köy Binaları (Paylaşılanlar Dışındaki 7 Özgün İkon · Öncelik 1–2)

*(Not: `balikhane` → `knife.png`, `oltaAtolyesi` → `rod.png`, `oduncuKampi` → `axe.png`, `pazar` → `coin.png`, `tersane` → `boat.png` ile ortaktır.)*

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Öncelik | Kullanıldığı Yerler |
|---|---|---|---|
| `src/assets/icons/scroll.png` | `📜` | 1 | `Panels.tsx:374, 475`; `balance.ts:91` (Lonca, Pano sekmesi, siparişler) |
| `src/assets/icons/rail.png` | `🛤️` | 1 | `Panels.tsx:285, 474`; `balance.ts:92` (Ray Atölyesi, Hat sekmesi, ray hatları) |
| `src/assets/icons/building_cabin.png` | `🏠` | 2 | `balance.ts:84` (`Panels.tsx:168`) |
| `src/assets/icons/building_smith.png` | `⚒️` | 2 | `balance.ts:87` (`Panels.tsx:168`) |
| `src/assets/icons/building_quarry.png` | `⛏️` | 2 | `balance.ts:89` (`Panels.tsx:168`) |
| `src/assets/icons/building_lighthouse.png` | `🗼` | 2 | `balance.ts:94` (`Panels.tsx:168`) |
| `src/assets/icons/building_museum.png` | `🏛️` | 2 | `balance.ts:95` (`Panels.tsx:168`); `Panels.tsx:398` |

#### Grup G — Köylüler, Ray ve Tekne Yükseltmeleri (14 İkon · Öncelik 1–2)

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Öncelik | Kullanıldığı Yerler |
|---|---|---|---|
| `src/assets/icons/villagers.png` | `👥` | 1 | `Panels.tsx:474` (Köylüler sekmesi) |
| `src/assets/icons/gear.png` | `⚙️` | 1 | `Panels.tsx:303, 323, 475` (Ayarlar sekmesi, Soyma makinesi, Motor) |
| `src/assets/icons/upgrade.png` | `⬆️` | 2 | `Panels.tsx:189` (tüm NPC sınıf yükseltmeleri) |
| `src/assets/icons/mastery.png` | `⭐` | 2 | `Panels.tsx:198, 214, 307` (ustalık ve makine seviyesi) |
| `src/assets/icons/porter.png` | `🧺` | 2 | `Panels.tsx:217` (Hamal) |
| `src/assets/icons/cart.png` | `🛒` | 2 | `Panels.tsx:221` (El arabası) |
| `src/assets/icons/wagon.png` | `🚃` | 2 | `Panels.tsx:292` (Vagon sayısı) |
| `src/assets/icons/speed.png` | `💨` | 2 | `Panels.tsx:293` (Vagon hızı) |
| `src/assets/icons/cargo.png` | `📦` | 2 | `Panels.tsx:294` (Vagon kapasitesi) |
| `src/assets/icons/rail_market.png` | `🔀` | 2 | `Panels.tsx:297` (Dağıtıcı ve pazar rayı) |
| `src/assets/icons/sorter.png` | `🧮` | 2 | `Panels.tsx:300` (Ayıklayıcı) |
| `src/assets/icons/lamp.png` | `🔦` | 2 | `Panels.tsx:324` (Tekne feneri) |
| `src/assets/icons/winch.png` | `🏗️` | 2 | `Panels.tsx:325` (Tekne vinci) |
| `src/assets/icons/npc_boat.png` | `🚤` | 2 | `Panels.tsx:327` (Balıkçı teknesi NPC) |

#### Grup H — Defter, Başarımlar ve Şapkalar (3 İkon · Öncelik 1–2)

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Öncelik | Kullanıldığı Yerler |
|---|---|---|---|
| `src/assets/icons/book.png` | `📖` | 1 | `Panels.tsx:475` (Defter sekmesi) |
| `src/assets/icons/trophy.png` | `🏆` | 2 | `Panels.tsx:407` (Başarımlar; kilitli durumda `▫️` yerine soluklaştırılmış `trophy.png` de kullanılabilir) |
| `src/assets/icons/hat.png` | `🎩` | 2 | `Panels.tsx:410` (Şapka düğmesi) |

#### Grup I — Opsiyonel (Yalnızca Toast / 2D Canvas Metninde Geçen 2 İkon · Öncelik 3)

| Beklenen Dosya Adı | Yerini Aldığı Emoji | Kullanıldığı Yerler |
|---|---|---|
| `src/assets/icons/bottle.png` | `🍾` | `actions.ts:156` (tuhaf av: şişede mektup toast) |
| `src/assets/icons/whale.png` | `🐋` | `World.ts:555` (Dev balık 2D canvas yüzen metni) |

---

## 5. Sonraki Görevler (T3–T5) İçin Kısa Bağlantı Notları

1. **T3 (`src/assets/scene/README.md`):** Mevcut 4 dokunun gerçek dosya adlarını (`terrain_grass.jpg`, `wood_planks.jpg`, `stone_cobble_texture.jpg`, `roof_tiles.jpg`) düzeltmeli; Bölüm 4.2'deki `wall_plaster.jpg` ve Bölüm 4.3'teki eksik arayüz ikonları için kopyalanabilir Gemini promptlarını, hedef klasörü, boyut/formatı eklemeli ve üretilmemiş hiçbir dosyayı hazır gibi işaretlememelidir.
2. **T4 (Arayüz ikon yükleyici):** `src/ui/UiIcon.tsx` (veya benzeri ortak bileşen) `import.meta.glob('../assets/icons/*.{png,webp}', { eager: true, import: 'default' })` ile dosyaları tek dosyalık [vite.config.ts](file:///home/arda/ardai-projects/balik-oyunu/vite.config.ts#L6-L9) derlemesine gömmeli; dosya yoksa mevcut emoji metnine düşmelidir. Klasör boşken `import.meta.glob` `{}` döner ve build sorunsuz geçer.
3. **T5 (Duvar dokusu bağlama):** [textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts#L7-L16) glob deseni `../assets/scene/**/*.{png,jpg,jpeg,webp}` olarak daraltılmalı; [models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L466-L710) içindeki 7 binanın 12 duvar yüzeyi `wall_plaster.jpg` mevcutken orantılı tekrar ölçeği ve `SRGBColorSpace` ile çalışıp dosya yokken mevcut düz rengi korumalıdır.
