# Balıkhane — 3D Görsel Denetim Raporu (T1)

> **Kapsam ve Yöntem:** Bu rapor yalnızca kod ve görsel varlık incelemesidir; kaynak koda ve [DECISIONS.md](file:///home/arda/ardai-projects/balik-oyunu/DECISIONS.md) dosyasına dokunulmamış, yeni paket eklenmemiş ve hiçbir shell komutu çalıştırılmamıştır. Tüm bulgular [World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts), [scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts), [models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts), [village.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/village.ts), [fishMesh.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/fishMesh.ts), [textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts), [layout.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/layout.ts), [src/assets/scene/README.md](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/README.md) ve `src/assets/scene/` içindeki görsel dosyaların doğrudan incelenmesine dayanır.

---

## 1. Yönetici Özeti

`DECISIONS.md` hedefi **"3D, 1. ve 3. kişi, low-poly stil; grafik kalitesi yükseltilecek (Gemini assetleri)"** yönündedir. Kodda sağlam bir temel (`EffectComposer`, `ACESFilmicToneMapping`, özel su shader'ı, gün-gece döngüsü, 4 aktif Gemini sahne dokusu) kurulmuş olsa da, mevcut sahnenin "ucuz / prototip / çamurlu" görünmesine yol açan **en büyük görsel darbeler** şu 4 kökten kaynaklanmaktadır:

1. **Renk × Doku Çift Çarpımı (Double-Tinting Felaketi):** `terrain_grass.jpg`, `roof_tiles.jpg` ve `wood_planks.jpg` zaten tam doygunluklu renkli (albedo) görüntülerdir. Three.js bunları mevcut koyu/renkli `color` ve `vertexColors` değerleriyle çarptığı için:
   - Mavi çatılar (`oltaAtolyesi`, `tersane`, `kulube` varyantı) **mavi × turuncu = neredeyse simsiyah** oluyor,
   - Kumsallar, toprak yollar ve deniz tabanı **yeşil yoncalı çim dokusuyla** kaplanıyor,
   - Ahşap iskele direkleri ve kapılar **koyu kahve × kahve = yanık kömür** tonuna düşüyor.
2. **Yanlış Geometriye Yanlış Doku / Kırık Geometri:** Arnavut kaldırımı (`stone_cobble_texture.jpg`) doğal kayalara ve Müze sütunlarına sarılmış; `roof()` 45° döndürüldüğü için **Lonca sv 4 yan çatıları ve Oduncu Kampı sv 5 çatısı duvardan kopuk havada asılı**; `denizFeneri` sv 4 taş kaidesi kapıyı gömüyor; tüm evlerin arka/yan duvarları penceresiz kör kutu; tekneler yarım yumurta kabuğu formunda.
3. **Su, Işık ve Post-Processing Bozulmaları:** Su shader'ı `%86` kaba `dFdx/dFdy` üçgen normali kullandığından deniz buruşuk alüminyum folyo gibi parlıyor; PMREM ortam haritası gündüz mavisinde donuk kaldığından gece metalik yüzeyler gündüz mavisi yansıtıyor; gece ışık sayısı `12` ile kesildiği için Balıkhane, Pazar ve Deniz Feneri karanlıkta kalırken yanan 12 lamba `intensity = 22` ile patlıyor; karakter/tekne/vagonlar `receiveShadow = false` olduğu için çatı altında bile parlıyor.
4. **Düz Zemin ve Eksik/Kullanılmayan Assetler:** Ada içi tamamen `y = 0` bilardo masası düzlüğünde; `src/assets/scene/wood_planks_v2.jpg` diskte durmasına rağmen `textures.ts` glob kuralıyla dışlandığı için hiç kullanılmıyor; `wall` sıva dokusu eksik olduğu için 7 binanın duvarı düz plastik kalıyor.

Aşağıda önce `src/assets/scene/` doku envanteri (kullanılan, **kullanılmayan** ve eksik dosyalar), ardından **etki sırasına göre en çirkin duran 20 görsel sorun** (dosya, fonksiyon, satır, kök neden ve somut düzeltme ile) yer almaktadır.

---

## 2. `src/assets/scene/` Doku Envanteri ve Kullanılmayan Dokular

[textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts#L7-L29) içindeki `ASSET_URLS` glob tanımı ve `src/assets/scene/` dosyalarının doğrudan incelenmesi sonucunda tespit edilen durum:

| Dosya (`src/assets/scene/`) | Durum | `textures.ts` Eşleşmesi | Görsel İnceleme ve Teknik Not |
|---|---|---|---|
| **[wood_planks_v2.jpg](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/wood_planks_v2.jpg)** | **KULLANILMIYOR** | **Hariç tutuldu** (`textures.ts:10` → `'!../assets/scene/**/*_v[0-9]*.*'`) | Diskte hazır durmasına rağmen glob filtresi `_v2` ekini elediği için sahneye hiç yüklenmiyor. Oysa [src/assets/scene/README.md](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/README.md#L19) üretim kaydı olarak `wood_planks_v2_...` dosyasını referans veriyor ve görsel incelemede `wood_planks_v2.jpg` (6 geniş, temiz kalas satırı), aktif `wood_planks.jpg` (10 sıkışık dar kalas satırı) dosyasına göre çok daha okunaklı ve low-poly ölçeğe daha uygun. **Aksiyon:** `wood_planks_v2.jpg` ana `wood_planks.jpg` yerine geçirilmeli veya tek bir aktif dosya bırakılarak kullanılmayan kopya temizlenmelidir. |
| [terrain_grass.jpg](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/terrain_grass.jpg) | Aktif (`terrain`) | `textures.ts:24` | `scenery.ts:163`'te tüm 300×300 m araziye (`60×60`) bağlanıyor. Kendisi zaten doygun yeşil çim/yonca olduğu için yeşil vertex rengiyle çift çarpılıyor ve kumsal/yol/deniz tabanına da bulaşıyor (#1). |
| [wood_planks.jpg](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/wood_planks.jpg) | Aktif (`pier`) | `textures.ts:25` | `scenery.ts:231–233, 317` ve `models.ts` içinde 20+ noktada kullanılıyor. Çok dar 10 satır kalas içerdiği ve koyu kahve materyallerle çarpıldığı için hem kararık hem aşırı sıkışık görünüyor (#3). |
| [stone_cobble_texture.jpg](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/stone_cobble_texture.jpg) | Aktif (`stone`) | `textures.ts:28` | Kaldırım taşı deseni; temel/kuyu dışında yanlışlıkla doğal kayalara (`rockMat`) ve Müze sütunlarına (`muze`) da uygulanıyor (#6). |
| [roof_tiles.jpg](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/roof_tiles.jpg) | Aktif (`roof`) | `textures.ts:27` | Doygun kırmızı-turuncu kiremit dokusu; mavi/yeşil/mor vertex renkli çatılarla çarpılınca renkleri siyaha/çamura eziyor (#2). |
| *`wall_plaster.jpg` / `wall-plaster.jpg`* | **Eksik** (`wall`) | `textures.ts:26, 135–137` (`undefined` dönüyor) | `models.ts` içinde 7 binada 12 duvar yüzeyinde `getTextureIfAvailable('wall', ...)` çağrılıyor; dosya olmadığı için tüm sıva duvarlar dokusuz düz kutu kalıyor (#5). |

> **Ek Belge Tutarsızlıkları:**
> - [src/assets/scene/README.md](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/README.md#L13-L28) dosya adlarını tireli (`terrain-grass.jpg`, `wood-planks.jpg`, `stone-cobble.jpg`, `roof-tiles.jpg`) gösterirken gerçek dosyalar alt çizgilidir ve `wood_planks_v2.jpg` hiç belgelenmemiştir.
> - Kök [README.md](file:///home/arda/ardai-projects/balik-oyunu/README.md#L42) hâlâ *"Model, doku ve ses dosyası yok; hepsi kodla üretilir"* ifadesini taşır.
> - Not: Komut çalıştırma kısıtı gereği `src/assets/scene/` klasörü dosya okumaları, `textures.ts`, `src/assets/scene/README.md` ve `analiz/gemini-assetler.md` üzerinden doğrulanmıştır.

---

## 3. Etki Sırasına Göre En Çirkin Duran 20 Görsel Sorun

Sıralama **1 (ekranın en geniş alanını bozan en ağır görsel hata) → 20 (ikincil cila ve malzeme/performans kusuru)** düzenindedir.

### 1. Arazi Dokusu × Vertex Color Çift Çarpımı: Yeşil Yoncalı Kumsallar, Çamurlu Çimen ve 5 m Izgara Tekrarı
- **Etki:** Kritik (tüm adanın zemini — kameranın her karesinde ekranın %40–60'ı)
- **Dosya / Fonksiyon:** [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L137-L166) → `makeTerrain()`; [src/assets/scene/terrain_grass.jpg](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/terrain_grass.jpg)
- **Görsel Sorun:** `makeTerrain()` çim (`0x5fa648`–`0x8fcf63`), kum (`0xf2e0b2`), toprak yol (`0xd9bf8a`), çamur (`0x8a7a52`), taş (`0x9aa0a4`) ve deniz tabanı (`0x4f97a3`) renklerini `vertexColors` ile boyadıktan sonra tüm 300×300 m düzleme tek bir `map: getTexture('terrain', 60, 60)` bağlıyor (`L163`). Three.js `vertexColor × map` çarptığı için:
  1. Doygun yeşil `terrain_grass.jpg` × doygun yeşil vertex rengi = **koyu bataklık/zeytin yeşili** (lineer uzayda `0.38 × 0.38 ≈ 0.14`).
  2. Kumsal, toprak yollar, taşlık ve su altı kum tabanı bile **yonca yapraklı ve çim tutamlı yeşil dokuyla** kaplanıyor.
  3. `60×60` tekrar (`5 m × 5 m` karo) düz arazide göze batan düzenli ızgara tekrarı oluşturuyor.
- **Somut Düzeltme:**
  - `makeTerrain()` içinde her verteks için ek bir `aSplat` (`vec4`: çim, kum/yol, taş, ıslak taban ağırlıkları) veya `onBeforeCompile` enjeksiyonu ekle: `terrain_grass.jpg` yalnızca çim maskesi üzerinde tam ağırlıkla uygulansın; kum/yol/çamur/deniz tabanında `terrain` dokusu yerine yumuşak prosedürel ince kum/toprak tanesi (`noise`) veya `stone` dokusu harmanlansın.
  - Çim bölgesinde vertex rengini nötr açık tona (`0xdde8d2`–`0xffffff`, hafif sıcak/soğuk ton kaymasıyla) çekerek `terrain_grass.jpg`'nin gerçek el boyaması yeşili ezilmesin.
  - `onBeforeCompile` içinde iki farklı ölçekli/döndürülmüş UV örneğini (`uv` + `uv * 0.37` döndürülmüş) harmanlayarak 5 m karo tekrarını kır.

---

### 2. Kiremit Çatı Dokusu (`roof_tiles.jpg`) × Renkli Vertex Gradient Çarpımı: Mavi/Yeşil Çatılar Simsiyaha Dönüyor
- **Etki:** Kritik (köyün ana silueti olan tüm binaların çatıları)
- **Dosya / Fonksiyon:** [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L89) → `roofMat`, [models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L461-L465) → `roof()`, [models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L522-L715) → `makeBuilding()`; [src/assets/scene/roof_tiles.jpg](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/roof_tiles.jpg)
- **Görsel Sorun:** `roof_tiles.jpg` zaten yoğun kırmızı-turuncu pişmiş toprak rengindedir (`R` yüksek, `G/B` çok düşük). `roofMat` bu dokuyu `vertexColors: true` ile çarptığından:
  - **Mavi çatılar** (`oltaAtolyesi` `0x2f6585`–`0x4f93b5`, `kulube` varyant 1, `tersane` `0x2f5f7a`, `oltaAtolyesi` tentesi `L532`): lineer mavi × lineer turuncu = **`~0.015` → neredeyse simsiyah/kömür!**
  - **Yeşil ve mor çatılar** (`oduncuKampi`, `kulube` varyant 2 & 4): kirli çamur kahverengisine dönüyor.
  - **Kırmızı çatılar** (`lonca`, `kulube` 0, kuyu): kırmızı × kırmızı = aşırı karanlık bordo.
  - Ek olarak `roof()` içindeki `ConeGeometry(r, h, 4)` (`L462`) silindirik UV kullandığı için kiremit sütunları tepe noktasında yamularak sivri çizgilere büzüşüyor; saçak/alın tahtası olmadığı için çatılar duvar kutusunun üstüne yapıştırılmış sivri kâğıt şapka gibi duruyor.
- **Somut Düzeltme:**
  - `textures.ts` içinde `roof` (veya `getNeutralTexture('roof')`) yüklenirken bir kez offscreen canvas ile **yüksek parlaklıklı nötr gri tonlama** (`lum = 0.299R + 0.587G + 0.114B`, ortalama parlaklık `~0.85`'e normalize edilmiş) üret; böylece `roofMat` mavi, yeşil, mor, arduvaz ve kiremit renklerinin hepsini canlı ve temiz taşısın (yalnızca doğal kiremit rengi istenen binalarda orijinal renkli harita `color: 0xffffff` ile kullanılabilir).
  - `roof()` geometrisinde `ConeGeometry` yerine her üçgen yüzeyin düzlemsel/eğime paralel UV'ye sahip olduğu özel bir kırma veya beşik çatı + çıkıntılı ahşap saçak/mahya kirişi üret.

---

### 3. Ahşap Kalas Dokusu (`wood_planks.jpg`) Kömürleşmesi, Yanlış UV Sıkışması ve Kullanılmayan `wood_planks_v2.jpg`
- **Etki:** Kritik (oyuncunun en çok durduğu iskeleler, tezgâhlar, kasalar, Balıkhane, Pazar, kapılar)
- **Dosya / Fonksiyon:** [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L227-L256) → `makePier()`, [models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L200,L357-L383,L475,L583-L706) → `makeBench()`, `makeCrate()`, `house()`, `makeBuilding()`; [src/three/textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts#L10)
- **Görsel Sorun:**
  1. `wood_planks.jpg` zaten orta-koyu kahverengidir; `makePier` (`0x6a4527`–`0xbb8650`), `house` kapıları (`0x7a5230`), `denizFeneri`/`muze` kapıları (`0x4a3320`) ve `balikhane` direkleri (`0x6a4527`) bunu tekrar koyu kahveyle çarparak **yanık siyaha yakın ahşap** üretiyor.
  2. `makePier()` (`scenery.ts:236`) her tekil `0.44 m` genişliğindeki kalasa `getTexture('pier', 2, 1)` veriyor; `wood_planks.jpg` içinde zaten 10 yatay tahta sırası olduğundan **tek bir 44 cm kalasta 20 minyatür çivili tahta sıkışıyor!**
  3. Yuvarlak dikey kazıklara (`scenery.ts:243`, `models.ts:693`) yatay çivili kalas dokusu sarılmış; `makeCharacter` içindeki minik sepete (`creel`, `models.ts:200`) de kalas dokusu basılmış.
  4. Daha geniş ve temiz olan [wood_planks_v2.jpg](file:///home/arda/ardai-projects/balik-oyunu/src/assets/scene/wood_planks_v2.jpg) ise `textures.ts:10` nedeniyle hiç kullanılmıyor.
- **Somut Düzeltme:**
  - Daha temiz olan `wood_planks_v2.jpg`'yi aktif `wood_planks.jpg` yap (eski sıkışık kopyayı kaldır).
  - `pier` dokusu bağlanan tüm ahşap yüzeylerde materyal `color` değerini açık sıcak beyaza/kreme (`0xe8dcc8`–`0xffffff`; koyu ahşap için en fazla `0xb8a28c`) çek.
  - İskele döşemesinde her kalasa 10 satır doku basmak yerine tekil kalaslarda `repeatY = 0.16` (veya tek parça iskele tabanı + kenar pervazları) kullan; yuvarlak direk/kazıklarda çivili yatay kalas yerine dikey lifli sade ahşap/kabuk dokusu kullan.

---

### 4. Su Shader'ının `%86` Kaba Üçgen Normali ("Buruşuk Folyo" Denizi) + Gece Parlayan Sabit Deniz Tabanı Diski
- **Etki:** Kritik (oyunun adı "Balıkhane"; ekranın yarısı sürekli deniz ve göl)
- **Dosya / Fonksiyon:** [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L53-L134) → `makeWater()`, `makeHeightMap()`, [scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L283) → `buildScenery()`; [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L1126-L1139) → `updateEnv()`
- **Görsel Sorun:**
  1. `makeWater()` satır `L81–83`: `vec3 n = normalize(mix(flatN, smoothN, 0.14));` — normallerin **%86'sı** `dFdx/dFdy` düz üçgen normalinden geliyor. Düzenli kare ızgara tek köşegenden bölündüğü ve `warp()` (`L108`) uzakta üçgenleri 15–30 m'ye esnettiği için deniz **testereli çapraz metalik/folyo üçgenleri** gibi görünüyor; güneş parlaması (`pow(..., 180.0) * 2.4`) uzakta dev üçgenler halinde yanıp sönüyor.
  2. `scenery.ts:283`: `CircleGeometry(1000, 40)` üzerine konan sabit `MeshBasicMaterial({ color: 0x1c6f96 })` deniz tabanı gece, günbatımı veya fırtınada hiç kararmıyor; su şeffaflığı (`alpha = 0.96`) ve sahne sisi (`70–300`) ile su shader sisi (`90–420`) uyuşmadığı için gece/siste su altından sabit parlak turkuaz sızıyor ve `±150 m` arazi sınırında keskin renk basamağı oluşuyor.
  3. `foamCol` (`scenery.ts:98`) lineer HDR hedefe `0.96` yazıldığı için kıyı köpüğü bloom'u tetikleyecek kadar yapay parlıyor; `makeHeightMap()` `256×256` (`1.17 m/piksel`) olduğu için göl/koy kıyı köpüğü kaba kareli/basamaklı görünüyor.
- **Somut Düzeltme:**
  - `makeWater()` içinde `mix(flatN, smoothN, 0.14)` yerine yumuşak çok katmanlı dalga normali (`mix(flatN, smoothN, 0.82)` veya çift yönlü akışkan normal gürültüsü + hafif stilize ton bandı) kullan; uzak mesafede (`distance > 120`) `flatN` etkisini tamamen `0`'a indir.
  - `waterU.fogNear` / `fogFar` değerlerini `scene.fog.near` / `far` ile eşitle; `depth > 2.0` sonrasında `alpha = 1.0` yap ve sabit `MeshBasicMaterial(0x1c6f96)` diskin rengini `updateEnv()` içinde `deep` rengine bağla (veya kaldır).
  - `foamCol` parlaklığını lineer uzaya uygun `0.72` civarına çek, `makeHeightMap()` çözünürlüğünü `512×512`'ye çıkar.

---

### 5. Bina Geometri Hataları: Havada 45° Kayık Çatılar (`Lonca`/`Oduncu`), Kör Arka Duvarlar, Gömülü Kapı ve Eksik `wall` Dokusu
- **Etki:** Kritik (köy geliştikçe en büyük ödül olan binalar bozuk/bitmemiş görünüyor)
- **Dosya / Fonksiyon:** [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L461-L487) → `roof()`, `house()`, [models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L574,L610,L645-L660) → `makeBuilding()`; [src/three/textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts#L135-L137) → `getTextureIfAvailable()`
- **Görsel Sorun:**
  1. **Havada kayık çatılar (doğrudan matematik hatası):** `roof()` (`L463`) çatıya `m.rotation.y = Math.PI / 4` (45°) uygular. Ancak `lonca` sv 4 (`L574`) `.translateX(s * 3.8).translateZ(-0.2)` ve `oduncuKampi` sv 5 (`L610`) `.translateZ(-0.3)` çağırır. `Object3D.translateX/Z` **yerel döndürülmüş eksende** hareket ettiği için Lonca'nın iki yan kanat çatısı duvarlarından 45° çapraz kayıp havada asılı duruyor!
  2. **Deniz Feneri kapısı gömülü:** `denizFeneri` sv 4'te (`L651`) eklenen taş kaide (`r = 1.65`) `L648`'deki kapının (`z = 1.36`) önünden geçerek kapının alt yarısını tamamen taşa gömüyor.
  3. **Müze alınlığı:** `muze` (`L657–658`) alınlık olarak 3 kenarlı koni (`CylinderGeometry(0.01, 3.6, 1.3, 3, 1)`) kullanıyor; arkada boşluklu yamuk bir üçgen piramit oluşturuyor.
  4. **Kör kutu duvarlar ve eksik `wall` dokusu:** `house()` (`L476–485`) pencereleri **yalnızca `+Z` ön cepheye** koyuyor; sol, sağ ve arka duvarlar tamamen boş. Üstelik `src/assets/scene/wall_plaster.jpg` dosyası olmadığı için 7 binanın 12 sıva duvarı (`getTextureIfAvailable('wall')`) tamamen düz mat plastik kalırken kapı/temel/çatı dokulu olduğundan sert stil kopukluğu oluşuyor.
- **Somut Düzeltme:**
  - `models.ts:574` ve `L610`'da `.translateX/Z` yerine doğrudan dünya/grup konumu (`r.position.x += ...; r.position.z += ...`) kullan.
  - `denizFeneri` kapısını `z = lv >= 4 ? 1.62 : 1.36` yap; `muze` alınlığını üçgen kesitli gerçek `ExtrudeGeometry` prizmasıyla değiştir.
  - `house()` içine yan (`±X`) ve arka (`-Z`) cephe pencereleri, köşe ahşap dikmeleri (timber framing) ve duvar üstü saçak frizi ekle; açık nötr krem `src/assets/scene/wall_plaster.jpg` (veya üretilene kadar ince sıva prosedürel normal/roughness dokusu) bağla ve `house()` duvar UV tekrarını `(w, h)` boyutuna orantıla.

---

### 6. Arnavut Kaldırımı Dokusunun (`stone_cobble_texture.jpg`) Doğal Kayalara ve Müze Sütunlarına Sarılması
- **Etki:** Kritik (kıyı kayalıkları, Taşlık, Kayalık Koy ve Müze yapay görünüyor)
- **Dosya / Fonksiyon:** [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L88,L122-L132,L654-L660) → `rockMat`, `makeRock()`, `makeBuilding('muze')`; [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L341,L384)
- **Görsel Sorun:** `stone_cobble_texture.jpg` düzenli harç çizgili **kaldırım taşı döşemesi** görüntüsüdür.
  - `rockMat` (`models.ts:88`) bu dokuyu tüm doğal ada kayalarına, koy falezlerine ve Taşlık düğümlerine sarıyor (`IcosahedronGeometry` kutup UV büzüşmesiyle birlikte). Sonuçta doğal deniz kayaları **harçlı sokak kaldırımından yapılmış toplar** gibi duruyor ve koyu gri vertex rengiyle çarpılıp fazla kararıyor.
  - `muze` (`models.ts:656–657`) klasik mermer sütunlarına ve alınlığına da kaldırım taşı dokusu sarılmış.
  - `house()` (`L469`) `0.4 m` yüksekliğindeki ince temel bandına `(3, 1)` tekrar verildiği için kaldırım taşları yatayda yassılaşıp eziliyor.
- **Somut Düzeltme:**
  - `rockMat`'tan `stone` haritasını kaldır; doğal kayalar için keskin yüzeyli (`flatShading: true`) dikey + yosunlu (üst yüzeylerde hafif yeşilimsi/açık, dipte koyu nemli) vertex renk gradyanı ve hafif yüksek `roughness` (veya ileride ayrı bir `rock_cliff` dokusu) kullan.
  - `muze` sütun ve alınlığında `stone` yerine açık mermer/sıva görünümü + sütun kaidesi/başlığı (`BoxGeometry` + `CylinderGeometry` bilezik) ekle.
  - `stone_cobble_texture.jpg` yalnızca taş temellerde, kuyuda, meydan/pazar döşemesinde ve oranlı UV (`repeatY = h / 1.2`, `color: 0xd8dcd8`) ile kullanılsın.

---

### 7. Tamamen Dümdüz Bilardo Masası Ada (`groundH = 0`), Sapsız Uçan Çiçekler ve Uyumsuz `MeshLambertMaterial` Çimenler
- **Etki:** Yüksek (tüm adada derinlik, siluet ve kompozisyon eksikliği)
- **Dosya / Fonksiyon:** [src/three/layout.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/layout.ts#L27-L36) → `groundH()`; [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L148-L149,L178-L225) → `makeTerrain()`, `makeGrass()`
- **Görsel Sorun:**
  1. `groundH()` karadaki her noktada (`r < edge`, göl/koy dışı) **tam `0`** döndürür; ada içi tamamen dümdüz bir tepsidir. Kayalık Koy, Deniz Feneri burnu, Koru veya Taşlık arasında hiçbir topoğrafik yükselti farkı yoktur.
  2. `makeGrass()` (`scenery.ts:199`) tüm çimenleri `y = 0` düzlemine çakar (`groundH` okumadan), çiçekler ise (`L209–215`) **hiç sapı/yaprağı olmayan**, yerden `20–28 cm` yukarıda havada asılı duran renkli toplardır (`IcosahedronGeometry(0.07, 1)`).
  3. Çimenler `MeshLambertMaterial` (`L183`, sabit `(0,1,0)` normali) kullanırken altındaki zemin PBR `MeshStandardMaterial`'dır; günbatımı, gece ve kapalı havada çimenlerle zemin arasındaki parlaklık ve renk tonu kopar.
- **Somut Düzeltme:**
  - Köy meydanı/yollar/bina yuvaları düz kalacak şekilde `groundH()` içine ada çevresinde, Koru'da, Taşlık'ta ve Deniz Feneri burnunda yumuşak tepeler (`0.5–3.2 m`) ekle (`SLOTS`/`PATHS` maskesiyle bina altlarını `0`'da düz tutarak) ve `World.ts` yürüyüş yüksekliğini `groundH(x, z)` ile hizala.
  - Çiçeklere ince yeşil sap + yıldız/taç yaprak geometrisi ekle; çimen ve çiçekleri `groundH(x, z)` yüksekliğine yerleştir.
  - Çimen materyalini `MeshStandardMaterial` (veya zemin ışığıyla uyumlu kademeli kök-uç vertex renkli/AO gölgeli shader: dipte koyu yeşil `0.55×`, uçta aydınlık `1.15×`) yaparak zemine doğal oturt.

---

### 8. Dondurulmuş Gündüz PMREM Ortam Haritası + Ton Eşleme Öncesi HDR Satürasyon/Vinyet + Gündüz Bloom Patlaması
- **Etki:** Yüksek (özellikle günbatımı, gece ve parlak gündüz sahnelerinde genel görüntü kalitesi)
- **Dosya / Fonksiyon:** [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L165-L201) → `constructor()`, [World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L1145-L1160) → `updateEnv()`
- **Görsel Sorun:**
  1. `World.ts:171–175` `s.environment` küp haritasını açılışta **gündüz mavi gökyüzünden bir kez** üretip `pm.dispose()` ile kapatıyor. Gece (`D = 0`) bile `scene.environmentIntensity = 0.28` (`L1155`) kaldığından tüm metalik/parlak yüzeyler (balıklar, oltalar, vagonlar, makineler) **gece yarısı parlak gündüz gökyüzü mavisi** yansıtıyor.
  2. `World.ts:188–201` sıralaması: `UnrealBloomPass(threshold = 1.0)` → satürasyon (`1.14`) + ağır vinyet (`0.55`) `ShaderPass` → `OutputPass` (ACES + sRGB). `sun.intensity = 3.1` + `hemi` + `env` yüzünden beyaz duvarlar, bulutlar, kum ve su köpüğü lineer `1.0`'ı aşıp **gündüz ortasında puslu bloom** yapıyor; ayrıca `OutputPass` öncesi lineer HDR uzayda satürasyon artırmak doygun renklerde kanal kırpmasına yol açıyor; `0.55` vinyet köşeleri %27 karartıp sıcak köy hissini boğuyor.
- **Somut Düzeltme:**
  - Başlangıçta 3 hafif PMREM ortamı (gündüz, günbatımı, gece) pişirip `updateEnv()` içinde `D`/`twilight`'a göre geçiş yap (veya gece `environmentIntensity`'yi `0.06`'ya indir).
  - Satürasyon/vinyet geçişini `OutputPass` sonrasına al, vinyet gücünü `0.55` → `0.18`–`0.24`'e düşür.
  - `sun.intensity`'yi `3.1` → `2.3` seviyesine dengeli çek, `UnrealBloomPass` eşiğini `1.0` → `1.25` yap, gündüz bloom gücünü `0.14` ile sınırla ki yalnızca gerçek emisyonlu fenerler/altın ışıltılar parlasın.

---

### 9. Dar Gölge Frustumu (`±38 m`), Gölge Titremesi (Shadow Swimming) ve Karakter/Tekne/Vagonların Gölge Almaması
- **Etki:** Yüksek (yürürken sürekli dikkat dağıtan görsel titreşim ve "yapıştırılmış" karakter hissi)
- **Dosya / Fonksiyon:** [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L178-L183,L1150-L1154) → `constructor()`, `updateEnv()`; [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L275,L353,L419,L428) → `makeCharacter()`, `makeBoat()`, `makeCart()`, `makeWheelbarrow()`
- **Görsel Sorun:**
  1. Gölge kamerası `±38 m` (`76×76 m`), oysa ada `~130 m` çapında; oyuncu yürüdükçe uzaktaki binaların ve ağaçların gölgeleri aniden belirip kayboluyor.
  2. `this.sun.target.position.copy(focus)` (`World.ts:1151`) her karede kesirli oyuncu konumunu izliyor ve gölge haritası texel ızgarasına hizalanmıyor → hareket ettikçe **tüm gölge kenarları tırtıklı biçimde dalgalanıyor (shadow swimming)**.
  3. `makeCharacter` (`L275`), `makeBoat` (`L353`), `makeCart` (`L419`) ve `makeWheelbarrow` (`L428`) `shadows(group, true, false)` ile `receiveShadow = false` ayarlıyor → oyuncu ve NPC'ler Balıkhane çatısının veya ağaç gölgelerinin altına girince **güneş duvar/çatıdan geçiyormuş gibi parlak kalıyor** ve sahneden kopuk duruyor.
- **Somut Düzeltme:**
  - `sun.target` ve `sun.position` koordinatlarını ışık uzayında `texelSize = (2 * frustumHalf) / mapSize` katlarına yuvarla (texel snapping).
  - Yüksek grafikte gölge frustumunu `±54 m`'ye genişlet (`normalBias: 0.045`, `bias: -0.0004`).
  - Karakter, tekne, vagon ve el arabasında `shadows(group, true, true)` ile gölge almayı aç.

---

### 10. Gece Aydınlatma Dengesizliği: 12 Işık Sınırı Yüzünden Balıkhane, Pazar ve Deniz Feneri Karanlık; Yanan Lambalar Aşırı Patlıyor
- **Etki:** Yüksek (gece döngüsünün tamamında oynanabilirlik ve atmosfer)
- **Dosya / Fonksiyon:** [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L298-L300,L311-L315) → `buildScenery()`; [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L1157-L1160) → `updateEnv()`; [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L641-L652) → `makeBuilding('denizFeneri')`
- **Görsel Sorun:**
  1. Sahnedeki 3 iskele feneri + 13 sokak lambası = 16 fenerden yalnızca ilk 12'sine `PointLight` veriliyor (`if (lights.length < 12)`, `scenery.ts:314`). Son 4 sokak lambası ile **Balıkhane**, **Pazar**, **Bıçakçı ocağı** ve **Deniz Feneri** üzerindeki fenerlerin **hiç gerçek ışığı yok!** Gece balık soyarken tezgâhlar ve pazar karanlıkta kalıyor.
  2. Deniz Feneri (`denizFeneri`) sadece sabit sarı bir silindir; dönen fener hüzmesi (`SpotLight` / yarı saydam ışık konisi) yok.
  3. Yanan 12 `PointLight`'a gece `intensity = 22` (`World.ts:1159`) verildiği için direk dipleri bembeyaz/sapsarı patlıyor ve `glowMats` (`emissiveIntensity = 2.8`) + `bloom = 0.50` ile küçük pencereler bulanık sarı lekelere dönüşüyor.
- **Somut Düzeltme:**
  - Sabit 12 ışık yerine tüm fener konumlarını (iskeleler, sokak lambaları, Balıkhane, Pazar, Bıçakçı ocağı, Lonca) bir aday listesinde tutup kameraya/oyuncuya en yakın **8–10 `PointLight`'ı dinamik olarak** ata; yoğunluğu `22` → `7–10` ve `distance` → `18` olarak yumuşat.
  - `denizFeneri` tepesine gece dönen yarı saydam additive konik ışık hüzmesi (`ConeGeometry` + yumuşak kenarlı shader/gradient) ekle.
  - Gece `glowMats` üst sınırını `2.8` → `1.6`, gece bloom gücünü `0.50` → `0.28` olarak dengele.

---

### 11. Tekne Modelleri Yarım Küre Kase Gibi Duruyor, Su İzi Yok ve 3.–4. Kademe Kabinde Oyuncu Kabine Gömülüyor
- **Etki:** Yüksek (oyunun geç safhası — Açık Deniz ve Derin Çukur deneyiminin ana unsuru)
- **Dosya / Fonksiyon:** [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L327-L354) → `makeBoat()`; [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L825-L872) → `updateBoat()`
- **Görsel Sorun:**
  1. `makeBoat()` gövde olarak `SphereGeometry(..., Math.PI/2, Math.PI/2)` (düz yarım elipsoit çanak) + yuvarlak `CircleGeometry` güverte + `TorusGeometry` kenar kullanıyor. Sivri pruva, düz kıç aynası, omurga, ahşap kaplama, dümen/tente, halat veya kürek yok — tekne su üstünde yüzen yarım yumurta kabuğu gibi görünüyor.
  2. `World.ts:869–871`: Tekne `1.25×` ölçekle `wy + 0.72`'ye konuyor (gövde tabanı neredeyse su yüzeyini sıyırıyor), oyuncu ise `wy + 0.5`'te ve `-0.6 m` arkada duruyor → **3. ve 4. kademe teknelerde (`models.ts:345`) oyuncu doğrudan kabin kutusunun içine gömülüyor!**
  3. Tekne hızla giderken su üzerinde hiçbir V-şekilli dümen suyu (wake), pruva köpüğü veya motor sıçraması yok.
- **Somut Düzeltme:**
  - `makeBoat()` gövdesini `ExtrudeGeometry` veya kesitli `BufferGeometry` ile gerçek sivri burunlu, düz kıç aynalı, kademeli (Sandal → Takı → Kaptan Köşklü Tekne → Vinçli Trol) ahşap/boyalı tekne gövdesine çevir; güverteye `wood_planks` (açık ton), yanlara küpeşte, halat babaları, dümen ve kasa ekle.
  - Oyuncu konumunu gövde kademesine göre açık güverte/dümen arkasına (`z` ve `y` ofseti) yerleştir, tekneyi su hattına (`wy + 0.35..0.45`) doğal oturt.
  - `updateBoat()` içine tekne hızına bağlı 2–3 yarı saydam genişleyen V-wake şeridi ve pruva köpük parçacıkları ekle.

---

### 12. Karakter/NPC Oran, Ayrık Kol, Çıkık Yanak ve Şapka Geometrisi Hataları (7 Şapkanın Tamamı Aynı Hasır Şapka)
- **Etki:** Yüksek (3. şahısta ekranın ortasında sürekli görünen oyuncu ve tüm köy NPC'leri)
- **Dosya / Fonksiyon:** [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L166-L277) → `makeCharacter()`; [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L932) → `updatePlayer()`; [src/three/village.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/village.ts#L188-L215) → `sync()`
- **Görsel Sorun:**
  1. **Ayrık omuz ve eksik boyun/saç:** `torso` yarıçapı `0.27`, kollar `x = ±0.37`'de (`r = 0.085`) olduğu için omuzda görünür boşluk var; baş (`r = 0.30`) boyunsuz ve tamamen kel.
  2. **Yanak ve önlük bozukluğu:** Yanaklar (`L235`) kafadan dışarı fırlayan yarı saydam pembe küreler; `apron` (`L196`) düz dikdörtgen levha olduğundan yuvarlak gövde ve kemerle Z-fighting/iç içe geçme yapıyor.
  3. **Kırık şapka özelleştirmesi (`World.ts:932`):** Oyunda 7 farklı şapka (`hasir`, `kaptan`, `bere`, `yagmurluk`, `kovboy`, `korsan`, `tac`) olmasına rağmen `World.ts:932` yalnızca renk değiştiriyor — "Balıkçı Tacı", "Korsan Şapkası" ve "Yün Bere" bile **boyanmış hasır şapka** olarak görünüyor!
  4. **NPC görsel eksikleri (`village.ts:188–215`):** İskeledeki balıkçı NPC'ler oltalarını sallıyor ama **misina ve şamandıra yok**; el arabasız hamal elinde dokusuz düz kahverengi küp taşıyor (`L213`).
- **Somut Düzeltme:**
  - `makeCharacter()` içine kısa boyun silindiri, omuz küre bağlantıları (kol `x = ±0.31`), arka saç/ense detayı ekle; çıkık küre yanakları yüz yüzeyine oturan ince disklerle (`CircleGeometry` + hafif ofset) değiştir; önlüğü eğimli gövdeye uyan silindirik/kavisli şeride çevir.
  - `makeCharacter()` şapka grubunu değiştirilebilir bir `setHat(hatId)` düğümüne çevir; 7 şapkanın her biri kendi siluetini (`brim`, `cap`, `beanie`, `rainhat`, `cowboy`, `pirate`, `crown`) alsın.
  - Balıkçı NPC oltalarından suya inen ince misina + küçük şamandıra ekle; hamalın elindeki düz kutuyu `makeCrate(0.55)` ile değiştir.

---

### 13. 50 Balık Türünün Tek Deforme Küre + Kâğıt Yüzgeç Olması, Yassı/Kafadanbacaklı Anatomi Bozukluğu ve Patlak Gözler
- **Etki:** Yüksek (oyunun temel ödül anı: av zaferi, soyma tezgâhı ve 50 tür ansiklopedi kartları)
- **Dosya / Fonksiyon:** [src/three/fishMesh.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/fishMesh.ts#L6-L185) → `SHAPES`, `makeFish()`, `setScrape()`, `fishThumb()`
- **Görsel Sorun:**
  1. 50 türün tamamı tek bir `SphereGeometry(0.5, 30, 20)` deformasyonudur (`L36–51`): ağız, çene, bıyık (`yayin`), fener anteni (`fener`), köpekbalığı asimetrik kuyruğu (`camgoz`) veya pul dokusu yok.
  2. **Yassı balık ve vatoz hatası:** `SHAPES.yassi` (`h = 0.3, t = 0.045`) dikey ince bir disk üretir; Kalkan ve Vatoz yatay yassı gövdeli, kanatlı/kamçı kuyruklu olması gerekirken **dikey para gibi** duruyor.
  3. **Ahtapot ve kalamar (`L71–87`):** Yumurta gövdenin arkasından çıkan 8 adet **düz sert trafik konisi (`ConeGeometry`)** + halka (`TorusGeometry`) doğal canlı yerine oyuncak roket gibi duruyor.
  4. **Patlak gözler ve kâğıt yüzgeçler:** Göz konumu (`x = 0.33`, `L119`) ince/uzun/kafadanbacaklı gövdelerde dışarı fırlıyor; yüzgeçler sıfır kalınlıklı tek renk `ShapeGeometry`, yakalanınca balık hiç kuyruk sallamadan kaskatı dönüyor (`World.ts:623`); `fishThumb()` ortografik kamerası (`±0.72`) kılıç/marlin burunlarını kesiyor.
  5. **Soyma görünümü (`setScrape`, `L131–144`):** Tüm vücudu tekdüze pastel pembeye karıştırıyor; puldan ete geçiş/parlaklık artışı hissedilmiyor.
- **Somut Düzeltme:**
  - `yassi` (`kalkan`/`vatoz`) için yatay kanatlı gövde + üstte çift göz + vatoza kamçı kuyruk; `ahtapot`/`kalamar` için `TubeGeometry` ile kıvrımlı vantuzlu kollar; `yayin` için bıyık, `fener` için parlayan olta lambası, `camgoz` için üstü uzun hilal kuyruk ekle.
  - Göz konumunu o `x` kesitindeki gerçek gövde kalınlığına göre hesapla; yüzgeçlere ince vertex renk gradyanı ve hafif dalgalanma animasyonu (yakalama ve tezgâhta kuyruk/yüzgeç hareketi) ekle.
  - `setScrape()` içinde kuyruktan başa veya yama maskesiyle kademeli pul→et açılması + `roughness` düşüşü (ıslak et parlaklığı) uygula; `fishThumb()` kamera çerçevesini balığın `Box3` sınırına göre otomatik sığdır ve arkaya yumuşak rim ışığı ekle.

---

### 14. Sisten Etkilenmeyen Dev 3D Yüzen Metin Tabelaları Atmosferi Bozuyor; `DENİZ FENERİ` Tabelası Kulenin İçinde
- **Etki:** Orta-Yüksek (adanın her açısından "debug/prototip" görünümü yaratıyor)
- **Dosya / Fonksiyon:** [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L56-L72) → `makeLabel()`; [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L290,L310,L336,L347); [src/three/village.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/village.ts#L111,L119) → `sync()`
- **Görsel Sorun:**
  - `makeLabel()` (`models.ts:67`) `fog: false, toneMapped: false` kullanan parlak beyaz dev `Sprite` tabelaları (`İSKELE`, `GÖL`, `KAYALIK KOY`, `PANO`, `KORU`, `TAŞLIK`, tüm binalar ve arsalar) üretiyor. Adanın öbür ucundan, yoğun siste ve zifiri gecede bile havada bembeyaz büyük harfler parlayarak low-poly köy atmosferini dağıtıyor.
  - `village.ts:111`'de `denizFeneri` etiketi `y = 3.4`'e konduğu için 9–12 m'lik kulenin **içine gömülüp** okunamaz ve çirkin biçimde duvarı kesiyor.
- **Somut Düzeltme:**
  - `makeLabel()` materyalinde `fog: true` aç ve oyuncudan uzaklığa göre (`18 m → 42 m` arası) `opacity` yumuşakça `0`'a sönsün (veya yakınlaşılınca görünen zarif ahşap tabela levhasına geç).
  - `denizFeneri` etiket yüksekliğini `(3 + lvl) * 1.7 + 3.4` olarak düzelt.

---

### 15. Tekdüze Klon Ağaçlar, Havada Asılı Saz Başları ve Suyun 12 cm Üstünde Donmuş Nilüferler
- **Etki:** Orta (ada doğasının büyük kısmı — 120+ ağaç, 140 çalı, göl kenarı)
- **Dosya / Fonksiyon:** [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L90,L93-L121) → `barkMat`, `makePine()`, `makeLeafy()`; [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L350-L409) → `buildScenery()`
- **Görsel Sorun:**
  1. `barkMat` (`models.ts:90`) tamamen düz dokusuz kahverengi; `makeLeafy()` (`L108`) her ağaçta birebir aynı 5 küre koordinatını kullanıyor, `makePine()` 4 özdeş düzgün koni — bütün orman birbirinin kopyası görünüyor; çalılar tekil ezik küre (`scenery.ts:370`).
  2. **Havada asılı saz başları (`scenery.ts:395–398`):** Saz sapı `1.0–1.9 m` boyundayken üstündeki kahverengi başlık (`CapsuleGeometry`) sabit `groundH + 1.15`'e konuyor → kısa sazlarda **sap ile başlık arasında 15 cm hava boşluğu** kalıyor!
  3. **Havada donmuş nilüferler (`scenery.ts:405–408`):** Nilüfer yaprakları `WATER_Y + 0.12` (sakin suyun 12 cm üstünde!), çiçekleri `WATER_Y + 0.18`'de hareketsiz asılı; dalga yüksekliği (`waveH`) ile hiç oynamıyorlar.
- **Somut Düzeltme:**
  - `makePine()` ve `makeLeafy()` için 3–4 farklı siluet varyantı, gövde tabanında hafif genişleyen kök/gövde gradyanı, hafif gövde eğimi ve sonbahar/kıyı yeşili arasında 3–4 yaprak tonu (zeytin, çam, taze yeşil, sıcak sarı-yeşil) ekle; çalıları 2–3 içiçe küçük kümeden oluştur.
  - Saz başlığını `const h = 1 + rnd() * 0.9` değerine bağlayıp tam saz ucuna (`groundH + h * 0.88`) yerleştir.
  - Nilüferleri `WATER_Y + 0.02`'ye indir ve `updateEnv()` içinde `waterH(x, z, t, storm)` ile hafifçe sallandır; pembe top çiçeği çok taç yapraklı küçük bir lotus grubuna çevir.

---

### 16. Karnabahar Bulutlar, 2 Üçgenlik Işıksız Martılar, Kare Piksel Yıldızlar ve Tamamen Boş 360° Ufuk
- **Etki:** Orta (gökyüzü ve uzak manzara her kamerada görünür)
- **Dosya / Fonksiyon:** [src/three/scenery.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts#L13-L50,L414-L456) → `makeSky()`, `makeStars()`, `buildScenery()`
- **Görsel Sorun:**
  1. **Bulutlar (`L415–430`):** `flatShading: true` + `IcosahedronGeometry(..., 1)` + `fog: false` yüzünden bulutlar sivri köşeli düşük poligonlu karnabahar topları gibi duruyor ve yoğun siste bile ufukta bembeyaz parlıyor.
  2. **Martılar (`L433–444`):** `MeshBasicMaterial` (ışık almayan düz beyaz) iki üçgen yaprak → günbatımında ve kapalı havada neon beyaz parlıyor, kanat kırılması veya gagası yok.
  3. **Yıldızlar (`L46`):** Dokusuz `PointsMaterial` WebGL'de **sert kare pikseller** çizer; parıltı/boyut çeşitliliği yok.
  4. **Boş ufuk ve yönsüz günbatımı (`makeSky`, `L24–29`):** Güneşin battığı yön ile tam tersi yön ufukta aynı turuncu renkte; çevrede hiç uzak ada silueti veya deniz kayası olmadığı için ufuk bomboş bir düz çizgi.
- **Somut Düzeltme:**
  - Bulutlarda `flatShading: false` (yumuşak kabartılı stilize görünüm), `fog: true`, altları hafif mavi-gri gölgeli vertex gradyanı kullan.
  - Martılara `MeshStandardMaterial`, iki parçalı kırılan kanat + koyu kanat ucu + küçük sarı gaga ver.
  - Yıldızlara `16×16` yumuşak radyal daire `CanvasTexture` + farklı boyut/parlaklık ve hafif titreşim (twinkle) ekle.
  - `makeSky()` shader'ına güneş yönüne bağlı ufuk kızıllığı (`pow(max(dot(d, sunDir), 0.0), 3.0)`) ve sahne çevresine `350–650 m` uzaklıkta sise karışan 5–6 düşük poligonlu uzak ada/kayalık silueti ekle.

---

### 17. 1. Şahısta Elsiz Havada Duran Düz Olta, Çekişte Hiç Eğilmeyen Kamış ve Suya Düşüş Sıçraması Eksikliği
- **Etki:** Orta (oyuncunun en uzun süre baktığı aktif oynanış anı: avlanma)
- **Dosya / Fonksiyon:** [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L209-L233,L577-L655,L949-L953); [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L304-L324) → `makeRod()`
- **Görsel Sorun:**
  1. `fpRod` (`World.ts:212`) 1. şahısta kameranın sağ altında **el/kol olmadan havada asılı duran** tek parça sert bir sopadır; yürürken veya nefes alırken hareket etmez.
  2. `makeRod()` tek bir düz silindirdir (`L307`); 50. seviye patron balık çekerken bile kamış **hiç yaylanıp eğilmez**, sadece `0.03 rad` titrer (`World.ts:952`).
  3. `cast` sonunda şamandıra suya inince (`World.ts:584`) yalnızca ses (`plop`) çalar, **su sıçrama parçacığı çıkmaz**; şamandıra sade top şeklinde (anten/yüzgeç çubuğu yok); misina (`LineBasicMaterial`, `L230`) her mesafede 1px sert beyaz çizgidir.
- **Somut Düzeltme:**
  - `makeRod()` kamışını 3–4 eklemli segmente böl (veya vertex shader'da `uBend` ile parabolik eğ) ve `reeling` sırasında gerilim/çekişe göre kamış ucunu belirgin biçimde eğ; 1. şahısta kabzayı tutan stilize önkol/el + hafif nefes salınımı ekle.
  - `World.ts:584`'te suya düşüşte `this.burst(0, b, 12, 2.5, 3.0)` sıçraması patlat; şamandıraya ince üst anten ve su altı ağırlık ucu ekle; misinayı gün ışığına/su rengine uyumlanan yumuşak gri-gümüş renge çek (gerekirse ince `TubeGeometry` veya yarı saydam çift katman).

---

### 18. Rayların Zemine Gömülmesi (Z-Fighting), Köşede Anlık Sıçrayan İçi Dolu Vagonlar ve Binalardaki Detay Kopuklukları
- **Etki:** Orta (orta-geç oyunda köyün ana görsel çekiciliği olan ray/pazar/tersane hatları)
- **Dosya / Fonksiyon:** [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L384-L421,L633,L683) → `makeTrack()`, `makeCart()`, `makeBuilding()`; [src/three/village.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/village.ts#L294-L301) → `update()`
- **Görsel Sorun:**
  1. `makeTrack()` (`L391`) rayları sabit `y = 0.02`'ye koyarken `makeTerrain()` (`scenery.ts:149`) zemine `±0.025 m` gürültü eklediği için traversler ve ray altları yer yer toprağın içine gömülüp **Z-fighting** yapıyor; keskin çoklu çizgi köşelerinde ray uçları (`len + 0.2`) birbirini delip dışarı taşıyor.
  2. `makeCart()` (`L406`) içi oyuk olmayan kapalı bir metal bloktur; balık topları kapalı kutunun üstüne yapıştırılmış gibi durur; `village.ts:299` köşe dönüşlerinde açıyı yumuşatmadan anlık sıçratır (`c.obj.rotation.y = a.ang`).
  3. `pazar` (`models.ts:683`) üstündeki altın sikke `y = 3.6`'da **hiçbir direk/askı olmadan havada süzülüyor**; `tersane` sv 3 yelkeni (`L633`) kaskatı düz kutu; bacalı evlerde hiç baca dumanı yok.
- **Somut Düzeltme:**
  - `makeTrack()` altına hafif yükseltilmiş (`0.06 m`) çakıl/balast şeridi ekle, ray yüksekliğini `groundH + 0.06` yap ve köşelerde `CatmullRomCurve3` ile yumuşak dönüşler kullan.
  - `makeCart()` gövdesini 4 yan duvar + açık iç hazne şeklinde kur; `village.ts:299`'da açı geçişini `lerpAngle` ile yumuşat ve tekerlekleri hızla döndür.
  - Pazar sikkesine ahşap tabela çerçevesi/askı direği ekle, Tersane yelkenini kavisli kumaş yüzeyine çevir, bacalı evlere yavaşça yükselen düşük poligonlu yarı saydam duman kürecikleri ekle.

---

### 19. Zıplayarak Tekrarlanan 1px Yağmur Perdesi ve Metalik Konfeti Gibi Dönen Su Sıçramaları
- **Etki:** Orta (hava durumu ve aktif av/soyma/toplama geri bildirimi)
- **Dosya / Fonksiyon:** [src/three/World.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/World.ts#L235-L256,L1186-L1195) → `constructor()`, `updateEnv()`
- **Görsel Sorun:**
  1. `this.rain` (`World.ts:252–256, 1195`) tüm yağmur çizgilerini tek bir katı kutu olarak `((this.t * 22) % 8)` ile 8 m aşağı kaydırıp yukarı ışınlıyor; yağmur perdesinin periyodik sıçraması gözle seçiliyor, su üstünde hiç yağmur damlası halkası oluşmuyor.
  2. Su sıçrama parçacıkları (`parts[0]`, `L236, L243`) `metalness: 0.4` olan 6 köşeli düz disklerdir ve `rotation.x += dt * 9` ile fırıldak gibi döndüklerinden su damlası yerine **gümüş konfeti pulları** gibi parlıyor; odun/taş parçaları da birebir özdeş `0.07 m` küpler.
- **Somut Düzeltme:**
  - Yağmur için `ShaderMaterial` ile her damlayı GPU'da kendi fazıyla (`fract(aSeed + uTime * speed)`) kesintisiz akıt ve rüzgâr eğimi ver; yağmurda su yüzeyinde birkaç küçük genişleyen halka (ripple) üret.
  - Su sıçramalarını `metalness: 0`, yarı saydam yumuşak damla (`IcosahedronGeometry(0.035, 0)` veya yumuşak sprite) yap ve zamanla küçülterek söndür; odun/taş kıymıklarına rastgele eksen ölçeği ver.

---

### 20. Tüm Dokularda `bumpMap`/`roughnessMap` Yokluğu, Düşük Anizotropi (`4`) ve `std()` Materyal Önbelleği Sızıntısı
- **Etki:** Orta (malzeme yüzey derinliği, eğik açı netliği ve sahne çizim verimliliği)
- **Dosya / Fonksiyon:** [src/three/textures.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/textures.ts#L75-L114) → `configureTexture()`, `getBaseTexture()`; [src/three/models.ts](file:///home/arda/ardai-projects/balik-oyunu/src/three/models.ts#L26-L33,L135-L141) → `std()`, `glow()`
- **Görsel Sorun:**
  1. Sahnedeki tüm Gemini dokuları yalnızca `map` (albedo) olarak bağlanıyor; hiç `bumpMap` veya `roughnessMap` yok. Güneş eğik açıyla vurduğunda ahşap kalas aralıkları, kiremit kıvrımları ve taş harçları düz duvar kâğıdı gibi tekdüze ışık alıyor.
  2. `configureTexture()` (`textures.ts:80`) `anisotropy = 4` sabitliyor; uzun iskelelerde ve yollarda ileri bakınca dokular çabuk bulanıklaşıyor. Ayrıca `getBaseTexture()` asenkron yükleme bitene kadar `1×1` beyaz yedek gösterdiği için ilk karelerde sahne dokusuz yanıp sönüyor.
  3. `std(color, o)` (`models.ts:27`): `o` içinde herhangi bir anahtar (`{ map }`, `{ flat }`, `{ roughness }`) varsa önbellek tamamen atlanıyor ve her kutu/kalas için sıfırdan `MeshStandardMaterial` üretiliyor (ör. 3 iskelede ~165 ayrı kalas materyali); `glow()` ise bina/NPC her yenilendiğinde `glowMats[]` dizisine yeni materyal ekleyip hiç silmiyor (`World.ts:1158` ölü materyalleri de güncelliyor).
- **Somut Düzeltme:**
  - `textures.ts` içinde yüklü JPEG'lerden bir kez düşük maliyetli gri-ton `bumpMap` (veya kaba yüzey maskesi) türetip `bumpScale: 0.03–0.06` ile `pier`, `stone`, `roof`, `wall` materyallerine bağla; `anisotropy` değerini `Math.min(8, renderer.capabilities.getMaxAnisotropy())` yap.
  - `std()` önbellek anahtarına `roughness`, `metalness`, `flat`, `side` ve doku anahtarını dahil ederek dokulu materyalleri de paylaş; `glow()` için sabit paylaşılan materyal havuzu kullan (`makeSorter`, `makeMachine`, `bicakci`, `denizFeneri`, `helmet`).

---

## 4. Önerilen Uygulama Önceliği (En Yüksek Görsel Kazanç / En Az Risk)

`DECISIONS.md` ilkelerine tam bağlı kalarak (low-poly + Gemini assetleri, yeni ürün yönü açmadan) en hızlı görsel sıçrama şu 4 dalgada alınabilir:

1. **Dalga 1 — Doku ve Renk Kurtarma (#1, #2, #3, #6 + Kullanılmayan Doku Temizliği):** `wood_planks_v2.jpg`'yi aktif et, `roof`/`wood` çift-çarpım kararmasını düzelt, `terrain_grass.jpg`'yi kumsal/yol/tabandan ayır, `stone_cobble_texture.jpg`'yi doğal kaya ve Müze sütunlarından kaldır, `wall_plaster.jpg`'yi ekle. *(Tek başına sahnenin görsel kalitesini 2 katına çıkarır.)*
2. **Dalga 2 — Su, Işık, Gölge ve Post-Processing (#4, #8, #9, #10, #20):** Su `flatN` oranını yumuşat ve sabit taban diskini düzelt, dinamik/3-evre PMREM + doğru bloom/vinyet sırası, gölge texel snapping + `receiveShadow = true`, dinamik en yakın gece ışıkları + Deniz Feneri hüzmesi, türetilmiş `bumpMap`.
3. **Dalga 3 — Bina, Tekne, Karakter ve Balık Modelleri (#5, #11, #12, #13):** Lonca/Oduncu 45° kayık çatı ve Deniz Feneri kapı hatalarını düzelt, yan/arka pencereler ekle, sivri burunlu tekne + wake, 7 gerçek şapka geometrisi + NPC olta misinası, yassı/ahtapot/kalamar balık siluetleri.
4. **Dalga 4 — Topoğrafya ve Atmosfer Cilası (#7, #14, #15, #16, #17, #18, #19):** Ada kenar tepeleri, mesafeyle sönen tabelalar, varyasyonlu ağaç/saz/nilüfer, yumuşak bulutlar + uzak ada siluetleri, eğilen olta kamışı, GPU yağmur + su sıçramaları.
