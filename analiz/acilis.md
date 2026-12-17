# Balıkhane — Açılış ve Derleme Teşhis Raporu (Görev T1)

> **İnceleme yöntemi ve kapsam notu:** Bu rapor yalnızca proje dosyalarının (`REPORT.md`, `TEST.md`, `BACKLOG.md`, `DECISIONS.md`, `README.md`, `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `dist/index.html`, `oyna.html`, `src/**`, `tools/denge-botu.ts` ve kurulu `node_modules` kaynak/tip dosyaları) salt-okunur incelenmesine dayanır. Görev kısıtı gereği **hiçbir kabuk/derleme komutu (`npm run dev`, `npm run build`, `tsc --noEmit`) çalıştırılmamıştır**; dolayısıyla çalışma zamanı ve derleme kontrolleri "geçti" olarak işaretlenmemiş, doğrudan kodda doğrulananlar **Kesin Bulgu**, ortam veya komut çalıştırma gerektirenler **Tahmin / Ortam Bağımlı Risk** başlığı altında ayrı işaretlenmiştir.

---

## 1. Yönetici Özeti

Oyunun açılmaması, siyah/boş ekranda kalması veya bozuk/eski sürümle açılması tek bir nedene değil, **üç ayrı katmandaki** sorunlara dayanıyor:

| Öncelik | Kod | Tür | Özet | İlgili Görev |
| --- | --- | --- | --- | --- |
| **P0** | **K-1** | **Kesin Bulgu** | `src/three/textures.ts` WebGL2 `texStorage2D` 1×1 → 1024×1024 boyut çakışması (`GL_INVALID_VALUE`, dokular yüklenemez / WebGL hatası üretir) | T3 |
| **P0** | **K-2** | **Kesin Bulgu** | `src/main.tsx`, `src/App.tsx`, `src/three/World.ts` içinde sıfır hata yakalama / WebGL kontrolü: herhangi bir açılış istisnasında boş `#0f2a3a` ekran | T5 |
| **P0** | **K-3** | **Kesin Bulgu** | Açılış yolu karmaşası: kök `index.html` çift tıklanınca çalışmaz (`file://` CORS + `.tsx`), `oyna.html` tamamen eski sürümdür, `dist/index.html` `.gitignore` altındadır | T6 |
| **P1** | **K-4** | **Kesin Bulgu** | `src/three/textures.ts` özyinelemeli globu `src/assets/scene/README/` klasöründeki 12 UI ikonunu sahne dokusu diye `dist/index.html` içine gömüyor (~11.4 MB şişme + `stone`/`pier` için yanlış ikon dokusu eşleşmesi) | T3 |
| **P1** | **K-5** | **Kesin Bulgu** | `src/game/store.ts` bozuk/tanınmayan kaydı yedeklemeden 15 sn içinde (veya sekme değişiminde) eziyor; `simulateAway` ve `models.ts` modül import anında korumasız çalışıyor | T4, T3 |
| **P1** | **T-1** | **Tahmin / Doğrulama Gerekli** | `tsconfig.json` `"include": ["src", "tools"]` kuralı, diskte hâlâ bulunan eski `src/minigames/` ve `src/art/` klasörlerini kapsıyor; içlerindeki eski `.ts/.tsx` dosyaları `npm run build` (`tsc --noEmit`) adımını kırabilir | T2 |
| **P1** | **T-2** | **Tahmin / Ortam Bağımlı** | `src/three/World.ts:186` ilk açılışta (`gfx = 1`) MSAA 4× + `THREE.HalfFloatType` render target oluşturuyor; uyumsuz GPU/sürücü/VM ortamlarında siyah 3D kanvas (`GL_FRAMEBUFFER_INCOMPLETE_ATTACHMENT`) üretebilir | T3, T5 |
| **P2** | **K-6** | **Kesin Bulgu** | `tsconfig.json:14` eski artık klasörleri dışlamıyor; `src/ui/Icon.tsx:3` var olmayan `src/assets/icons/*.png` klasörünü arıyor | T2, T3 |
| **P2** | **K-7** | **Kesin Bulgu** | Three.js `0.187.0` içinde `PCFSoftShadowMap` kullanım uyarısı (`World.ts:165`) ve `fishThumb` içinde ikinci `WebGLRenderer` açılması (`fishMesh.ts:160-185`) | T3 |
| **P2** | **T-3..T-6** | **Tahmin / Ortam Bağımlı** | WebGL2 kapalı / context lost, ilk karedeki ağır senkron CPU/GPU yükü (80k–150k çimen + 11.4 MB tek script), `file://` `localStorage` kısıtları | T3, T4, T5 |

---

## 2. Kesin Bulgular (Doğrudan Kod ve Çıktı Dosyalarında Doğrulandı)

Aşağıdaki engellerin tamamı kaynak dosyalar, `dist/index.html`, `oyna.html` ve kurulu `node_modules` kodu okunarak kesin olarak doğrulanmıştır.

### K-1 · [P0 — Kesin Bulgu] WebGL2 Değişmez (`texStorage2D`) Doku Boyut Çakışması
- **Dosya:satır:**
  - `src/three/textures.ts:86-133` (`getBaseTexture`, `getTexture`, `makeFlatFallback`)
  - `node_modules/three/src/textures/CanvasTexture.js:26-41`
  - `node_modules/three/src/textures/Texture.js:483-500, 782-790`
  - `node_modules/three/src/renderers/webgl/WebGLTextures.js:1009-1010, 1427-1442`
  - `node_modules/@types/three/src/textures/Texture.d.ts:96`
- **Neden:**
  1. `getBaseTexture()` (`textures.ts:91-92`) önce **1×1 boyutlu** bir `HTMLCanvasElement` ile `new THREE.CanvasTexture(canvas)` oluşturur (`needsUpdate = true`).
  2. `getTexture()` (`textures.ts:129`) `base.clone()` çağırır; Three.js `Texture.copy()` (`Texture.js:499`) `this.source = source.source` yaparak tüm varyantların aynı `TextureSource` nesnesini paylaşmasına yol açar.
  3. `img.src = url` (`textures.ts:111`) atansa bile `HTMLImageElement.onload` (satır içi `data:image/jpeg;base64,...` URL'lerde dahi) **asenkron** tetiklenir. Bu nedenle 1. render karesinde Three.js `0.187.0` WebGL2 bağlamında `useTexStorage = true` yolundan `gl.texStorage2D(TEXTURE_2D, levels, internalFormat, 1, 1)` çağırarak GPU üzerinde **değişmez (immutable) 1×1 doku belleği** ayırır ve `sourceProperties.__version` alanını işaretler.
  4. `img.onload` (`textures.ts:99-104`) çalıştığında `t.image = img` (ör. 1024×1024 JPEG) ve `t.needsUpdate = true` çalıştırılır.
  5. 2. render karesinde `WebGLTextures.js:1010` içinde `allocateMemory` değeri **`false`** (`sourceProperties.__version !== undefined`), `useTexStorage` ise **`true`** olur. Three.js yeniden `texStorage2D` çağırmaz; doğrudan 1×1 değişmez dokuya 1024×1024 veriyi `gl.texSubImage2D` ile yazmaya çalışır.
  6. Sonuç: **WebGL2 `GL_INVALID_VALUE` hatası** (konsolda doku başına tekrarlayan WebGL hataları); sahne dokuları GPU'ya yüklenemez, 1×1 düz beyaz veya sürücüye göre bozuk/siyah kalır. (Ek olarak `kindSubscribers` döngüsü aynı paylaşılan `source` üzerinde gereksiz yere `N` kez mutasyon yapar.)
- **Önerilen düzeltme (T3):**
  - 1×1 `CanvasTexture` üzerinde sonradan `t.image = img` yapmak yerine:
    - Seçenek A (en temiz): `THREE.Texture` başlangıçta `image` olmadan (veya `THREE.TextureLoader` ile) oluşturulur; `img.onload` içinde `base.dispose()` edilmeden GPU'ya hiç 1×1 tahsis edilmemesi sağlanır (`new THREE.Texture()` üzerinde `image` boşken Three.js boş 1×1 placeholder kullanır ve `img` atanıp `needsUpdate = true` yapıldığında gerçek boyutla ilk kez tahsis eder — veya en güvenlisi `img.onload` anında yeni `THREE.Texture(img)` üretip bağlı materyallerin `map` referansını güncelleyip `mat.needsUpdate = true` işaretlemek ve eski geçici dokuyu `dispose()` etmek).
    - Seçenek B: Sabit boyutlu (ör. 512×512) bir `CanvasTexture` oluşturup `img.onload` sonrası `ctx.drawImage(img, 0, 0, w, h)` ile boyut değiştirmeden güncellemek.
  - Her iki durumda da paylaşılan `source` üstünde `for (const t of subs)` ile tekrarlı `t.image = img` ataması kaldırılmalıdır.

---

### K-2 · [P0 — Kesin Bulgu] Sıfır Hata Yakalama / WebGL Kontrolü — Hata Anında Boş `#0f2a3a` Ekran
- **Dosya:satır:**
  - `src/main.tsx:5` (`document.getElementById('root')!`)
  - `src/App.tsx:34-39` (`useEffect` içinde `try/catch` olmadan `new World(canvas.current!, overlay.current!)`)
  - `src/three/World.ts:162-206` (WebGL desteği kontrol edilmeden `new THREE.WebGLRenderer(...)`, `overlay.getContext('2d')!`, `PMREMGenerator`, `EffectComposer`, `buildScenery`, `new Village`)
  - `src/three/textures.ts:66` (`c.getContext('2d')!`)
  - `src/styles.css:7` (`html, body, #root { background: #0f2a3a; }`)
- **Neden:**
  - Uygulama ağacında ne bir React `ErrorBoundary`, ne `App.tsx:35` içinde `try/catch`, ne de `window` üzerinde `error` / `unhandledrejection` yakalayıcısı vardır.
  - `World` kurucusunda herhangi bir istisna oluştuğunda (WebGL kapalı/desteksiz, bağlam oluşturulamadı, shader/renderTarget/scenery/village hatası, null canvas context):
    - React 18 yakalanmayan `useEffect` hatası nedeniyle **tüm arayüz ağacını (`App` + "Başla" ekranı + HUD) DOM'dan söker (unmount)**.
    - Kullanıcı ekranda yalnızca `src/styles.css:7`'deki koyu mavi-siyah `#0f2a3a` arka planı görür; hiçbir Türkçe hata mesajı, neden veya kurtarma düğmesi görünmez.
  - Ayrıca `App.tsx:38` temizlik fonksiyonu `w.dispose()` yalnız `new World(...)` başarıyla biterse kayıt olur; yarım kalan kurucu sonrası kısmi kaynak temizliği de yapılmaz.
- **Önerilen düzeltme (T5):**
  - `src/App.tsx` (veya `src/main.tsx`) seviyesinde bir React `ErrorBoundary` ekle.
  - `App.tsx:34-39` içinde `World` başlatmadan önce canvas/WebGL2 erişilebilirliğini kontrol et ve `new World(...)` çağrısını `try/catch` ile sar; hata durumunda yakalanan hata mesajını state'e yazıp Türkçe açıklamalı, kopyalanabilir teknik hata detayı ve "Yeniden Dene" / "Düşük Grafikle Aç" seçenekli bir ekran göster.
  - `World.ts` içinde `webglcontextlost` olayını dinleyip kullanıcıya anlamlı bir uyarı göster.
  - Başarılı açılışta mevcut akış ve arayüz olduğu gibi kalsın.

---

### K-3 · [P0 — Kesin Bulgu] Üç Ayrı HTML Dosyası Karmaşası (`index.html`, `dist/index.html`, `oyna.html`)
- **Dosya:satır:**
  - `index.html:10` (`<script type="module" src="/src/main.tsx"></script>`)
  - `oyna.html:1-4542` (~0.95–1 MB, eski derleme)
  - `dist/index.html:1-4547` (~11.4+ MB, yeni ama şişmiş derleme)
  - `vite.config.ts:5-8` (`viteSingleFile()` yalnızca `dist/index.html` üretir)
  - `.gitignore:2` (`dist` takip dışı)
  - `README.md:5-12` (`oyna.html` ve kök `index.html` farkından hiç söz etmiyor)
- **Neden:**
  - Kullanıcı proje klasöründeki kök **`index.html`** dosyasını çift tıklayıp tarayıcıda açarsa:
    1. `<script type="module" src="/src/main.tsx">` mutlak `/` yolu `file:///src/main.tsx` adresine çözülür (dosya bulunamaz).
    2. `file://` protokolünde harici ES modül yüklemesi CORS politikasıyla engellenir.
    3. Tarayıcı ham TypeScript/JSX (`.tsx`) dosyasını zaten çalıştıramaz.
    → Sonuç: **Tamamen boş sayfa.**
  - Kullanıcı kök klasördeki **`oyna.html`** dosyasını çift tıklarsa:
    - Bu dosya `vite.config.ts` tarafından güncellenmiyor; `palette.ts`, `textures.ts`, `Icon.tsx`, yemler, kontratlar, inciler, ilk açılış rehberi, kontroller penceresi, hava durumu ve satış efektleri öncesi **eski bir tek-dosya derlemesi** (`TEST.md`'deki K-1/K-2/K-3/Y-1/Y-2/Y-4 hatalarını barındıran sürüm).
  - Güncel tek-dosya çıktı olan **`dist/index.html`** ise `.gitignore:2` içinde olduğundan temiz klon/çekim sonrası `npm run build` çalıştırılmadan klasörde bulunmaz.
- **Önerilen düzeltme (T6):**
  - `README.md` içinde:
    1. Geliştirme yolu (`npm install` + `npm run dev` → `http://localhost:5173`),
    2. Tek dosya üretim yolu (`npm run build` → **`dist/index.html`** çift tıklanarak `file://` ile açılır),
    3. Kök `index.html` dosyasının yalnızca Vite şablonu olduğu ve doğrudan çift tıklanarak açılmaması gerektiği,
    4. `oyna.html` dosyasının güncel derleme olmadığı / durumu (ya kaldırılması ya da eski/arşiv olduğunun açıkça belirtilmesi; T6 kapsamına göre README'de netleştirilmesi)
    açıkça belgelenmelidir.

---

### K-4 · [P1 — Kesin Bulgu] `textures.ts` Özyinelemeli Glob Hatası: `README/` İkonları Sahneye Gömülüyor ve Yanlış Dokular Eşleşiyor
- **Dosya:satır:**
  - `src/three/textures.ts:8-22` (`'../assets/scene/**/*.{png,jpg,jpeg,webp}'`)
  - `src/three/textures.ts:24-30, 43-60` (`MATCHERS`, `findAssetUrl`)
  - `src/assets/scene/README.md:1-47` (ve altındaki `src/assets/scene/README/*.jpg` dosyaları)
  - `src/ui/Icon.tsx:3` (`import.meta.glob('../assets/icons/*.png', ...)`)
  - `dist/index.html:4470-4505` (gömülü 17 adet base64 JPEG)
- **Neden:**
  1. `textures.ts:10` içindeki `**` özyinelemeli globu `src/assets/scene/` altındaki **alt klasörleri de** topluyor. Bu nedenle `src/assets/scene/README/` klasöründeki **13 JPEG dosyası** (12 adet UI ikonu: `icon_bucket.jpg`, `icon_coin.jpg`, `icon_iron.jpg`, `icon_knife.jpg`, `icon_pearl.jpg`, `icon_rod.jpg`, `icon_stone.jpg`, `icon_wood.jpg`, `bait_none.jpg`, `bait_shrimp.jpg`, `bait_worm.jpg`, `icon_boat.jpg` + `wall_plaster.jpg`) `dist/index.html` içine `data:image/jpeg;base64,...` olarak gömülmüş durumda.
  2. Toplam **17 JPEG** (Google C2PA/JUMBF üstverisi dahil) tek bir `<script>` etiketi içine gömülerek **`dist/index.html` boyutunu ~11.4+ MB** (yalnızca base64 metni ~10.65 MB) seviyesine şişiriyor.
  3. `findAssetUrl()` (`textures.ts:44-48`) yolları alfabetik sıralıyor; `'../assets/scene/README/...'` yolu `'../assets/scene/stone_cobble_texture.jpg'` ve `'../assets/scene/wood_planks.jpg'` yollarından **önce** geliyor:
     - `stone` dokusu (`MATCHERS.stone`) → `stone_cobble_texture.jpg` yerine **`README/icon_stone.jpg`** dosyasını seçiyor!
     - `pier` dokusu (`MATCHERS.pier`) → `wood_planks.jpg` yerine **`README/icon_wood.jpg`** dosyasını seçiyor!
  4. Bu arada `src/ui/Icon.tsx:3` dosyası `../assets/icons/*.png` klasörünü arıyor; `src/assets/icons/` klasörü projede mevcut olmadığı için `dist/index.html` içinde boş nesneye (`Object.assign({})`) derleniyor ve tüm UI ikonları emojiye düşüyor.
- **Önerilen düzeltme (T3):**
  - `src/three/textures.ts:10` glob desenini yalnızca doğrudan sahne klasörünü tarayacak şekilde daralt (`'../assets/scene/*.{png,jpg,jpeg,webp}'`) veya `!../assets/scene/README/**` ile alt klasörleri ve `icon_*` / `bait_*` dosyalarını açıkça dışla.
  - Sahne dokularının tamamı (`wall_plaster.jpg` dahil) doğrudan `src/assets/scene/` altında tutulmalı veya `findAssetUrl` yalnızca sahne kökündeki doku dosyalarını kabul etmelidir.
  - Gerekirse sahne JPEG'leri makul boyut/kaliteye indirilip üstveriden (C2PA) arındırılmalı (yeni paket eklemeden mevcut dosya seçimini temizlemek tek başına 12 gereksiz görseli derlemeden çıkarır ve paket boyutunu dramatik biçimde düşürür).

---

### K-5 · [P1 — Kesin Bulgu] Bozuk/Eski Kayıt Yedeklenmeden Eziliyor ve Modül Yükleme Yan Etkileri Korumasız
- **Dosya:satır:**
  - `src/game/store.ts:341-363` (`parseSave`, `load`, `let G: Game = load()`)
  - `src/game/store.ts:374-377, 398-402` (`save`, 15 sn otomatik kayıt, `pagehide`, `visibilitychange`)
  - `src/game/store.ts:383-394` (`simulateAway`, modül seviyesinde korumasız çağrı)
  - `src/game/store.ts:310` (`g.seen` gelecek zaman damgası sınırı yok)
  - `src/three/World.ts:1343` (her `0.33 sn` bir `bump()` → `dirty = true`)
  - `src/three/models.ts:88-90` (modül import anında `getTexture('stone', 2, 2)` ve `getTexture('roof', ...)` çağrıları)
- **Neden:**
  1. **Okunamayan kaydın kalıcı silinmesi:** `localStorage['balikhane-kayit-v2']` içinde bozuk JSON veya `parseSave` tarafından tanınmayan bir şema (ör. `v: 1`, eksik sürüm alanı veya kısmi yazılmış JSON) varsa `parseSave()` (`store.ts:341-349`) `null` döndürür. `load()` (`store.ts:351-361`) ham veriyi **hiçbir yedek anahtara kopyalamadan** yeni oyun (`freshGame()`) döndürür. Ardından `World.ts:1343` her `0.33 sn` bir `bump()` çağırıp `dirty = true` yaptığı için **15 saniye içinde** (`store.ts:399`) veya sekme değiştirildiğinde/kapatıldığında (`store.ts:400-401`) `save()` mevcut bozuk/eski kaydın üzerine boş yeni oyunu yazarak veriyi kalıcı olarak yok eder.
  2. **Eski/ara sürüm kayıt reddi:** `parseSave` (`store.ts:345-346`) yalnızca `s.v === 2` veya `s.version === 1` kabul ediyor. `v: 1` kullanan veya `v` alanı eksik ama geçerli `coins`/`rod` içeren eski kayıtlar kurtarılmak yerine tamamen atılıyor.
  3. **Modül import anında korumasız `simulateAway`:** `store.ts:394` ES modül yükleme aşamasında (React `ErrorBoundary` henüz kurulmadan!) `simulateAway((Date.now() - G.seen) / 1000)` çalıştırır. Beklenmedik bir kayıt değeri `tick()` içinde istisna üretirse uygulama React mount aşamasına hiç ulaşamaz.
  4. **Modül import anında DOM/Canvas erişimi:** `models.ts:88-90`, üst seviye import sırasında (`Panels.tsx:16`, `World.ts:23`, `scenery.ts:4`, `village.ts:8`) `getTexture()` üzerinden `document.createElement('canvas').getContext('2d')!` ve `new Image()` çalıştırır; bu kodlar React hata sınırının dışında kalır.
- **Önerilen düzeltme (T4, T3):**
  - `load()` içinde `raw` verisi `parseSave(raw)` tarafından okunamazsa `localStorage.setItem('balikhane-kayit-yedek-' + Date.now(), raw)` (veya sabit bir yedek anahtar + zaman damgası, ör. `balikhane-kayit-bozuk-yedek`) ile **üzerine yazılmadan önce** yedekle.
  - `parseSave` içinde `v === 1` veya sürüm etiketi eksik ama v1/v2 alanları taşıyan eski kayıtları güvenli biçimde `migrateV1` / `fill(freshGame(...), s)` + `sanitizeGame` hattına al; `g.seen` değerini `Math.min(g.seen, Date.now())` ile sınırla.
  - `simulateAway` çağrısını `try/catch` ile koru; `models.ts:88-90` doku yüklemelerini tembel (lazy) hale getirmeyi veya `textures.ts` içinde güvenli fallback ile sarmayı değerlendir.

---

### K-6 · [P2 — Kesin Bulgu] `tsconfig.json` Kapsamındaki Eski Klasörler ve Eksik İkon Klasörü
- **Dosya:satır:**
  - `tsconfig.json:14` (`"include": ["src", "tools"]`, `exclude` tanımı yok)
  - `README.md:43` (`src/minigames/`, `src/art/` eski sürümlerden kalma)
  - `src/ui/Icon.tsx:3` (`../assets/icons/*.png` klasörü yok)
- **Neden:**
  - `src/minigames/` ve `src/art/` klasörleri diskte hâlâ mevcuttur. `tsconfig.json:14` tüm `src/` alt ağacını derleme kapsamına aldığından, bu iki klasördeki kullanılmayan eski dosyalar `npm run build` (`tsc --noEmit`) sırasında derlenir.
  - `Icon.tsx:3` var olmayan `src/assets/icons/` yolunu globladığı için bu dosya açılışı kırmasa da her zaman emojiye düşer (`src/assets/scene/README/` altında duran `icon_*.jpg` dosyaları yanlış yerdedir).
- **Önerilen düzeltme (T2, T3):**
  - `T2` sırasında `src/minigames/` ve `src/art/` klasörlerinin içeriğini kontrol et; kullanılmayan eski dosyalar `tsconfig.json` `exclude` içine alınmalı veya temizlenmelidir (kullanıcı/karar doğrultusunda aktif koddan bağımsız oldukları teyit edilerek).

---

### K-7 · [P2 — Kesin Bulgu] Three.js `0.187.0` `PCFSoftShadowMap` ve İkincil `WebGLRenderer`
- **Dosya:satır:**
  - `src/three/World.ts:165` (`this.renderer.shadowMap.type = THREE.PCFSoftShadowMap`)
  - `src/three/fishMesh.ts:160-185` (`fishThumb` içinde ikinci `new THREE.WebGLRenderer(...)`)
  - `package.json:16` (`"three": "^0.187.0"`)
- **Neden:**
  - Three.js `0.187.0` sürümünde `PCFSoftShadowMap` kullanımdan kaldırılma/uyarı davranışına sahiptir (`PCFShadowMap` tercih edilir).
  - `fishMesh.ts:160-185` küçük balık önizlemeleri için ayrı bir `WebGLRenderer` (2. WebGL bağlamı) oluşturur; ilk açılışta değil ancak temizleme/panel açıldığında çalışır ve düşük bağlam limitli tarayıcılarda/sürücülerde ana sahnenin WebGL bağlamını düşürme (`webglcontextlost`) riskini artırır; ayrıca WebGL başarısız olursa `fishThumb` içinde `try/catch` yoktur.
- **Önerilen düzeltme (T3, T5):**
  - `World.ts:165` için Three.js r187 ile uyumlu gölge haritası tipini (`THREE.PCFShadowMap` veya uyumlu ayar) kontrol et.
  - `fishThumb` içinde WebGL oluşturmayı `try/catch` ile koru (hata durumunda güvenli boş/2D fallback döndür).

---

## 3. Tahminler ve Ortam Bağımlı Riskler (`Tahmin / Doğrulama Gerekli`)

Aşağıdaki maddeler statik kod okumasından çıkarılan **yüksek olasılıklı riskler** olup, kabuk komutu veya gerçek tarayıcı/GPU çalıştırması yapılamadığı için **kesin bulgu olarak değil tahmin / doğrulama gereken madde** olarak işaretlenmiştir.

### T-1 · [P1 — Tahmin / Doğrulama Gerekli] `src/minigames/` ve `src/art/` Altındaki Eski Dosyaların `tsc --noEmit` Hataları
- **Dosya:satır:** `tsconfig.json:14`, `package.json:8` (`"build": "tsc --noEmit && vite build"`), `README.md:43`
- **Gözlem ve Tahmin:**
  - Aktif 24 `src/` dosyası ve `tools/denge-botu.ts` tek tek `tsconfig.json` (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`) ve `@types/three@0.187.0` tiplerine karşı incelendi; bu aktif dosyalarda statik bir TypeScript derleme hatası görülmedi.
  - **Ancak** `src/minigames/` ve `src/art/` dizinlerinin diskte var olduğu doğrulanmasına karşın, bu görevde kabuk komutu ve dizin listeleme aracı olmadığı için içlerindeki dosya adları okunamadı.
  - Eğer bu eski klasörlerde mevcut `src/` modüllerinden kaldırılmış sembollere veya uyumsuz Three.js API'lerine referans veren `.ts/.tsx` dosyaları varsa, `npm run build` ilk adım olan `tsc --noEmit` aşamasında doğrudan başarısız olur (`dist/index.html` üretilemez).
- **Önerilen doğrulama/düzeltme (T2):** `T2` görevinde ilk iş `npm run build` çalıştırılarak `tsc --noEmit` çıktısını görmek; hata eski artık klasörlerden geliyorsa bunları temizlemek/dışlamak, aktif dosyalardan gelen herhangi bir tip hatası çıkarsa `any`/`@ts-ignore` kullanmadan düzeltmek.

### T-2 · [P1 — Tahmin / Ortam Bağımlı] MSAA 4× + `THREE.HalfFloatType` RenderTarget Siyah Ekran Riski
- **Dosya:satır:** `src/three/World.ts:186-202`
- **Gözlem ve Tahmin:**
  - Varsayılan grafik ayarı `gfx = 1` (`src/game/state.ts:116`). Bu durumda `World.ts:186`:
    `new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType })`
    ve `UnrealBloomPass` (`HalfFloatType`) birlikte başlatılıyor.
  - WebGL2'de multisampled (`samples: 4`) `RGBA16F` (`HalfFloatType`) framebuffer desteği, sürücünün `EXT_color_buffer_float` / `EXT_color_buffer_half_float` ve MSAA float renderbuffer uzantılarını desteklemesine bağlıdır.
  - Desteklemeyen GPU/sürücülerde (eski Intel iGPU, sanal makine, SwiftShader/llvmpipe yazılım WebGL, bazı Linux/macOS/WebKit sürücüleri) framebuffer tamamlanamaz (`GL_FRAMEBUFFER_INCOMPLETE_ATTACHMENT`); istisna fırlatmadan **3D kanvas tamamen siyah/boş kalabilir** (yalnızca HTML arayüz görünür veya sahne hiç çizilmez).
- **Önerilen doğrulama/düzeltme (T3, T5):** `renderer.capabilities.isWebGL2` ve `renderer.extensions.has('EXT_color_buffer_float')` / `EXT_color_buffer_half_float` kontrolü yap; destek yoksa `UnsignedByteType` ve/veya `samples: 0` (veya `EffectComposer` başarısız olursa doğrudan `renderer.render(scene, camera)`) yedek yoluna düş.

### T-3 · [P2 — Tahmin / Ortam Bağımlı] WebGL2 Desteksiz / Donanım Hızlandırmasız Tarayıcı ve Bağlam Kaybı
- **Dosya:satır:** `src/three/World.ts:162`
- **Gözlem ve Tahmin:** Tarayıcıda donanım hızlandırma kapalıysa, GPU engelli listesinde (blocklist) ise veya WebGL2 bağlamı oluşturulamıyorsa `new THREE.WebGLRenderer(...)` senkron istisna fırlatır. K-2 ile birleştiğinde kullanıcı yalnızca boş `#0f2a3a` ekran görür.
- **Önerilen doğrulama/düzeltme (T5):** K-2'deki ön kontrol + `try/catch` + `webglcontextlost` yönetimi.

### T-4 · [P2 — Tahmin / Ortam Bağımlı] İlk Açılışta Uzun Senkron Donma (Ana İş Parçacığı Blokajı)
- **Dosya:satır:** `src/three/World.ts:172-206`, `src/three/scenery.ts:413-430`, `dist/index.html` (~11.4 MB)
- **Gözlem ve Tahmin:**
  - `dist/index.html` açılırken tarayıcı tek seferde ~11.4 MB satır içi JS+base64 metnini ayrıştırır (K-4 nedeniyle şişmiş).
  - Ardından `World` kurucusu tek kare içinde senkron olarak `PMREMGenerator.fromScene`, `makeHeightMap` (65k nokta), `makeTerrain` (~90k tepe), `makeWater` (~58k tepe) ve `makeGrass` (`gfx = 1` için 80k–120k, `gfx = 2` için 150k çimen bıçağı; reddetme örneklemesiyle 400k–750k döngü) çalıştırır.
  - Zayıf CPU/GPU'lu makinelerde bu durum birkaç saniyelik donmaya veya tarayıcının "Sayfa yanıt vermiyor" uyarısına neden olabilir ve kullanıcı oyunun "açılmadığını" düşünebilir.
- **Önerilen doğrulama/düzeltme (T3):** Önce K-4 ile gereksiz 12 base64 görseli çıkar; `makeGrass` örnek sayısını ve ilk açılış profilini kontrol et.

### T-5 · [P2 — Tahmin / Ortam Bağımlı] `file://` Altında `localStorage` Davranışı ve Vite ModulePreload Kalıntısı
- **Dosya:satır:** `src/game/store.ts:352-377`, `vite.config.ts:7`, `dist/index.html:7, 4542`
- **Gözlem ve Tahmin:**
  - `store.ts` `localStorage` çağrılarını `try/catch` içine aldığı için `SecurityError` açılışı çökertmez; ancak bazı tarayıcı profillerinde `file://` origin'i geçici/izole sayıldığından kayıtlar sekme kapanınca silinebilir.
  - `vite-plugin-singlefile` varsayılan ayarlarla satır içi `<script type="module" crossorigin>` içine Vite'ın modulepreload polyfill'ini bırakır. Modern tarayıcılarda satır içi modülde `crossorigin` ve kullanılmayan polyfill genelde sorun çıkarmasa da `viteSingleFile({ removeViteModuleLoader: true })` daha temiz çıktı verir.
- **Önerilen doğrulama/düzeltme (T3, T6):** `dist/index.html` dosyasını gerçek tarayıcıda `file://` üzerinden konsol açıkken test et; gerekirse `removeViteModuleLoader: true` seçeneğini değerlendir.

### T-6 · [Bilgi — Doğrulama Gerekli] Çalıştırılmamış Komut ve Paket Sürüm Eşleşmesi
- **Dosya:satır:** `package.json:12-26`, kurulu `node_modules` (`three@0.187.0`, `vite@5.4.21`, `vite-plugin-singlefile@2.3.4`, `typescript@5.9.3`, `react@18.3.1`)
- **Gözlem ve Tahmin:** Kurulu paket sürümleri birbiriyle uyumlu (`vite-plugin-singlefile@2.3.4` eş bağımlılığı `vite ^5.4.21` ile eşleşiyor). Ancak gerçek `npm run build`, `npm run dev` ve `npm run denge` çalıştırılmadığı için ortam/Node sürümüne bağlı ek bir engel olup olmadığı T2 aşamasında doğrulanmalıdır.

---

## 4. Üç Açılış Yolunun Ayrı Ayrı İncelenmesi

### 4.1 `npm run dev` (Vite Geliştirme Sunucusu)
- **Giriş yolu:** `package.json:7` (`vite`) → `vite.config.ts:6-9` → `index.html:10` → `src/main.tsx:1-5` → `src/App.tsx` → `World`
- **Ne çalışır:** Vite HTTP sunucusu (`http://localhost:5173`) `.tsx` ve `import.meta.glob` modüllerini anlık dönüştürür; `file://` CORS engeli yoktur. `vite-plugin-singlefile` `config` kancasında `base: './'` set etse de (`node_modules/vite-plugin-singlefile/dist/esm/index.js:56-79`), geliştirme sunucusunda `index.html` üzerinden modüller normal sunulur.
- **Bu yoldaki engeller ve riskler:**
  1. **K-1 (Kesin):** `src/three/textures.ts` 1×1 `CanvasTexture` → 1024×1024 `img.onload` geçişi WebGL2 `texStorage2D` (`GL_INVALID_VALUE`) hatası üretir; sahne dokuları GPU'ya doğru yüklenmez.
  2. **K-4 (Kesin):** `src/assets/scene/README/` altındaki `icon_stone.jpg` ve `icon_wood.jpg`, gerçek `stone_cobble_texture.jpg` ve `wood_planks.jpg` dokularının yerine yüklenir.
  3. **K-2 (Kesin):** WebGL/GPU/modül başlatma hatasında `ErrorBoundary` ve `try/catch` olmadığı için boş `#0f2a3a` ekran kalır.
  4. **K-5 (Kesin):** `localStorage` üzerinde bozuk/tanınmayan kayıt varsa yedeklenmeden ezilir; `simulateAway` modül import anında korumasız çalışır.
  5. **T-2 / T-3 / T-4 (Tahmin):** Uyumsuz GPU'da MSAA 4× + `HalfFloatType` siyah ekran veya ilk kare donması.
  6. **Not:** `npm run dev` komutu `tsc --noEmit` çalıştırmaz (esbuild kullanır); bu nedenle `T-1` kapsamındaki eski klasör TS hataları `npm run dev`'i engellemeyebilir ama `npm run build`'i kırar.

### 4.2 `dist/index.html` (Tek Dosyalık Üretim Çıktısı — `file://` ve `npm run preview`)
- **Giriş yolu:** `package.json:8` (`tsc --noEmit && vite build`) → `vite.config.ts:7-8` (`viteSingleFile()`, `assetsInlineLimit: 100_000_000`) → `dist/index.html` (4.547 satır, **~11.4+ MB**).
- **Mevcut dosya durumu (Kesin):**
  - `dist/index.html` şu an diskte mevcut ve güncel `src/` özelliklerini (`palette.ts`, `textures.ts`, `Icon.tsx`, yemler, kontratlar, inciler, ilk açılış rehberi, kontroller, hava durumu) içeriyor.
  - Tüm JS (satır 4542) ve CSS (satır 7) satır içi (`inline`) gömülmüş durumda; harici `<script src=...>` veya harici görsel isteği yok. Bu sayede `file://` üzerinde harici modül CORS engeline takılmadan çalışabilecek yapıdadır.
- **Bu yoldaki engeller ve riskler:**
  1. **K-1 (Kesin):** Inline `data:image/jpeg;base64,...` olsa dahi `img.onload` asenkron olduğundan, 1. karede 1×1 `texStorage2D` ayrılır ve 2. karede `GL_INVALID_VALUE` hatası oluşur.
  2. **K-4 (Kesin):** 17 adet JPEG (12'si kullanılmayan `README/` UI ikonu) tek `<script>` etiketine base64 olarak gömülü (~10.65 MB base64 → toplam ~11.4+ MB). Hem yavaş açılış/yüksek bellek tüketimi yaratır hem de `stone`/`pier` için yanlış ikon dokusu eşleştirir.
  3. **T-1 (Tahmin / Derleme Engeli):** Yeniden `npm run build` çalıştırıldığında, `src/minigames/` ve `src/art/` klasörleri `tsconfig.json` kapsamındaysa `tsc --noEmit` başarısız olup yeni `dist/index.html` üretimini engelleyebilir.
  4. **K-3 (Kesin):** `dist/` klasörü `.gitignore:2` içinde olduğundan yeni klonda hazır gelmez; kullanıcı önce `npm run build` çalıştırmalıdır.
  5. **K-2, K-5 (Kesin) ve T-2, T-3, T-4, T-5 (Tahmin):** Boş `#0f2a3a` hata ekranı eksikliği, bozuk kaydın yedeksiz ezilmesi, MSAA+`HalfFloatType` siyah ekran riski, `file://` `localStorage` davranış farkları.

### 4.3 `oyna.html` (Kök Dizindeki Tek-Dosya Çıktı)
- **Giriş yolu:** Kök dizinde bulunan `oyna.html` (4.542 satır, ~0.95–1 MB) dosyasının doğrudan `file://` ile açılması.
- **Mevcut dosya durumu (Kesin):**
  - **Tamamen eskimiş (stale) bir derlemedir.** `src/` kodundaki yeni modüllerin hiçbiri içinde yoktur: `palette.ts` yok, `textures.ts` yok, base64 sahne görselleri yok, `Icon.tsx` yok, yem/kontrat/inci/rehber/kontroller/hava durumu yok.
  - `vite.config.ts` ve `package.json` içinde `oyna.html` dosyasını güncelleyen **hiçbir betik veya kural yoktur** (`npm run build` yalnızca `dist/index.html` üretir).
  - `README.md` ve `TEST.md` içinde `oyna.html` hiç geçmez; kullanıcı proje kökünde gördüğü için çift tıkladığında hem eski/hatalı bir sürümle karşılaşır hem de `dist/index.html` ile aynı `balikhane-kayit-v2` anahtarını paylaştığından kayıt şemaları arasında sürüm uyuşmazlığı riski doğar.
- **Bu yoldaki engeller ve riskler:**
  1. **K-3 (Kesin):** Güncel oyun değil; eski sürümün bilinen hatalarını (`TEST.md` K-1/K-2/K-3/Y-1/Y-2/Y-4) taşır ve asla otomatik güncellenmez.
  2. **K-2 (Kesin) ve T-2 / T-3 (Tahmin):** Eski derlemede de `ErrorBoundary` / WebGL hata ekranı yoktur; WebGL veya MSAA+`HalfFloatType` başarısız olursa aynı şekilde boş `#0f2a3a` ekranda kalır.
  3. **Önerilen karar (T6):** `README.md`'de oyunun tek-dosya güncel çıktısının `dist/index.html` olduğu açıkça yazılmalı, `oyna.html`'nin eski derleme olduğu (veya `npm run build` çıktısı olmadığı) belirtilmelidir.

### 4.4 Ek Not: Kök `index.html` Dosyasının Doğrudan Çift Tıklanması (`file://`)
- **Dosya:satır:** `index.html:10` (`<script type="module" src="/src/main.tsx"></script>`)
- **Durum (Kesin):** Vite giriş şablonudur; doğrudan tarayıcıda `file://` ile açıldığında `/src/main.tsx` bulunamaz, CORS engeli oluşur ve tarayıcı `.tsx` çalıştıramaz. **Kesin olarak boş beyaz sayfa açılır.** Kullanıcıların "oyun açılmıyor" şikayetinin en yaygın pratik nedenlerinden biridir.

### 4.5 Açılış Yolları Karşılaştırma Tablosu

| Yol | Doğrudan Çift Tıklama (`file://`) | Güncel Kod mu? | Temel Kesin Engeller | Temel Tahmini Riskler |
| --- | --- | --- | --- | --- |
| **`npm run dev`** (`http://localhost:5173`) | Hayır (sunucu gerekir) | Evet | K-1 (`texStorage2D`), K-2 (hata ekranı yok), K-4 (yanlış doku), K-5 (kayıt/yan etki) | T-2 (MSAA+HalfFloat), T-3 (WebGL yok), T-4 (ilk kare yükü) |
| **`dist/index.html`** | Evet (tek dosya inline) | Evet (build sonrası) | K-1 (`texStorage2D`), K-2 (hata ekranı yok), K-3 (`.gitignore`), K-4 (~11.4 MB + yanlış doku), K-5 | T-1 (`tsc` eski klasörler), T-2, T-3, T-4, T-5 (`file://` storage) |
| **`oyna.html`** | Evet (tek dosya inline) | **Hayır (eski)** | K-3 (güncel değil, güncellenmiyor), K-2 (hata ekranı yok), eski buglar | T-2, T-3, T-5, şema sürüm çatışması |
| **Kök `index.html`** | **Hayır (boş sayfa)** | Şablon | K-3 (`/src/main.tsx` + `file://` CORS + `.tsx`) | — |

---

## 5. Açılış Çağrı Zinciri (`index.html` → İlk Kare)

1. `index.html:9-10` → `#root` div'i + `/src/main.tsx` (üretimde `dist/index.html:4542` satır içi bundle).
2. `src/main.tsx:1-5` → `./styles.css` (`#0f2a3a` arka plan), `./App` import edilir.
3. **Modül değerlendirme yan etkileri (React mount olmadan önce!):**
   - `src/game/store.ts:363` → `load()` (`localStorage` okuma, `parseSave`, **yedeksiz** `freshGame()` dönüşü).
   - `src/game/store.ts:394` → `simulateAway(...)` (**`try/catch` yok**, çevrimdışı simülasyon).
   - `src/game/store.ts:398-402` → 15 sn `setInterval`, `pagehide`, `visibilitychange` kayıt dinleyicileri.
   - `src/three/models.ts:88-90` → `getTexture('stone', 2, 2)`, `getTexture('roof', 4, 2)`, `getTexture('roof', 10, 3)` → `makeFlatFallback()` (1×1 canvas + `getContext('2d')!`) + `new Image()` asenkron yükleme (K-1 & K-4).
   - `src/App.tsx:15-21` → `hooks.toast`, `hooks.sfx`, `hooks.sell` bağlanır.
4. `src/main.tsx:5` → `createRoot(document.getElementById('root')!).render(<App />)`.
5. `src/App.tsx:34-39` → `useEffect` içinde `new World(canvas.current!, overlay.current!)` (**`try/catch` ve `ErrorBoundary` yok** — K-2).
6. `src/three/World.ts:159-206`:
   - `new THREE.WebGLRenderer(...)` (WebGL2 kontrolü yok — K-2, T-3).
   - `shadowMap.type = THREE.PCFSoftShadowMap` (K-7).
   - `overlay.getContext('2d')!` (K-2).
   - `PMREMGenerator` + `makeSky()` (T-4).
   - `WebGLRenderTarget(1, 1, { samples: gfx === 0 ? 0 : 4, type: THREE.HalfFloatType })` + `EffectComposer` + `UnrealBloomPass` + `OutputPass` (T-2).
   - `buildScenery(s, gfx)` → `terrain` / `pier` dokuları (`getTexture` — K-1, K-4) + `makeGrass` (T-4).
   - `new Village(s)` + `village.sync(g)`.
7. `World.ts:1331-1359` → 1. `requestAnimationFrame` karesi 1×1 `CanvasTexture` ile GPU'ya `texStorage2D(1, 1)` yazar; hemen ardından `img.onload` tetiklenip 1024×1024 görseli aynı değişmez dokuya `texSubImage2D` ile yazmaya çalışır → **WebGL2 `GL_INVALID_VALUE`** (K-1). Aynı döngü her `0.33 sn` bir `bump()` çağırarak bozuk kaydın 15 sn içinde ezilmesini tetikler (K-5).

---

## 6. `REPORT.md` ve `TEST.md` Tarihsel Durumunun Mevcut Kodla Karşılaştırması

- **`REPORT.md:11-17`:** Önceki otopilot turunda T4, T5, T17, T18 ve T6 görevleri `src/three/scenery.ts` üzerinde derleme hataları (`TS2304: Cannot find name 'COVE' / 'PALETTE' / 'THREE' / 'ROUGHNESS'`, `TS6133`, `TS1005`, `TS1434`, `TS7006`) verip başarısız olmuş; **T16** `scenery.ts` bütünlüğünü onarmış, **T19** ise *"değişiklik üretilmedi (hedef zaten sağlanıyor olabilir)"* sonucuyla kapanmıştır.
  - **Mevcut kodda doğrulanan durum:** Güncel `src/three/scenery.ts` (459 satır) T16 sonrası sağlam durumdadır; `REPORT.md`'de listelenen satır hatalarının hiçbiri mevcut `scenery.ts` dosyasında yoktur.
- **`TEST.md:1-141`:** Önceki test raporunda T13 sırasında `npm run build` komutunun hiç çalıştırılmadığı, denge botunun ise çalıştırıldığı not edilmiştir. Mevcut kodda `src/three/textures.ts` ve `src/three/palette.ts` eklenmiştir; ancak `textures.ts` içindeki K-1 (`texStorage2D`) ve K-4 (`README/` özyinelemeli globu) bu son görsel katmanla birlikte ortaya çıkmış yeni engellerdir.

---

## 7. Sonraki Görevler İçin Düzeltme Haritası (T2–T6)

- **T2 (TypeScript & build engelleri):** `npm run build` çalıştır → `T-1` / `K-6` kapsamında `src/minigames/` ve `src/art/` dosyalarının `tsc --noEmit` kırıp kırmadığını doğrula ve temizle/dışla; çıkabilecek tüm TS hatalarını `any`/`@ts-ignore` olmadan düzelt.
- **T3 (Açılış çalışma zamanı & doku/asset):**
  1. `K-1`: `src/three/textures.ts` içinde 1×1 `CanvasTexture` → `t.image = img` değişmez `texStorage2D` hatasını gider.
  2. `K-4`: `src/three/textures.ts` globundan `src/assets/scene/README/**` alt klasörünü çıkar; `stone` ve `pier` doğru sahne dokularını yüklesin, `dist/index.html` ~10 MB gereksiz base64 yükünden kurtulsun.
  3. `T-2`: `src/three/World.ts:186` MSAA 4× + `HalfFloatType` için WebGL uzantı kontrolü ve güvenli düşüş (`UnsignedByteType` / `samples: 0`) ekle.
  4. `K-7`: `PCFSoftShadowMap` uyarısını r187 uyumlu hale getir; `fishMesh.ts` ikincil WebGL bağlamını `try/catch` ile koru.
- **T4 (Eski veya bozuk kayıtla açılış):** `K-5` kapsamında `src/game/store.ts` içinde bozuk/okunamayan kaydı üzerine yazmadan ayrı bir yedek anahtara kopyala, `v: 1` / eksik sürüm alanı gibi eski kayıtları kurtar, `g.seen` gelecek tarihini sınırla, `simulateAway` çağrısını `try/catch` içine al.
- **T5 (Açılış başarısız olursa hata ekranı):** `K-2`, `T-3` kapsamında React `ErrorBoundary`, WebGL ön kontrolü, `new World(...)` etrafında `try/catch`, `webglcontextlost` dinleyicisi ve Türkçe açıklamalı hata ekranı ekle (başarılı açılışta hiçbir şey değişmesin).
- **T6 (`README.md` güncellemesi):** `K-3` kapsamında `npm run dev`, `npm run build` → `dist/index.html` çift tıklama, kök `index.html` uyarısı ve `oyna.html` durumunu gerçek duruma göre açıkça belgele.
