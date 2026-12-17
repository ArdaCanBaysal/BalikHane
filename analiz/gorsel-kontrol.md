# Balıkhane — Görsel ve Kontrol Sorunları Teşhis Raporu (Görev T1)

> **İnceleme kapsamı ve kısıt notu:** Bu rapor yalnızca proje kaynak dosyalarının (`DECISIONS.md`, `README.md`, `src/three/models.ts`, `src/three/scenery.ts`, `src/three/World.ts`, `src/three/village.ts`, `src/three/layout.ts`, `src/three/palette.ts`, `src/three/textures.ts`, `src/three/fishMesh.ts`, `src/App.tsx`, `src/data/balance.ts`, `src/game/ui.ts`) salt-okunur okunmasına dayanır. Hiçbir kod dosyası değiştirilmemiş, `DECISIONS.md` korunmuş, yeni npm paketi eklenmemiş ve kabuk/derleme komutu çalıştırılmamıştır. Tüm öneriler `DECISIONS.md` kararlarına uyumlu biçimde **3D, 1. ve 3. şahıs, low-poly sanat dili** içinde kalır.

---

## 0. Yönetici Özeti ve Çapraz Kök Nedenler

Mevcut sahnenin "çizgi film / plastik maket" ve kontrollerin "hissiz / buz üstünde kayan" durmasının arkasında hem 6 alana özel yapısal sorunlar hem de **tüm sahneyi aynı anda etkileyen** bir ışık/renk işleme katmanı vardır:

| Alan | Baskın Sorun Tipi | Ana Kaynak Dosya / Fonksiyon | Öncelik |
| --- | --- | --- | --- |
| **Ortak Işık & Post-FX** | Çizgi film (aşırı doygunluk + gündüz bloom + yüksek pozlama) | `src/three/World.ts` (`constructor`, `updateEnv`) | **P0** |
| **1. İnsan (Oyuncu & NPC)** | Çizgi film (1:3.3 chibi oran, allık/gülümseme/parlak göz, gölge almama) + Hissiz (düz sinüs salınım) | `src/three/models.ts` (`makeCharacter`), `src/three/World.ts` (`updatePlayer`), `src/three/village.ts` (`NPC_LOOK`, `Village.update`) | **P0** |
| **2. Çimen & Zemin** | Çizgi film (neon yeşil + havada süzülen pembe çiçek topları + köksüz tek şerit) | `src/three/scenery.ts` (`makeGrass`, `makeTerrain`), `src/three/palette.ts` (`PALETTE.terrain`) | **P0** |
| **3. Ağaç & Çalı** | Çizgi film (4 simetrik trafik konisi çam, 5 top brokoli yapraklı, sıfır rüzgâr) | `src/three/models.ts` (`makePine`, `makeLeafy`, `gradientColors`), `src/three/scenery.ts` (`buildScenery`) | **P1** |
| **4. Market & Binalar** | Çizgi film (sirk tenteli pazar, havada dönen altın sikke, 4 yüzlü piramit çatılar, mor çatı, gündüz parlayan pencereler, dev yüzen yazılar) | `src/three/models.ts` (`makeBuilding`, `house`, `roof`, `makeCrate`, `makeLabel`), `src/three/village.ts` (`Village.sync`), `src/three/palette.ts` | **P0** |
| **5. Hareket** | Hissiz (buzda kayan yavaşlama, +45% ayak kayması, eksen-hizalı kıyı takılması, atıl tekne) | `src/three/World.ts` (`updatePlayer`, `updateBoat`, `walkable`) | **P0** |
| **6. Kamera** | Hissiz (1.08 m takip gecikmesi, 1P fare gecikmesi, direklerde anlık zoom-snap, sabit 60° FOV, sıfır omuz kaydırması) | `src/three/World.ts` (`updateCamera`, `cameraClipDist`, `bind`, `toggleView`) | **P0** |

### Ortak Işıklandırma ve Renk İşleme (Tüm Sahneyi Çizgi Filmleştiren Katman)

- **Dosya / Fonksiyon:** `src/three/World.ts` → `World.constructor` (`L166-L167`, `L177-L178`, `L197-L209`), `World.updateEnv` (`L1157-L1172`)
- **Teşhis:**
  1. `ShaderPass` (`World.ts:206`) sahneye küresel **`1.14` doygunluk çarpanı** (`mix(vec3(l), c.rgb, 1.14)`) ve ağır **`0.55` vinyet** (`L207`) uygular. Palet zaten yüksek doygunlukta olduğu için yeşil/kırmızı/sarı tonlar plastik oyuncağa döner.
  2. `UnrealBloomPass` (`World.ts:197, 1172`) gündüz ortasında bile `strength = 0.28` (`threshold = 1.0`, `radius = 0.7`) çalışır; parlak sıvalı duvarlar (`0xf7f3ea`) ve kum (`0xf2e0b2`) etrafında puslu/çizgi film parıltısı oluşturur.
  3. Öğlen ışık bütçesi (`sun.intensity = 3.1`, `hemi.intensity = 0.62`, `environmentIntensity = 0.75`, `exposure = 1.04`) çok yüksektir; low-poly yüzeyler arası ışık-gölge kırılımını (facet kontrastını) yakıp düzleştirir.
- **Somut Düzeltme ve Sayısal Değerler:**

| Parametre | Konum | Mevcut | Önerilen (Low-Poly Doğal) |
| --- | --- | --- | --- |
| Post-FX doygunluk çarpanı | `World.ts:206` | `1.14` | `0.98` (doğal) / en fazla `1.02` |
| Post-FX vinyet katsayısı | `World.ts:207` | `0.55` | `0.24` |
| Bloom `threshold` / `radius` | `World.ts:197` | `1.0` / `0.70` | `1.18` / `0.55` |
| Bloom `strength` (gündüz → gece) | `World.ts:1172` | `0.28` → `0.50` | `0.06` → `0.34` |
| Güneş şiddeti (`sun.intensity` tepe) | `World.ts:178, 1161` | `3.10` | `2.45` |
| Çevre ışığı (`environmentIntensity` gündüz) | `World.ts:1167` | `0.75` | `0.48` |
| Pozlama (`toneMappingExposure` gece → gündüz) | `World.ts:1168` | `1.24` → `1.04` | `1.14` → `0.96` |

---

## 1. İnsan (Oyuncu ve NPC Karakterleri)

### İncelenen Dosyalar ve Fonksiyonlar
- `src/three/models.ts`: `makeCharacter` (`L158-L269`), `shadows` (`L51-L54`), `ball` (`L41`)
- `src/three/palette.ts`: `PALETTE.neutral` (`L34-L41`), `ROUGHNESS` (`L11-L24`)
- `src/three/village.ts`: `NPC_LOOK` (`L44-L53`), `Village.sync` (`L179-L232`), `Village.update` (`L244-L293`)
- `src/three/World.ts`: `World.constructor` (`L216`), `World.updatePlayer` (`L940-L961`)

### Teşhis Edilen Sorunlar

1. **Chibi / Oyuncak Kafa-Gövde Oranı ve Boyun Yokluğu (`models.ts:163-224`):**
   - `makeCharacter` toplam boyu ~`1.88 m` iken, kafa küresi (`skull = ball(0.3)`, `scale(1, 0.95, 0.95)`) `0.60 m` genişlik ve `0.57 m` yüksekliktedir. **Kafa/boy oranı 1 : 3.3**'tür (klasik oyuncak/chibi oran).
   - Daha çarpıcısı: kafa genişliği (`0.60 m`), gövde kapsülünün genişliğinden (`r = 0.27 → 0.54 m`) **daha geniştir (`kafa/omuz = 1.11`)**.
   - Boyun geometrisi yoktur; gövde kapsülü (`y = 0.60..1.44`) doğrudan kafatasının içine (`y = 1.315..1.885`) gömülür.
2. **Çizgi Film Yüz Ayrıntıları (`models.ts:225-231`, `palette.ts:37-39`):**
   - Yanaklarda yarı saydam pembe allık küreleri (`SphereGeometry(0.05)`, `0xf0988a`, `opacity: 0.55`, `L227`).
   - Gözlerde anime parlaklık kürecikleri (`ball(0.042, eyeDark)` + dışa çıkık `ball(0.014, white)`, `L226`).
   - Yüzde kalıcı sabit gülümseme torusu (`TorusGeometry(0.06, 0.012)`, `0x6b3a2e`, `L229`) ve yuvarlak palyaço burnu (`ball(0.035)`, `L231`).
3. **Sosis/Balon Uzuvlar ve Düz Siluet (`models.ts:163-217`):**
   - Gövde tek parça kapsül (`CapsuleGeometry(0.27, 0.3)`), omuz-bel daralması ve kalça bloğu yok.
   - Bacaklar (`r = 0.115, l = 0.36`, toplam ~%38 boy) kısa ve düz boru; çizmeler yalnızca ezilmiş küre (`ball(0.14)`, `scale(1, 0.75, 1.45)`, `L176-L177`).
   - Eller `0.19 m` çaplı devasa yuvarlak toplar (`ball(0.095)`, `L210-L211`).
   - Tüm parçalar varsayılan `std()` ile `roughness: 0.85` (ahşap pürüzlülüğü) alır; deri, kumaş ve deri çizme arasında malzeme farkı yoktur.
4. **Gölge Almama — Sahneye Yapıştırılmış Etki (`models.ts:267`):**
   - `shadows(group, true, false)` nedeniyle ne oyuncu ne NPC'ler (`receiveShadow = false`) ağaçların, Balıkhane çatısının veya binaların gölgesini alır. Gölgeli alanda karakterler parlayıp dünyadan kopar.
5. **Hissiz / Mekanik Karakter Animasyonu (`World.ts:947-957`, `village.ts:244-293`):**
   - `World.ts:947`: `const moveAmp = moving ? clamp(speed / WALK, 0, 1.15) : 0;` — hız `0.2 m/s` altına düştüğü anda `moveAmp` yumuşamasız `0`'a atlar, uzuvlar tek karede sıfıra kilitlenir.
   - Gövde eksenel karşı-dönüşü (`torso.rotation.y`), yürüyüşte kalça salınımı (`group.rotation.z`) ve yürüme/koşma duruş farkı yoktur (`torso.rotation.x` hep `0.08 rad`).
   - `village.ts:245-293`: NPC'ler sabit periyotlu tek katmanlı `Math.sin` salınımı yapar; hamallar (`L284`) `p.ph % 1` sarımında konum sıçraması yaşar ve faz-bazlı sabit yana kayma (`Math.sin(p.npc.ph) * 0.5`) taşır.

### Low-Poly İçinde Somut Düzeltmeler ve Sayısal Değerler

| Özellik | Mevcut (`models.ts` / `World.ts`) | Önerilen Somut Düzeltme (Low-Poly) |
| --- | --- | --- |
| **Toplam boy & kafa oranı** | `1.88 m`, kafa `0.57 × 0.60 m` (**1 : 3.3**) | `1.80 m`, köşeli low-poly baş `0.28 m` yükseklik × `0.23 m` genişlik × `0.25 m` derinlik (**1 : 6.2**); kafa/omuz genişlik oranı **`0.50`** (`0.23 / 0.46`) |
| **Boyun** | Yok | `CylinderGeometry(0.062, 0.072, 0.11, 6)` (`y = 1.43 m`), gövde-baş ayrımı net |
| **Gövde & bel silueti** | Kapsül `r=0.27, l=0.30` (omuz/bel `1.0`) | Üst gövde daralan altıgen prizma (`rTop 0.23, rBot 0.165, h 0.48, seg 6`, `scale.z = 0.68`, omuz/bel **`1.39:1`**) + kalça bloğu (`0.31 × 0.15 × 0.20 m`, `y = 0.87 m`) + yaka/kemer şeridi |
| **Bacaklar & çizmeler** | Kısa kapsül (%38 boy) + `ball(0.14)` bot | Toplam bacak `0.80 m` (**%44 boy**): 6 kenarlı daralan pantolon (`rTop 0.092, rBot 0.066, h 0.52`) + köşeli çizme koncu (`r 0.072, h 0.24`) + açılı ayak kutusu (`0.11 × 0.09 × 0.23 m`) |
| **Kollar & eller** | Tek kapsül + `ball(0.095)` (`19 cm` el) | 6 kenarlı omuz/kol (`rTop 0.068, rBot 0.052, h 0.50, seg 6`) + kol manşeti + köşeli el (`BoxGeometry(0.065, 0.085, 0.048)`) |
| **Yüz tasarımı** | Pembe allık (`0xf0988a`), beyaz göz parıltısı, torus gülümseme | Allık, beyaz göz parıltısı ve sabit torus gülümseme **tamamen kaldırılır**. Yerine low-poly kaş çıkıntısı (`0.17 × 0.025 × 0.035`), küçük 4 yüzlü burun prizması (`r=0.022, h=0.065`) ve mat koyu göz noktaları (`0.016 × 0.018 × 0.01`, `0x1e2024`) |
| **Ten & kıyafet renkleri** | Oyuncu: ten `0xf4c9a0` (S=%79), gömlek `0x2f7fb0`, şapka `0xe2b85a`, şerit `0xd9483b` | Doğal düşük doygunluklu denizci paleti: ten `0xd6af8c` (S=%45, `roughness: 0.78`), kazak/muşamba `0x3b5c6e` (`roughness: 0.92`), pantolon `0x363d42` (`0.94`), hasır şapka `0xc4a872` (`0.92`), şerit `0x8c3b32`, çizme `0x3d2c20` (`roughness: 0.65`) |
| **Gölge alımı** | `shadows(group, true, false)` | `shadows(group, true, true)` (`models.ts:267`) |
| **Hareket yumuşatma & ikincil salınım** | `moving ? ... : 0` (anlık kopma), sabit `0.08 rad` eğim | `moveAmp` üstel yumuşatma (`rate = 11 s⁻¹`), `sprintBlend` (`rate = 8 s⁻¹`); gövde karşı-burkulma `torso.rotation.y = -sin(walkT) * 0.09 * moveAmp`, yan salınım `group.rotation.z = cos(walkT) * 0.035 * moveAmp`, eğim yürüme `0.06 rad` / koşma `0.14 rad` |

---

## 2. Çimen (Arazi, Çim Bıçakları ve Çiçekler)

### İncelenen Dosyalar ve Fonksiyonlar
- `src/three/scenery.ts`: `makeTerrain` (`L138-L167`), `makeGrass` (`L179-L226`), `buildScenery` (`L413`)
- `src/three/palette.ts`: `PALETTE.terrain` (`L76-L96`), `PALETTE.accent.flowers` (`L164`)
- `src/three/layout.ts`: `groundH` (`L27-L36`)

### Teşhis Edilen Sorunlar

1. **Neon / Fosforlu Yeşil Renkler (`palette.ts:77-81`):**
   - `grassB: 0x8fcf63` (HSL 96°, **S=%53, L=%60**) ve `grassBladeB: 0xa6dc6e` (HSL 89°, **S=%62, L=%65**) zaten parlak limon yeşilidir; `World.ts:206`'daki `1.14` doygunluk geçişiyle birleşince çizgi film çim halısına dönüşür.
   - Zemin yolu (`path: 0xd9bf8a`) ve kumsal (`sand: 0xf2e0b2`, L=%82) aşırı parlak pastel kremdir.
2. **Sıfır Kök-Uç Gölgelemesi (Root AO) ve Tek Yönlü Normal (`scenery.ts:182-190`):**
   - `makeGrass` tüm köşelerin normalini düz `(0, 1, 0)` verir ve `MeshLambertMaterial` üzerinde köşe rengi gradyanı yoktur. Her çim bıçağı dipten uca tekdüze parlar; zeminle temas gölgesi olmadığı için "yere yapıştırılmış yeşil konfeti" gibi görünür.
3. **Sabit `y = 0` Yerleştirme ve Havada Süzülen Sapsız Çiçek Topları (`scenery.ts:200, 210-220`):**
   - Çimler `d.position.set(x, 0, z)` (`L200`) ile sabit `y = 0`'a konur; oysa `makeTerrain` (`L150`) `±0.025 m` gürültü ve `groundH >= -0.02` (`L197`) eğimi üretir — kıyı/çukur kenarlarında çimler havada kalır.
   - Çiçekler (`L210, 216`) `IcosahedronGeometry(0.07, 1)` (`14 cm` çapında koca toplar!), **`y = 0.20..0.28 m` yükseklikte sapsız biçimde havada asılı durur**, rüzgâr shader'ı bağlı olmadığından çimler eğilirken sabit kalır ve şeker pembe/eflatun (`0xff9ecb`, `0xc9a3ff`) renktedir.
4. **Tek Şerit Bıçak Verimsizliği ve Lineer Titrek Rüzgâr (`scenery.ts:182, 188-189, 413`):**
   - Her örnek yalnızca `6 cm` genişliğinde tek şerittir; yandan bakıldığında kaybolur ve boşluklu durur, bu yüzden `80.000–150.000` örnek harcanır.
   - Rüzgâr eğilmesi (`L188-L189`) `position.y` ile **doğrusal** (sert çubuk gibi) ve yüksek uzamsal frekansla (`x*0.6 + z*0.45`) çalışır; bu da rüzgâr dalgası yerine karıncalanma hissi verir ve `uStorm` ile hiç artmaz.
5. **Masa Yüzeyi Gibi Dümdüz Ada Zemini (`layout.ts:27-36`, `scenery.ts:150, 164`):**
   - `groundH` ada içinde tamamen `0.0`'dır (`±0.025 m` hariç). `getTexture('terrain', 60, 60)` `300 m` düzlemde `5 m`'de bir belirgin karo tekrarı yapar.

### Low-Poly İçinde Somut Düzeltmeler ve Sayısal Değerler

| Özellik | Mevcut (`scenery.ts` / `palette.ts`) | Önerilen Somut Düzeltme (Low-Poly) |
| --- | --- | --- |
| **Çimen & zemin renkleri** | `grassA: 0x5fa648`, `grassB: 0x8fcf63`, `grassBladeB: 0xa6dc6e`, `sand: 0xf2e0b2`, `path: 0xd9bf8a` | Doğal kıyı çayırı (düşük S=%24–34): `grassA: 0x527042`, `grassB: 0x6b874d`, `grassC: 0x415c36`; çim demeti `grassBladeA: 0x49663a`, `grassBladeB: 0x789150`, %15 kuru ot tonu `0x998c57`; `sand: 0xcfc09a`, `wetSand: 0x998965`, `path: 0xb5a17c` |
| **Demet geometrisi & adet** | Tek şerit (`0.06 × 0.30 m`), `[26k, 80k, 150k]` örnek | **3 bıçaklı çapraz low-poly demet** (9 üçgen; taban `0.045 m`, uç `0.0 m`; yükseklikler `0.21 / 0.27 / 0.18 m`, dışa açılım `±14°`); adet **`[14000, 35000, 60000]`** (daha dolgun siluet + yarı çizim maliyeti) |
| **Kök-uç AO gradyanı** | Yok (tekdüze parlaklık) | Köşe rengi (`vertexColors: true`): kök `0.45`, orta `0.78`, uç `1.00` çarpanı; normal `(faceNormal * 0.28 + up * 0.72)` |
| **Zemin oturtma** | Sabit `y = 0` | `y = terrainH(x, z) - 0.02` (`groundH` + aynı yüzey gürültüsü, `2 cm` gömülü) |
| **Rüzgâr shader'ı** | Doğrusal `position.y`, frekans `0.6 / 0.45`, fırtına etkisiz | Karesel bükülme `float bend = position.y * position.y;` + geniş rüzgâr dalgası (`freq 0.09`, hız `1.2`) + ince titreşim (`freq 0.38`, `0.25×`), genlik `0.22 * (1.0 + uStorm * 1.8)` |
| **Çiçekler** | Havada `y=0.20..0.28`, `r=0.07` top, neon pembe/mor, rüzgârsız | Yarıçap `0.032 m` küçük low-poly baş + `0.18 m` yeşil sap (tek geometri), zemin yüksekliğine oturtulmuş, aynı rüzgâr shader'ına bağlı; doğal palet `[0xebe5d0, 0xd9bf68, 0xc4a46b, 0x8ea3b8]` |
| **Arazi mikro-topoğrafyası** | Ada içi tam düz `0.0` | Bina yuvaları/yollar düz kalacak şekilde `pathMask == 0 && !blocked` alanlarda `0.25–0.65 m` yumuşak kıyı tümsekleri (düşük frekanslı `noise(x*0.045, z*0.045)`) |

---

## 3. Ağaç (Çam, Yapraklı Ağaç ve Çalılar)

### İncelenen Dosyalar ve Fonksiyonlar
- `src/three/models.ts`: `makePine` (`L93-L104`), `makeLeafy` (`L105-L121`), `gradientColors` (`L74-L86`), `leafMat` / `barkMat` (`L87, L91`)
- `src/three/scenery.ts`: `buildScenery` (`L327-L374`)
- `src/three/palette.ts`: `PALETTE.terrain.pineLow/pineHigh/leafLow/leafHigh/koruLow/bushHigh` (`L87-L92`), `PALETTE.wood.bark` (`L50`)
- `src/three/World.ts`: `World.updateEnv` (`L1188-L1192`)

### Teşhis Edilen Sorunlar

1. **Trafik Konisi Yığını Çamlar (`models.ts:93-104`):**
   - `makePine`, düz tek silindir gövde (`rTop 0.12, rBot 0.24, h 1.6`) üzerine **4 mükemmel simetrik, tam merkezli `ConeGeometry(radius, 1.5, 11)`** dizer (`y = 1.6, 2.42, 3.24, 4.06`). Dal kırığı, asimetri, eğim veya kök genişlemesi yoktur; oyuncak yılbaşı ağacı gibi durur.
2. **Brokoli / Lolipop Yapraklı Ağaçlar (`models.ts:105-121`):**
   - Düz silindir gövde (`h = 2.0`) üzerinde **hiç görünür dal çatalı yoktur**; doğrudan 5 adet sabit konumlu `IcosahedronGeometry(r, 1)` topu konur (`L108`).
   - `sharedGeometry('leafy:...')` aynı gürültüyü önbelleğe aldığı ve 5 top koordinatı sabit olduğu için adadaki tüm yapraklı ağaçlar aynı kalıptan çıkmış gibidir.
   - `gradientColors` (`L74-L86`) **her topu kendi başına** alttan üste boyadığı için üst topun koyu tabanı alt topun parlak tepesine biner; tek bir taç gölgelemesi yerine "şeritli top kümesi" görünümü oluşur.
   - `leafHigh: 0x9ad65f` (HSL 90°, S=%60, L=%61) ve `bushHigh: 0x8fd060` aşırı parlak limon yeşilidir.
3. **Donmuş Plastik Heykel Etkisi (Sıfır Rüzgâr Salınımı):**
   - `scenery.ts:327-374`'teki 136 ağaç ve 140 çalı fırtınada bile 1 mm kıpırdamaz (`World.ts:1188-1192` yalnızca balta vurulunca 16 koru ağacını sallar).
4. **Tek Top Çalılar ve Dokusuz Gövde (`scenery.ts:371`, `models.ts:91`):**
   - Çalılar tek bir ezilmiş ikosahedron topudur (`scale.y = 0.8`). `barkMat` (`L91`) ne kabuk dokusu ne taban karartması (kök AO) içerir.

### Low-Poly İçinde Somut Düzeltmeler ve Sayısal Değerler

| Özellik | Mevcut (`models.ts` / `scenery.ts`) | Önerilen Somut Düzeltme (Low-Poly) |
| --- | --- | --- |
| **Çam silueti (`makePine`)** | Düz gövde + 4 merkezli `ConeGeometry(..., 11)` | Kök genişlemeli 7 kenarlı gövde (taban `r=0.32 → 0.19` ilk `0.45 m`, gövde `0.19 → 0.08`, eğim `±0.05 rad`); **4–5 asimetrik çentikli katman** (`seg = 7–8`, köşe yarıçap sapması `±18%`, uç sarkması `-0.11 m`, katman eksen kayması `±0.10 m`, eğim `±0.06 rad`, altta `1.1–1.35 m` çıplak gövde) |
| **Yapraklı gövde & dallar (`makeLeafy`)** | Düz silindir (`h=2.0`), sıfır dal | 7 kenarlı hafif eğimli ana gövde (`rBot 0.30 → rTop 0.15`, `h = 2.05 m`) + **2–3 görünür Y-çatal dalı** (`r 0.06..0.11, h 0.95 m`, dışa açı `30°–42°`, `y = 1.65..1.90 m`) + **3 farklı taç tohumu (`variant 0..2`)** |
| **Taç gölgelemesi (`gradientColors`)** | Her topa ayrı lokal Y gradyanı | **Tüm taç bounding-box'ına göre** birleşik Y gradyanı + merkeze yakın köşelerde radyal AO karartması (`core = 0.65`, alt `0.72`, dış-üst `1.04`) |
| **Ağaç & kabuk renkleri** | `pineLow: 0x2a6b3c`, `pineHigh: 0x58a75a`, `leafLow: 0x3f8f3f`, `leafHigh: 0x9ad65f`, `bark: 0x7a5533` | Kıyı kozalaklı: `pineLow: 0x213b2c`, `pineHigh: 0x3d6343`; yapraklı: `leafLow: 0x2f4f31`, `leafHigh: 0x5c7d42` (+ %25 zeytin-yeşil varyant `0x465936` → `0x758549`); kabuk: kök `0x3b2b1e` → gövde `0x594331` (`pier` dokusu `1×3`, `roughness: 0.95`) |
| **Çalı geometrisi (`scenery.ts:371`)** | Tek ikosahedron (`scale.y = 0.8`) | 2–3 çakışan yassılaştırılmış (`scale.y = 0.58–0.72`) fasetli küme + alt gölge `0x2a422b` → üst `0x527040` |
| **Rüzgâr salınımı (`leafMat`)** | Yok (tam sabit) | `leafMat.onBeforeCompile` ile köşe bazlı hafif salınım: `max(0.0, position.y) * 0.045 * (1.0 + uStorm * 2.2)`, frekans `1.05 rad/s` (dünya koordinat fazlı) |

---

## 4. Market ve Binalar (Pazar, Kulübeler, Balıkhane, Atölyeler, Etiketler)

### İncelenen Dosyalar ve Fonksiyonlar
- `src/three/models.ts`: `makeBuilding` (`L510-L709`), `house` (`L458-L479`), `roof` (`L453-L457`), `makeCrate` (`L361-L375`), `makeLabel` (`L56-L72`), `makePlot` (`L501-L508`), `windowGlass` (`L135`)
- `src/three/village.ts`: `Village.sync` (`L95-L122`)
- `src/three/palette.ts`: `PALETTE.wall` (`L126-L134`), `PALETTE.roof` (`L135-L152`), `PALETTE.accent` (`L153-L170`)
- `src/three/World.ts`: `World.updateEnv` (`L1170`)

### Teşhis Edilen Sorunlar

1. **Pazar — Sirk Tentesi ve Havada Dönen Mobil-Oyun Sikkesi (`models.ts:654-680`):**
   - Tente (`L660-L666`): Parlak krem (`0xf7f3ea`) ile yüksek doygunluklu mercan/mavi/yeşil şeritler + **yarım daire fırfırlı saçak (`CircleGeometry(0.2175, 12, Math.PI, Math.PI)`)** — klasik çizgi film dondurmacı/sirk tezgâhı silueti.
   - Havada süzülen dev altın sikke (`L675-L676`): `0.68–1.08 m` çapında, `emissiveIntensity: 0.6` parlayan silindir hiçbir direğe/tabelaya bağlı olmadan `y = 3.6–3.9 m` havada durur — doğrudan çizgi film/arcade ikonografisi.
   - Kasa içindeki balıklar (`makeCrate`, `models.ts:366-371`): Ezilmiş parlak pastel küreler (`ball(0.11)`, `scale(1.9, 0.6, 0.8)`); buz yatağı, terazi, fiyat tahtası, halat/çuval gibi pazar ayrıntısı yok.
2. **Playmobil Piramit Çatılı ve Çıkartma Pencereli Evler (`models.ts:453-479`):**
   - `roof()` (`L453-L457`): `kulube`, `oltaAtolyesi`, `bicakci`, `lonca` ve `tersane` evlerinin tamamı **4 yüzlü piramit koni (`ConeGeometry(r, h, 4)`)** kullanır; beşik çatı (gable), mahya kirişi, saçak altı gölgesi ve ahşap alınlık yoktur.
   - Duvarlar tek düz `BoxGeometry`'dir; köşe ahşap dikmeleri, taş subasman pahı, kapı/pencere derinlik girintisi yoktur (kapı ve pencereler `fz + 0.01`'de yüzeye yapışık çıkartma gibidir).
   - **Yan (`±X`) ve arka (`-Z`) duvarlar %100 boştur** (`L466-L477` sadece `+Z` cepheye kapı/pencere ekler).
   - Pencere saksıları (`L475`) 3 adet renkli bilyeden (`ball(0.09)` pembe/sarı/beyaz) oluşur.
   - Kulübe paletinde **parlak mor çatı** (`KULUBE_ROOFS[4]: [0x6a4f8a, 0x9a7fc0]`, `palette.ts:141`) ve neredeyse saf beyaz duvarlar (`0xf7f3ea`, L=%95) bulunur.
3. **Öğlen Güneşinde Parlayan Sarı Pencereler (`models.ts:135`, `World.ts:1170`):**
   - `glowMats` döngüsü `m.emissiveIntensity = 0.4 + night * 2.4` uygular. Yani **tam gündüz (`night = 0`) bile her ev penceresi `0.4` şiddetle sarı parlar** (`0xffe6a8`), cam/iç mekân derinliği hissini bozar.
4. **Balıkhane, Müze ve Bıçakçı Yapısal Eksikleri (`models.ts:539, 649, 682-706`):**
   - `balikhane` (`L688`): İki düz kutu eğik durur, `lv < 3` iken mahya tepesi açıktır, çapraz ahşap payanda/makas kirişi yoktur.
   - `bicakci` (`L539`): Demirci ocağı ateşi tek bir düz parlayan turuncu kutudur (`BoxGeometry(0.8, 0.5, 0.5)`).
   - `muze` (`L649`): Alınlık 3 kenarlı silindirin ezilmesiyle yapılmıştır, köşeleri oturmaz.
5. **Dev Yüzen Çizgi Film Etiketleri (`models.ts:56-72`, `village.ts:111`, `scenery.ts:291, 311, 337, 348`):**
   - `scale = 3`, kalın siyah konturlu, `fog: false, toneMapped: false` beyaz yazılar (`PAZAR`, `LONCA`, `KORU`, `TAŞLIK` vb.) her binanın 5–7.5 m üzerinde sürekli havada asılı durur; atmosferik derinliği kırar.

### Low-Poly İçinde Somut Düzeltmeler ve Sayısal Değerler

| Yapı / Öğe | Mevcut (`models.ts` / `palette.ts`) | Önerilen Somut Düzeltme (Low-Poly) |
| --- | --- | --- |
| **Pazar tentesi & tabela (`pazar`)** | Sirk fırfırı (`CircleGeometry`), havada `r=0.34–0.54` parlayan sikke (`emissive: 0.6`) | Fırfırlar yerine düz etekli (`h = 0.14 m`) eğik kıyı brandası (`tilt -0.22 rad`, altta 4 ahşap mertek); soluk keten `0xd6cab2` + soluk kiremit/deniz-mavisi/yosun şerit `[0x944b3c, 0x3b5869, 0x4f6344]` (`roughness: 0.93`). Yüzen sikke yerine kirişe iki demir çubukla (`r=0.018`) asılı ahşap tabela (`1.05 × 0.44 × 0.06 m`, `y = 2.95 m`) + üzerinde mat pirinç balık/sikke kabartması (`r=0.14`, `emissiveIntensity: 0`) |
| **Pazar & kasa içi balıklar (`makeCrate`)** | Ezilmiş küreler (`ball(0.11)`) | Eğimli (`0.18 rad`) buz yatağı (`0xc4d4db`, `roughness: 0.28`), köşeli 2 parçalı low-poly balık (gövde + üçgen kuyruk), asılı pirinç terazi (`y = 2.15 m`), jüt çuvallar (`0x9e8c6e`) |
| **Ev çatıları (`roof`, `house`)** | 4 yüzlü piramit `ConeGeometry(..., 4)`, saçak yok | **Beşik çatı (gable)**: 2 eğik çatı kanadı (`eğim 32°–36°`), `0.38 m` saçak çıkıntısı, mahya kirişi (`0.16 × 0.16 m`), üçgen alınlık duvarı ve koyu ahşap alın tahtası (`0x4a3525`) |
| **Duvar derinliği & 360° cephe (`house`)** | Düz kutu, çıkartma pencere, yan/arka boş, bilye çiçek | Taş subasman (`h = 0.48 m`, `+0.26 m` taşma, `0x75736c`); 4 köşede ahşap dikme (`0.16 × h × 0.16`, `0x4d3826`); `0.09 m` girintili kapı/pencere + üst ahşap lento + açılı ahşap panjur (`±0.22 rad`); **±X yan duvarlara 1'er pencere**; bilye çiçek yerine `r=0.05` koyu yaprak + 2 küçük soluk çiçek (`0xb86050`, `0xcfb563`) |
| **Duvar & çatı paleti (`palette.ts`)** | Duvar `0xf7f3ea` (L=%95), mor kulübe çatısı `[0x6a4f8a, 0x9a7fc0]` | Soluk kireç/sıva duvarlar `0xd9d0bc`, `0xd1c4ac`, `0xc4cacd`, `0xd2c6b3` (**L=%74–80**); mor çatı kaldırılıp 5 denizci çatı tonu: kiremit `[0x7a392b, 0x9e513e]`, arduvaz `[0x344a59, 0x4b6575]`, yosunlu `[0x435436, 0x5d734a]`, sedir `[0x634730, 0x826043]`, koyu taş `[0x393f45, 0x505861]` |
| **Pencere gündüz/gece (`windowGlass`, `World.ts:1170`)** | Gündüz `emissiveIntensity = 0.4`, sabit sarı `0xffe6a8` | Pencereyi fenerden ayır (`windowMats` ayrı): gündüz koyu soğuk cam (`color: 0x364754`, `roughness: 0.18`, `metalness: 0.25`, **`emissiveIntensity: 0.0`**); gece `smoothstep(night, 0.25, 0.85) * 1.7` sıcak kehribar (`0xffb34f`) |
| **Balıkhane çatısı (`models.ts:682`)** | Açık mahya, düz direkler | Taban taş kaideleri (`0.34 × 0.24 × 0.34`), direk başlarında 45° çapraz payandalar (`0.10 × 0.75 × 0.10`), `lv = 1`'den itibaren kapalı mahya tahtası |
| **Yüzen bina etiketleri (`makeLabel`, `village.ts:111`)** | `scale = 3.0`, `fog: false`, her mesafede %100 görünür | `scale = 1.65`, `fog: true`, yumuşak parşömen `#e8dfc8` + ince yarı saydam kontur; yalnızca oyuncu `7–22 m` aralığındayken görünür (yakında HUD `[E]` devralınca, uzakta atmosfer için `opacity → 0` yumuşak geçiş) |

---

## 5. Hareket (Yürüyüş, Koşma, Dönüş, Çarpışma ve Tekne)

### İncelenen Dosyalar ve Fonksiyonlar
- `src/three/World.ts`: `WALK` / `RUN` (`L31`), `moveInput` (`L884-L890`), `walkable` (`L891`), `updatePlayer` (`L892-L962`), `updateBoat` (`L832-L881`), `enterCleaning` (`L668-L674`)
- `src/three/layout.ts`: `groundH` (`L27-L36`), `isLand` (`L37`), `pierAt` (`L47-L54`)

### Teşhis Edilen Sorunlar

1. **Buzda Kayma Hissi — Gevşek İvme ve Uzun Durma Mesafesi (`World.ts:904-907`):**
   - `rate = target !== 0 ? 11 : 13` üstel yumuşatma ile `RUN = 8.2 m/s`'den tuşu bırakınca hızın `0.05 m/s`'ye inmesi **`~0.39 sn` ve `~0.63 m` kayma** sürer (`WALK = 4.6`'da `~0.35 m`). Dar iskelelerde (`2.4–3.0 m`) hedefe tam durmak zorlaşır.
   - 180° yön değiştirmede (`W → S`) aynı `11` oranı kullanıldığı için tepki hantal kalır (`~0.27 sn` gecikme).
2. **Belirgin Ayak Kayması (Moonwalking) ve Hissiz Koşma (`World.ts:31, 896, 932, 947-952`):**
   - `walkT += moved * 2.2` (`L932`) her `π / 2.2 = 1.43 m` hareket başına 1 adım atar; ancak `0.72 m` bacakla `0.75 rad` salınımın fiziksel adım boyu `0.98 m`'dir (**%45 ayak kayması**).
   - `RUN = 8.2 m/s` (`~30 km/s`) ada ölçeğine göre abartılı hızlıdır; üstelik `moveAmp` `1.15`'te kesildiği (`L947`) ve gövde eğimi/FOV/adım sesi tonu değişmediği için Shift'e basmak "koşma" değil "hızlandırılmış kayma" hissi verir.
3. **Eksen-Hizalı Kıyı Takılması ve Duvara Karşı Yerinde Koşma (`World.ts:915-927`):**
   - `walkable(nx, nz)` başarısız olunca yalnızca `(nx, pos.z)` veya `(pos.x, nz)` denenir (`L924-L927`). Yuvarlak ada kıyısı, göl ve koy kenarları eğimli olduğundan karakter kıyı boyunca akıcı kaymak yerine zikzak takılır veya `vel.set(0, 0)` ile aniden donar.
   - Engel itmesi (`L915-L922`) `vel`'in engele doğru bileşenini sıfırlamadığı için ağaca/binaya yaslanınca `speed` yüksek kalır ve karakter duvara karşı koşma animasyonu + adım sesi oynatmaya devam eder.
   - Kara yüksekliği `World.ts:938`'de sabit `0` alınır (`pierAt ? PIER_Y : 0`); kumsal/göl eğiminde (`groundH = -0.09`) ayaklar havada kalır.
4. **Girdi Gecikmesi ve Dönüşte Yan/Ters Bakma (`World.ts:900, 929, 946`, `L668`):**
   - Hareket vektörü ham `this.yaw` yerine yumuşatılmış `this.smoothYaw` ile döner (`L900`), kamera gecikmesini harekete de taşır.
   - `this.facing = Math.atan2(this.vel.x, this.vel.y)` (`L929`) eski ivme vektörüne baktığı için keskin dönüşte karakter bir an yan/geri bakar.
   - `enterCleaning` (`L668`) `this.keys.clear()` çağırmaz; E'ye basarken yön tuşu basılıysa soyma çıkışında takılı kalabilir.
5. **Hissiz ve Hantal Tekne Kontrolü (`World.ts:843-855, 878-879`):**
   - İvmelenme ve durma aynı `0.9` üstel oranıyla yapılır (`L845`): tam hıza çıkmak `~2.5 sn`, durmak `>3.5 sn` sürer; aktif geri frenleme yoktur.
   - Dümen (`L846`) anlık açılıp kapanır (açısal atalet yok), dönüşte tekne hiç yana yatmaz (`roll` yalnızca dalga okur), sığ suya çarpınca `boatSpeed *= -0.3` ile yapay biçimde geri seker.

### Low-Poly İçinde Somut Düzeltmeler ve Sayısal Değerler

| Mekanik | Mevcut (`World.ts`) | Önerilen Somut Düzeltme ve Sayısal Değerler |
| --- | --- | --- |
| **Yürüme / Koşma hızı** | `WALK = 4.6`, `RUN = 8.2` m/s | `WALK = 4.4 m/s`, `RUN = 7.4 m/s` (oran `1.68×`, ada ve iskele ölçeğine uygun) |
| **İvme / Fren / Ters dönüş** | Üstel lerp: `rate = 11` (ivme), `13` (durma) → `0.63 m` kayma | Doğrusal sabit ivmeli hız güncellemesi (`moveToward`): **ivme `28 m/s²`** (`0.16 sn`), **ters/keskin dönüş (`dot < 0.2`) `48 m/s²`** (`0.14 sn`), **fren/sürtünme `34 m/s²`** (`0.13 sn`, `~0.28 m` keskin duruş) + `speed < 0.12` sıfırlama |
| **Yön projeksiyonu & yüz dönüşü** | `this.smoothYaw`, `facing = atan2(vel.x, vel.y)`, `rotRate = 12` | Hareket doğrudan `this.yaw` kullanır; `facing` hedef girdi vektörüne (`atan2(targetVx, targetVz)`) döner; karakter dönüş yumuşatması **`rate = 16 s⁻¹`** |
| **Adım senkronu (ayak kayması)** | `walkT += moved * 2.2` (adım `1.43 m`, +%45 kayma) | Yeni `0.80 m` bacakla fiziksel eşleşme: yürürken **`walkT += moved * 2.95`** (adım `1.06 m`, bacak salınımı `0.68 rad`), koşarken **`moved * 2.35`** (adım `1.34 m`, bacak `0.95 rad`, hafif yukarı sıçrama `0.045 m`) |
| **Kıyı & engel kayması** | Eksen-hizalı `(nx, z)` / `(x, nz)` denemesi, `vel` projeksiyonu yok | `groundH(x±0.25, z±0.25)` gradyanından kıyı normali `n` hesaplanıp teğet projeksiyon (`v - dot(v, n) * n`); engel itmesinde de `vel`'in içe bakan bileşeni sıfırlanır (duvarda koşma biter) |
| **Zemin Y takibi** | `pierAt ? PIER_Y : 0` (`rate = 12`) | `pierAt(x, z, 0.2) ? PIER_Y : Math.max(WATER_Y + 0.1, groundH(x, z))` (**`rate = 18 s⁻¹`**) |
| **Tekne fiziği (`updateBoat`)** | Tek `rate = 0.9`, anlık dümen `0.9 rad/s`, sıfır yatış, `*-0.3` sekme | Gaz **`rate = 1.8 s⁻¹`**, ters frenleme (`inp.y * speed < 0`) **`rate = 3.6 s⁻¹`**, su sürtünmesi **`rate = 1.1 s⁻¹`**; dümen açısal hızı `boatAngVel` (ivme **`6.5 s⁻¹`**, tavan **`1.25 rad/s`**, dururken `0.45 rad/s`); dönüş yatışı **`roll = -boatAngVel * clamp(speed/6, 0, 1) * 0.14 rad`**, burun kalkması **`-clamp(speed/12, 0, 1) * 0.08 rad`**; sığ kıyıda normal boyunca kayma |

---

## 6. Kamera (3. Şahıs, 1. Şahıs, Fare Kontrolü, Çarpışma ve Dinamik Tepki)

### İncelenen Dosyalar ve Fonksiyonlar
- `src/three/World.ts`: `camera` (`L60`), kamera alanları (`L106-L109`), `bind` (`L341-L367`), `toggleView` (`L382-L386`), `cameraClipDist` (`L979-L1025`), `updateCamera` (`L1026-L1070`)

### Teşhis Edilen Sorunlar

1. **Lastik Gibi Geride Kalan 3. Şahıs Takibi (`World.ts:1036`):**
   - `this.camPos.lerp(this.pos, 1 - Math.exp(-7.6 * dt))`: `8.2 m/s` koşarken kamera oyuncunun **`1.08 m` gerisinde** kalır! 1P'de `fpEye` doğrudan `this.pos`'u (`L1039`) okurken 3P'de gecikmeli `camPos` okunur; hareket hâlinde `V` ile görünüm değiştirince kamera öne fırlar.
2. **1. Şahısta Süngerimsi Fare Gecikmesi ve Pointer Lock Sıçrama Riski (`World.ts:360-365, 1028-1031`):**
   - `angK = 1 - Math.exp(-24 * dt)` (`L1028`) hem 3P hem 1P'de fareyi yumuşatır; 1P'de `~42 ms` zaman sabiti nişan ve etrafa bakmada hissedilir girdi gecikmesi (mouse lag) yaratır.
   - `e.movementX * 0.0032` / `e.movementY * 0.0028` (`L362-L364`) üst sınır olmadan işlenir; tarayıcılarda Pointer Lock geçişinde tek karede `500–1500 px` sıçrama gelirse kamera aniden 180°–360° döner.
   - 3P üst pitch sınırı `+0.35 rad` (`+20°`, `L364`) kamerayı zemin altına iter; `tpEye.y = Math.max(tpEye.y, tpFloor + 0.5)` (`L1050`) mesafeyi kısaltmadan yalnızca Y'yi kestiği için kamera çimenin içinde garip açıyla sürünür.
3. **İnce Direk ve Kasalarda Anlık Kamera Patlaması (`World.ts:979-1025, 1045`):**
   - `cameraClipDist` **her engeli** (`lampPost r = 0.25`, `crate r = 0.8`, `tree r = 0.5`) `5.5 m` yüksekliğinde katı duvar sayar (`L988`) ve `if (clippedDist < this.camDist) this.camDist = clippedDist;` (`L1045`) ile **tek karede** kamerayı oyuncunun ensesine (`0.65 m`) ışınlar! Sokak lambası yanından yürümek bile ekranı sarsar.
   - Ayrıca `scenery.obstacles` ve `village.obstacles` için tamamen aynı 18 satırlık döngü iki kez tekrar edilmiştir (`L986-L1023`).
4. **Kadraj Ortasına Oturan Kafa ve Hissiz Sabit Kamera (`World.ts:60, 382-386, 1042`):**
   - `target` tam merkezde `(0, 1.7, 0)` (şapkanın tepesi); sıfır omuz kaydırması olduğu için oyuncunun kafası tam ekran merkezindeki hedefi (iskele ucu, tezgâh, ağaç) örter.
   - `camera.fov` her modda sabit **`60°`** (`L60`): koşarken hız hissi, teknede açıklık hissi, olta nişanında odaklanma hissi yoktur.
   - 1P yürüyüşte hiç kafa salınımı (`head-bob`) yoktur; kamera ray üstünde kayan bir drone gibi hissettirir.
   - `toggleView()` (`L384`) her `V` basışında dikey açıyı zorla `0` veya `-0.28`'e sıfırlar.
   - Teknede (`mode === 'boat'`) kamera `boatYaw`'ı hiç takip etmez; `A/D` ile dönerken oyuncu sürekli fareyle kamerayı düzeltmek zorunda kalır.
   - Balta/kazma vuruşu, ısırma anı ve yakalamada hiç mikro kamera tepkisi (recoil/impulse) yoktur.

### Low-Poly İçinde Somut Düzeltmeler ve Sayısal Değerler

| Kamera Bileşeni | Mevcut (`World.ts`) | Önerilen Somut Düzeltme ve Sayısal Değerler |
| --- | --- | --- |
| **3P takip yumuşatma (`camPos`)** | Tek eksen `rate = 7.6 s⁻¹` (`1.08 m` geride) | Yatay (XZ) **`rate = 16 s⁻¹`** (koşuda lag `< 0.45 m`), dikey (Y) **`rate = 10 s⁻¹`** (iskele basamağında yumuşak geçiş) |
| **Fare bakış yumuşatma & koruma** | 1P ve 3P'de `rate = 24 s⁻¹`, spike sınırı yok | **1P (`view === 'fp'`): doğrudan 1:1** (`smoothYaw = yaw`, sıfır gecikme); **3P: `rate = 38 s⁻¹`**; her `mousemove` girdisi `clamp(movementX/Y, -120, 120)` ile sıçrama korumalı |
| **3P kadraj & omuz kaydırması** | Merkez `(0, 1.70, 0)`, `dist = 6.5` (`3.5–16`) | Hedef yüksekliği **`y = 1.52 m`** + sağ omuz kaydırması **`+0.32 m`** (FP/tekne/soyma modunda `0`'a yumuşar); varsayılan `targetDist = 5.8 m`, tekerlek aralığı `3.2–13.5 m` (adım `0.65 m`, yumuşatma `14 s⁻¹`) |
| **3P pitch & zemin klipsi** | `[-1.25, +0.35]`, yerde mesafe sabit | 3P pitch **`[-1.12, +0.18] rad`** (`-64°..+10°`); ışın `tpFloor + 0.55` altına inerse yatay mesafe ışın boyunca orantılı kısalır; `toggleView()` dikey açıyı sıfırlamak yerine yeni aralığa `clamp` eder |
| **Engel çarpışma (`cameraClipDist`)** | Tüm engeller (`r=0.25` lamba dahil), anlık snap (`0 ms`), `7 s⁻¹` çıkış | Yalnızca gerçek yapı/büyük kayaları tara (**`o.r >= 1.1` filtresi** — lamba, kasa, ince ağaç kamerayı zıplatmaz); içeri çekilme **`rate = 22 s⁻¹`**, dışarı açılma **`rate = 6.5 s⁻¹`**; tek yardımcı fonksiyonda birleştir |
| **Dinamik FOV (`camera.fov`)** | Sabit `60°` | Yumuşatma **`rate = 6 s⁻¹`**: yürüyüş **`58°`**, koşma **`63°`** (`+5°`), tekne tam hız **`65°`** (`+7°`), olta nişan/çekme **`53°`** (`-5°`), soyma tezgâhı **`50°`** (`-8°`) |
| **1P kafa salınımı & mikro-darbe** | Sıfır | 1P yürüyüşte: `dy = sin(walkT * 2) * 0.032 * moveAmp`, `dx = cos(walkT) * 0.016 * moveAmp` (olta modunda `0`); odun/taş vuruşu & ısırmada `0.03 m` kamera dürtüsü (`sönüm rate = 18 s⁻¹`) |
| **Tekne otomatik hizalama** | Yok | `|boatSpeed| > 1.2` ve son `1.2 sn` fare hareketi yoksa `yaw` yumuşakça `boatYaw`'a hizalanır (**`rate = 1.6 s⁻¹`**) |

---

## 7. Uygulama Sırası Önerisi (Sonraki Görevler İçin Harita)

1. **Adım A — Ortak Palet ve Işık/Post-FX Kalibrasyonu (`palette.ts`, `World.ts`):** Doygunluk (`1.14 → 0.98`), gündüz bloom (`0.28 → 0.06`), pozlama (`1.04 → 0.96`), gündüz/gece pencere ayrımı ve soluk kıyı paleti. (Tek başına tüm sahnenin çizgi film havasını %40 azaltır.)
2. **Adım B — Hareket ve Kamera Hissiyatı (`World.ts`):** Sabit ivme/fren (`28 / 48 / 34 m/s²`), ayak kayması senkronu, kıyı teğet kayması, 1P sıfır-gecikmeli fare, `o.r >= 1.1` akıllı kamera çarpışması, omuz kaydırması ve dinamik FOV.
3. **Adım C — Doğa: Çimen ve Ağaçlar (`scenery.ts`, `models.ts`):** 3 bıçaklı AO'lu çim demeti + karesel fırtına rüzgârı + saplı çiçekler; asimetrik çentikli çam, Y-dallı birleşik-AO yapraklı ağaç ve yaprak rüzgâr shader'ı.
4. **Adım D — İnsan ve Mimari (`models.ts`, `village.ts`):** 1:6.2 oranlı low-poly karakter (`receiveShadow = true`, allıksız/gülümsemesiz yüz), beşik çatılı/girintili pencereli 360° evler, sirk fırfırsız/sikkessiz kıyı pazarı ve mesafe-duyarlı etiketler.
