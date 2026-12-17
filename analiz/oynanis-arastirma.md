# Balıkhane — Oynanış Araştırması, Rakip Karşılaştırması ve Uygulama Şartnamesi (T1)

> **Metodoloji Notu:** Bu analizde web erişimi kullanılmamıştır; bilinen balık oyunlarına (Stardew Valley, Dredge, Webfishing, Cat Goes Fishing, Ridiculous Fishing, Fishing Planet, Animal Crossing: New Horizons, Dave the Diver) dair değerlendirmeler genel oyun tasarımı bilgisine dayanmaktadır. Mevcut oyun ("Balıkhane") analizi ise doğrudan depo içindeki kaynak koddan (`src/data/balance.ts`, `src/data/fish.ts`, `src/game/*.ts`, `src/three/minigames.ts`, `src/three/World.ts`, `src/ui/Panels.tsx`, `src/audio.ts`, `tools/denge-botu.ts`) ve kullanıcı kararlarından (`DECISIONS.md`) çıkarılmıştır.

---

## 1. Mevcut Kodun Kısa Röntgeni ve Tasarım Sınırları

### 1.1 `DECISIONS.md` Sınırları
- **Olsun:** 3D (1./3. kişi, low-poly); slot tabanlı köy/ray geliştirmeleri; NPC sınıf yükseltmesi; **tut → soy ya da soyma → sat → köyü geliştir** akışı; çeşitli mini oyunlar; olta sekmesi; tüketilebilir yem; gün-gece ve hava; kontratlar; çift para birimi (🪙 Sikke + 🦪 Deniz İncisi); çevrimdışı kazanç en fazla `%10`.
- **Olmasın (Kesin Eleme):** Tetris envanter, bayatlama/çürüme, pişirme/tütsü/konserve, karmaşık üretim zinciri, komşuluk bonuslu kasaba, yüzen üs, sualtı şehri, pasif tuzak/sepet.
- **Kısıt:** Ürün yönünü değiştiren öneriler görev olmaz, onay listesine yazılır.

### 1.2 Mevcut Oynanış Sistemleri (Doğrulanmış Kod Özeti)
- **Atış ve Çekme (`src/three/World.ts`, `src/three/minigames.ts`, `src/data/fish.ts`):**
  - Atış fazı (`aim`): `aimValue()` salınım barında `FISHING.sweet = [0.68, 0.86]` isabeti bekleme süresini yarılar (`×0.5`).
  - Isırma penceresi `1.4 sn`; `%2` ihtimalle tuhaf av (`weird`: şapka / şişede mektup / sandık).
  - Balık oltadan düşük seviyedeyse (`off < 0`) ve Dev/Altın/Patron değilse mini oyunsuz yakalanır.
  - 4 çekme mini oyunu (`MgInput = { held, tap, dir }`, `1/120 sn` sabit alt adım):
    1. `titrek` → **Takip (`BarGame`, 10 tür):** Dikey yerçekimli yeşil bant.
    2. `agir` → **Gerilim (`TensionGame`, 15 tür):** Yarım daire ibreyi `0.55 ± w/2` aralığında tutma (`>0.9` kopma, `<0.1` gevşeme).
    3. `duzenli` → **Ritim (`RhythmGame`, 12 tür):** Dönen ibre yeşil dilimdeyken tıkla (`%35` yön değişimi).
    4. `hamle` → **Hamle (`DashGame`, 13 tür):** `A/D` (veya ekran sol/sağ tık) yön refleksi.
  - **Patron (`BossGame`):** Her bölgenin 10. balığında (sv 10, 20, 30, 40, 50) 3 aşama art arda farklı mini oyunlar (`diff + stage * 0.5`).
  - **Temiz Av:** Hata sınırını aşmadan kazanınca `×1.2` değer (`CLEAN.cleanCatch`).
- **Soyma (`World.ts:688-813`):** Standart türlerde tempolu tık (kombo 0–20, `×(1 + combo/10)`), `SLICE_SHAPES` (`yassi`, `uzun`, `yilan`, `ahtapot`, `kalamar`) için sürükle-kes (`3×` güç). Normal soyma `×2.5`, kombo bozmadan temiz soyma `×3.0` (`CLEAN.tidyMult`).
- **Ekonomi ve Pazar (`src/data/balance.ts`, `src/game/logic.ts`, `src/game/tick.ts`, `src/game/actions.ts`):**
  - Taban fiyat: `basePrice(level) = 3 * 1.4^(level - 1)` (sv 1 = `3`, sv 10 ≈ `62`, sv 50 ≈ `4.3e7`).
  - Boylar (`SIZES`): Normal (`%80`, `1×`), İri (`%16`, `2.5×`), Dev (`%3.5`, `8×`), Altın (`%0.5`, `40×`).
  - Çarpanlar (`saleMult`): Pazar binası (`+5%/sv`), Müze (`+1%/tür`), Başarım (`+1%`), Şapka (`+2%`), Yetenek (`+10%/sv`), Bölge tam (`×1.1`), Kıyı özelliği (`zengin ×1.15`, `sakin ×0.95`), Günün Balığı (`fotd`, 20 dk'da bir tek tür, `×(2 + denizFeneri*0.5)`), NPC satıcı pazarlığı (`+2%/sv`).
  - Pazar doygunluğu (`marketBudget = 300 * 5^pazar`): Dakikalık tam fiyat tavanı, aşan kısım `%50`.
  - Kontratlar (`catch`, `clean`, `sell`, `catch_big` → Sikke + 1–2 İnci + İtibar) ve Lonca Siparişleri (`lonca >= 1`, 10 dk süre, toplu teslimat).
  - Malzeme piyasası (`wood/stone/iron`): Her alımda `surge +5%`, 20 sn'de `-1` düşer.
- **Yem ve Olta (`balance.ts:37-59`):** 4 olta modeli (`standart`, `hizli`, `sansli`, `usta`) + 3 ücretli yem (`solucan 20🪙`, `karides 80🪙`, `parlak 280🪙`, 10'lu paket, atışta 1 harcanır).
- **İlerleme ve Otomasyon:** 5 bölge (İskele, Göl, Kayalık Koy, Açık Deniz, Derin Çukur), 12 bina, 5 NPC sınıfı, ray hatları + ayıklayıcı + soyma makineleri, 4 tekne gövdesi + motor/fener/vinç, Göç (prestige, Köy sv 8, 7 kalıcı yetenek, 5 kıyı özelliği). Denge botu (`npm run denge`): `80.2 saat`, `olta 40`, `bıçak 30`, `köy 7`, `NPC 14`.
- **Oyun Hissi:** WebAudio ile 34 prosedürel ses + ortam sesleri + gece/gündüz pentatonik müzik; 4 parçacık havuzu; 3D kupa dönüşü, `fx-pop` bildirim patlamaları, 20 dk gün-gece + sis/yağmur/fırtına görselleri.

### 1.3 Mevcut Koddaki Temel Oynanış Boşlukları
1. **Minigame dağılımı ve ritim tekdüzeliği:** `agir` (15 tür) aşırı ağırlıklı. Mevcut 4 oyunun hiçbiri **faz geçişli (telegraph okuma + "çek / bırak" disiplini + karşı hamle penceresi)** bir balık savaşı sunmuyor; hepsi başından sonuna tek bir sabit döngüde ilerliyor.
2. **Aktif satış kararının sığlığı:** Pazarda yalnızca *negatif* bir fren (`marketBudget` doygunluğu) ve 20 dk'lık tek tür `fotd` var. Oyuncuya kısa döngüde "şu an Karides takayım / balıkları soyup satayım / hatasız av yapayım" dedirten **pozitif, kotalı, anlık bir pazar talebi** eksik.
3. **Yem ve hava-zaman etkileşiminin gizli kalması:** `World.ts:543-544` gece (`+15%`) ve fırtınada (`+100%`) boy çarpanı veriyor ama oyuncuya açıkça okunmuyor; sis (`fog`) oynanışa etki etmiyor; sabit fiyatlı yemler (`20/80/280🪙`) orta oyundan sonra maliyet anlamını yitiriyor.

---

## 2. Bilinen Balık Oyunları Karşılaştırması

| Oyun | Minigame (Atış & Çekme) | Ekonomi & Pazar | Yem & Ekipman | İlerleme & Koleksiyon | Oyun Hissi (Juice & Atmosfer) | Balıkhane ile Karşılaştırma |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Stardew Valley** | Yerçekimli dikey yeşil bar + **Hazine Sandığı** ikincil risk-ödül hedefi + Kusursuz Av. | Kalite kademesi (Normal–İridyum), meslek çarpanları, tütsü/havuz (bizde *Olmasın*). | Tüketilebilir yem + **Tackle (dayanıklılıklı şamandıra/kanca)** minigame fiziğini değiştirir. | Mevsim/saat/hava tür tablosu, Halkevi paketleri, Müze/koleksiyon. | **Kabarcıklı sıcak noktalar** (4× hızlı ısırma), keskin `!` uyarısı, atış güç barı. | `BarGame`, atış barı ve `cleanCatch` bizde var; **sıcak nokta** ve **ikincil risk-ödül hedefi** yok. |
| **Dredge** | Tür sınıfına göre farklılaşan kısa, keskin **sarkaç/çark/çift-yay** oyunları + **altın kritik dilimler** (büyük sıçrama). | Bayatlama + Tetris ambar (*Olmasın*), gece risk-ödülü, anomali varyantlar, tekne tamiri. | Karma yem (bölgede anlık sürü oluşturur), motor/fener/vinç, pasif yengeç sepeti (*Olmasın*). | Bölge açma, gövde/ekipman yükseltme, ansiklopedi, gizemli kalıntılar. | Çok keskin vuruş/kritik sesleri, gece/sis gerilimi, net görsel telegraph. | Tekne gövde/motor/fener/vinç ve gece fener şartı bizde var; **altın kritik vuruş penceresi** ve sis mekaniği eksik. |
| **Webfishing** | Basılı tutma + ani **direnç kilidi / hızlı tıkla kırma** (mash gate) faz geçişleri. | Yem kademesi → kalite eşiği, tür×kalite koleksiyonu, hızlı görevler, yağmur bonusu. | Kademeli tüketilebilir yemler (ucuzdan pahalıya nadirlik/kalite açar), olta güç/hız/şans. | Rütbe, kozmetik şapka/giysi, sosyal çok oyunculu lobi (*Ürün yönü dışı*). | Çok tatmin edici tık-tık-ÇAT ses eğrisi, net boyut/değer kutlaması. | `meta.log[level][z]`, kontrat ve şapka bizde var; **faz geçişli direnç kırılması** ve ölçeklenen yem değeri yok. |
| **Cat Goes Fishing** | Kancayı suda indir/kaldır, **balığın yeme yaklaşmasını izle**, küçük balığı **canlı yem** yapıp dev çek. | Boyuta göre fiyat, tekne + radar/sonar, görevlerden şapka ödülü. | Derinlik ağırlıkları, canlı yem zinciri, bomba/roket (*Ürün yönü dışı*). | Kıyıdan açığa derinlik katmanları, büyük avcı/patron balıklar. | Su altı gölge-kanca gerilimi, balığın takibi ve ani ısırması. | Bizde `band4/band5` derinlik bantları ve patronlar var; `shadowFish` sadece dekoratif, etkileşimsiz. |
| **Ridiculous Fishing** | 3 faz: derinliğe in (kaçın) → yukarıda topla → havada vur (*3. faz ürün yönü dışı*). | Tek seferde toplu av + hızlı nakit + ekipman harcaması. | Misina uzunluğu, arcade aletler (*Ürün yönü dışı*). | Yeni denizler, giysiler, ansiklopedi. | Abartılı parçacık, pitch artışı, yüksek tempo nakit patlaması. | Bizde `scrape` pitch artışı ve `fx-pop` var; çekme mini oyunlarında kombo/tempo sıçraması zayıf. |
| **Fishing Planet** | **Çek-Bırak (Pump & Reel)** ve kalama (drag) yönetimi: balık **koşarken** bırak, **yorulunca** sar! | Lisans, seyahat harcı, yıpranma (*Ürün yönü dışı*); kupa/rekor ağırlık primi, turnuva. | Geniş yem/sahte/hava/saat uyumu matrisi. | Bölge ve ekipman kademeleri, zorluk bazlı itibar/XP. | Makara cırcırının gerilime göre hızlanması, **kamışın gerilimle eğilmesi**. | `TensionGame` sabit orta yay tutuyor; **balığın koşma/yorulma fazları** ve **3D kamış eğilmesi** yok. |
| **Animal Crossing / Dave the Diver** | Gölgeleri okuma, kısa QTE çeşitliliği (zıpkın/sualtı üssü *Olmasın*). | **Üst üste hatasız av serisi**, Müze bağışı, turnuva/özel alıcı talebi (restoran *Olmasın*). | Hava/saat bazlı nadir avlar, sade yem (balık yemi = anında spawn). | Tam ansiklopedi, Müze sergisi, mevsimsel/günlük çeşitlilik. | Net gölge boyu beklentisi, kutlama jingle'ı, anlık olay gecesi. | Müze (`muze`) ve fırtına bonusu bizde var; **özel alıcı talebi / dinamik pazar kotası** eksik. |

---

## 3. Elenen Adaylar (`DECISIONS.md` ve Ürün Yönü Filtresi)

Aşağıdaki mekanikler `DECISIONS.md` **"Olmasın"** listesine veya **"Ürün yönünü değiştiren öneriler görev olmaz, onay listesine yazılır"** kuralına takıldığı için elenmiştir:

| Aday Mekanik | Kaynak Oyun | Eleme Nedeni | Karar |
| :--- | :--- | :--- | :--- |
| Tetris / ızgara ambar envanteri | Dredge | `DECISIONS.md` **Olmasın**: *"Tetris envanter"* | **Elendi** |
| Balık bayatlama / çürüme & buz kutusu | Dredge | `DECISIONS.md` **Olmasın**: *"bayatlama/çürüme"* | **Elendi** |
| Balık pişirme, tütsüleme, konserve, suşi restoranı | Stardew, Dave the Diver | `DECISIONS.md` **Olmasın**: *"pişirme/tütsü/konserve, karmaşık üretim zinciri"* | **Elendi** |
| Pasif yengeç sepeti / sabit balık tuzağı | Stardew, Dredge | `DECISIONS.md` **Olmasın**: *"pasif tuzak/sepet"* | **Elendi** |
| Sualtı dalışı / zıpkın / yüzen üs / sualtı şehri | Dave the Diver | `DECISIONS.md` **Olmasın**: *"yüzen üs, sualtı şehri"* | **Elendi** |
| Komşuluk bonuslu kasaba yerleşimi | Şehir kurma / Stardew | `DECISIONS.md` **Olmasın**: *"Komşuluk bonuslu kasaba"* | **Elendi** |
| Çok oyunculu sosyal lobi ve oyuncu takası | Webfishing | Ürün yönü değişikliği (sunucusuz tek dosya tarayıcı oyunu) | **Elendi → Onay listesi** |
| Havaya fırlatıp silahla vurma (arcade faz) | Ridiculous Fishing | Ürün yönü değişikliği (sakin balıkçı köyü tonuna aykırı) | **Elendi → Onay listesi** |
| Ekipman yıpranması, av lisansı ve seyahat harcı | Fishing Planet | Ürün yönü değişikliği (gereksiz bakım/ceza sürtünmesi) | **Elendi → Onay listesi** |
| 3D su altı kanca fiziği / canlı yem avcılığı | Cat Goes Fishing | Ürün yönü & kapsam değişikliği (yeni su altı kamera/AI motoru) | **Elendi → Onay listesi** |

---

## 4. Geçerli Adayların Etki / İş Puanlaması

Puanlama ölçeği: **Etki (1–5)** (oynanış çeşitliliği, oyuncu kararı, oyun hissi), **İş (1–5)** (kod riski, dosya sayısı, denge/kayıt maliyeti), **Skor = Etki / İş**.

| Sıra | Kod | Aday Mekanik | Kategori | Kaynak Oyun(lar) | Etki | İş | Skor | Kısa Değerlendirme |
| :---: | :---: | :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **1** | **M1** | **Koşu & Çekiş (`ExhaustGame` — Telegraph + Bırak/Çek + Kritik Vuruş)** | **Minigame** | Fishing Planet, Dredge, Webfishing | **5** | **2** | **2.50** | **SEÇİLDİ (Minigame).** Mevcut 4 oyundan tamamen farklı faz-okuma ve disiplin hissi; yeni tuş gerektirmez (`held` + `tap`); 50 balığı 5×10 dengeler. |
| **2** | **E1** | **Pazar Talebi (Kotalı Dinamik Alıcı Primi + Doygunluk Rahatlaması)** | **Ekonomi** | Dredge, Stardew, Animal Crossing | **5** | **2** | **2.50** | **SEÇİLDİ (Ekonomi).** Yem, soyma, temiz av ve pazar doygunluğunu tek döngüde bağlar; sadece manuel satışta çalışır, `denge-botu`nu bozmaz. |
| 3 | H1 | 3D Kamış Eğilmesi + Gerilime Göre Makara Sesi (Pitch/Hız) | Oyun Hissi | Fishing Planet, Dredge | 4 | 2 | 2.00 | Yüksek dokunsal kalite; `World.ts` + `audio.ts` odaklı, sonraki küçük cilalama görevine çok uygun. |
| 4 | Y1 | Bölgeye Ölçeklenen İleri Yemler / Canlı Yem Kademesi | Yem | Webfishing, Stardew | 4 | 2 | 2.00 | Geç oyunda 280🪙 yemlerin anlamını korur; tek başına yeni ekonomi döngüsü değil, veri genişletmesi. |
| 5 | E2 | Av Serisi ("Sıcak Olta" — Kaçırmadan 3/5/10 Av Primi) | Ekonomi / His | Animal Crossing, Webfishing | 3 | 1.5 | 2.00 | Basit ve ödüllendirici, ancak pazar/harcama kararı üretmez; `E1` kadar derin değil. |
| 6 | H2 | Suda Geçici Kabarcık / Sürü Noktası (Hızlı Isırma + İri Şansı) | Oyun Hissi | Stardew Valley, Dredge | 4 | 3 | 1.33 | 3D su üstünde tıklanabilir/hedeflenebilir hedef ekler; atış nişanını (`castTo`) değiştirdiği için işi orta-yüksek. |
| 7 | M2 | Takip Oyununda İkincil Hazine Sandığı (Risk-Ödül Hedefi) | Minigame | Stardew Valley | 3 | 2.5 | 1.20 | Yalnızca `BarGame`'i (10 türü) etkiler; bağımsız yeni bir minigame değildir. |
| 8 | İ1 | Hava/Vakit İpuçlu Ansiklopedi ve Sis/Yağmur Özel Primi | İlerleme | Stardew, Dredge, Webfishing | 3 | 2.5 | 1.20 | Sis ve yağmuru görünür kılar ama ekonomi/minigame ekseninde ikincil kalır. |
| 9 | Y2 | Dayanıklılıklı Olta Aksesuarı (Tackle: Mantar/Ağır Kurşun) | Yem / Ekipman | Stardew Valley | 4 | 3.5 | 1.14 | Yeni ekipman slotu + dayanıklılık takibi + tüm mini oyunlara ayrı kanca gerektirir. |
| 10 | M3 | Yatay Akıntı Tüneli (`A/D` Basılı Tutma) | Minigame | Cat Goes Fishing, Dredge | 3 | 3 | 1.00 | Yeni `dirHeld` girdisi ister ve his olarak `BarGame` (hedef takip) ile kısmen örtüşür. |

---

## 5. Seçilen Mekanikler ve Uygulanabilir Şartname (Claude Kararı)

Aşağıdaki **1 yeni minigame** ve **1 küçük ekonomi mekaniği**, `DECISIONS.md` kurallarına tam uyumlu, mevcut kod mimarisine en az sürtünmeyle oturan ve birbirini doğrudan güçlendiren çift olarak seçilmiştir.

---

### Şartname 1 — Yeni Minigame: **Koşu & Çekiş (`ExhaustGame`, `Behavior = 'direncli'`)**

#### 5.1.1 Tasarım Özeti ve Neden Seçildiği
- **İlham:** *Fishing Planet* (balık koşarken kalama bırakma / yorulunca sarma) + *Dredge* (kritik altın vuruş penceresi) + *Webfishing* (net faz değişimleri).
- **Mevcut 4 Oyundan Farkı:**
  - `Takip` (`BarGame`): yerçekimli dikey pozisyon takibi.
  - `Gerilim` (`TensionGame`): sürekli orta yayda mikro-dengeleme (faz/uyarı yok).
  - `Ritim` (`RhythmGame`): dönen çarkta tek tık.
  - `Hamle` (`DashGame`): `A/D` yön refleksi.
  - **`Koşu & Çekiş` (`ExhaustGame`):** **Telegraph okuma → Kırmızıda bırakma disiplini → Koşu bitiminde altın karşı-vuruş (`tap`) → Yeşilde çekme**. Yeni tuş veya fare hareketi gerektirmez; mevcut `MgInput` (`held`, `tap`) ile tam çalışır.

#### 5.1.2 Kurallar ve Durum Makinesi
Sabit `1/120 sn` alt adımlı (`steppedUpdate`) 4 fazlı döngü: **`pull` → `warn` → `run` → `counter` → `pull`**.

- **Başlangıç Değerleri:**
  - `progress = 0.12` (kazanma: `progress >= 1`, kaybetme: `progress <= 0` veya `tension >= 1`)
  - `tension = 0` (`0–1` arası)
  - `badHold = 0` (kırmızı koşu fazında toplam basılı tutma süresi)
  - `clean = true` (`badHold > 0.25` olursa `false`)
  - `tol = 1 + p.line * 0.08` (Misina `0 → 20` yükseldikçe kırmızı gerilim toleransı `1.0× → 2.6×` artar)
  - `phase = 'pull'`, `phaseT = clamp(1.5 / Math.sqrt(agility(p)), 0.95, 1.85)`

- **Fazlar ve Sayısal Formüller** (mevcut `tight(p)`, `agility(p)`, `need(p)`, `speed(p)` yardımcılarını kullanır):
  1. **`pull` (Yeşil — Balık Yorgun: ÇEK):**
     - Süre (sonraki döngülerde): `clamp((1.35 + Math.random() * 0.85) / Math.sqrt(agility(p)) * Math.max(0.85, p.easy), 0.9, 2.3)` sn.
     - `sub.held === true`:
       - `progress += (0.34 * speed(p) / need(p)) * s`
       - `tension = Math.max(0, tension - 0.55 * s)`
     - `sub.held === false`:
       - `progress -= 0.08 * (1 - p.line * 0.02) * s`
       - `tension = Math.max(0, tension - 0.95 * s)`
     - `phaseT <= 0` olunca → `phase = 'warn'`, `phaseT = clamp(0.58 * Math.sqrt(tight(p)), 0.36, 0.70)` sn, `sfx('tick')`.
  2. **`warn` (Sarı — Uyarı / Telegraph: BIRAKMAYA HAZIRLAN):**
     - En az `0.36 sn` adil insan tepkisi süresi tanır.
     - `progress` değişmez. `sub.held` ise `tension = Math.min(0.95, tension + (0.15 / tol) * s)` (bu fazda kopma olmaz, `clean` bozulmaz); bırakılmışsa `tension = Math.max(0, tension - 0.7 * s)`.
     - `phaseT <= 0` olunca → `phase = 'run'`, `phaseT = clamp((0.95 + Math.random() * 0.70) * Math.min(1.45, agility(p)), 0.85, 2.15)` sn, `sfx('splash')`.
  3. **`run` (Kırmızı — Balık Koşuyor: BIRAK!):**
     - `sub.held === true`:
       - `tension += (1.15 * agility(p) / tol) * s`
       - `badHold += s`; `if (badHold > 0.25) clean = false`
       - `tension > 0.6` iken saniyede 8 kez `sfx('tick')` çalar (`TensionGame` ile aynı ritim).
       - `tension >= 1` → `done = 'lose'`, `loseText = 'Balık koşarken çektin: misina koptu!'`.
     - `sub.held === false`:
       - `tension = Math.max(0, tension - 0.85 * s)`
       - `progress = Math.max(0.02, progress - 0.04 * s)` (bırakmak asla doğrudan yenilgi vermez).
     - `phaseT <= 0` olunca → `phase = 'counter'`, `counterDur = clamp(0.85 * Math.sqrt(tight(p)), 0.48, 1.0)` sn, `phaseT = counterDur`, `sfx('pop')`.
  4. **`counter` (Altın — Yüzey Nefesi: KRİTİK TIK!):**
     - Oyuncu `sub.tap` yaparsa:
       - `progress += (0.18 * speed(p)) / need(p)`
       - `tension = Math.max(0, tension - 0.25)`
       - `flash = 1` (altın parlama), `sfx('hit')`
       - Hemen `phase = 'pull'` fazına geçer.
     - Oyuncu tıklamazsa `phaseT <= 0` olunca **cezasız** biçimde `phase = 'pull'` fazına geçer.
  - **Bitiş Kontrolü (her alt adım sonunda):**
    - `if (progress >= 1) done = 'win'`
    - `else if (progress <= 0) { done = 'lose'; loseText = 'Balığı çekmedin: uzaklaşıp kurtuldu.'; }`

- **Beklenen Süre ve Denge:**
  - Aynı seviye Normal balık (`diff=0, z=0`): ~`4.2–5.2 sn` (mevcut `BarGame`/`TensionGame` ile uyumlu).
  - Zor/Dev balık (`diff=2, z=2`): ~`10–12 sn`, 3 koşu döngüsü, kritik vuruşla ~2 sn hızlanma.
  - `Makara (reel)` çekme ve kritik vuruş gücünü artırır + `warn`/`counter` penceresini genişletir; `Misina (line)` kırmızı kopma toleransını `2.6×`'a kadar çıkarır.

#### 5.1.3 Arayüz ve Görsel Yerleşim (`draw()` — 2D Overlay)
- Mevcut `panel`, `progressBar`, `tensionMeter`, `badge` yardımcılarını kullanır (ekranın sağ-orta tarafında, `W / 2 + min(260, W * 0.3)` merkezli `230 × 270 px` kart):
  - **Üst durum rozeti (`badge`):**
    - `pull`: Yeşil — `ÇEK! (BASILI TUT)`
    - `warn`: Sarı — `UYARI · BIRAK!` (titreyen kenarlık)
    - `run`: Kırmızı — `KOŞUYOR · BIRAK!`
    - `counter`: Altın — `★ ŞİMDİ TIKLA! (+KRİTİK)` (azalan zaman çubuğu ile)
  - **Orta arena:** Balık küçük resmi (`thumb`), `pull`'da sola/yakına çekilir, `run`'da sağa titreyerek fırlar, `counter`'da etrafında daralan altın halka çizilir.
  - **Alt gerilim çubuğu (`tensionMeter`):** `MİSİNA GERİLİMİ %X` (kırmızı eşik `%75` işaretli).
  - **Sağ ilerleme çubuğu (`progressBar`):** Mevcut standart `0–100%` dikey bar.
- `hint`: `'Yeşilde basılı tut: çek · Kırmızıda bırak · Altında tıkla'`

#### 5.1.4 50 Balık Türünde Dengeli Davranış Dağılımı (`10 / 10 / 10 / 10 / 10`)
Mevcut dağılım `titrek: 10, duzenli: 12, agir: 15, hamle: 13` şeklindedir. Her bölgeden **2 tür** (toplam 10 tür: `5 agir`, `3 hamle`, `2 duzenli`) `'direncli'` yapılarak tüm 5 davranış **tam 10'ar türe** eşitlenir:

| Bölge | `'direncli'` Olacak Türler (Eski → Yeni) | Bölge İçi Gerekçe |
| :--- | :--- | :--- |
| 0 · İskele | `mezgit` (sv 7, `duzenli` → `direncli`), `kefal` (sv 9, `agir` → `direncli`) | Oyuncu ilk bölgede (sv 7'den itibaren) yeni oyunu tanır. |
| 1 · Göl | `sazan` (sv 15, `agir` → `direncli`), `turna` (sv 18, `hamle` → `direncli`) | İnatçı ve ani kaçışlı tatlısu türleri. |
| 2 · Kayalık Koy | `sarpa` (sv 22, `duzenli` → `direncli`), `sinarit` (sv 28, `agir` → `direncli`) | Kayalıkta sert direnç yapan kıyı avcıları. |
| 3 · Açık Deniz | `akya` (sv 35, `hamle` → `direncli`), `orkinos` (sv 40 **Patron**, `agir` → `direncli`) | Dev Orkinos patronunun ilk aşaması Koşu & Çekiş olur. |
| 4 · Derin Çukur | `mersin` (sv 43, `agir` → `direncli`), `camgoz` (sv 46, `hamle` → `direncli`) | Derin su ağır ve güçlü avcıları. |

#### 5.1.5 Değişecek Dosyalar (Minigame)
1. **`src/data/fish.ts`**
   - `Behavior` tipine `'direncli'` eklenir (`export type Behavior = 'titrek' | 'agir' | 'duzenli' | 'hamle' | 'direncli';`).
   - Yukarıdaki 10 türün `RAW` tablosundaki davranış değeri `'direncli'` yapılır.
2. **`src/three/minigames.ts`**
   - `ExhaustGame` sınıfı (`implements Minigame`) eklenir.
   - `single(b, p)` switch/if zincirine `b === 'direncli' ? new ExhaustGame(p)` eklenir.
   - `BossGame` içindeki `all: Behavior[]` dizisine `'direncli'` eklenir (patron 5 davranıştan ilkini + rastgele/sıralı 2 diğerini oynatır).
3. **`src/three/World.ts`** *(Opsiyonel / gerekmez)*
   - `MgInput` zaten `held` ve `tap` sağladığı için girdi kodunda değişiklik gerekmez. (Yalnızca `this.phase === 'reeling'` iken `activeName` kontrolü `Hamle`'ye özeldir; `ExhaustGame` etkilenmez.)
4. **Kayıt ve Denge Botu Etkisi:** `Game` kayıt şemasına hiç dokunmaz; `tools/denge-botu.ts` doğrudan etkilenmez.

---

### Şartname 2 — Küçük Ekonomi Mekaniği: **Pazar Talebi (Kotalı Dinamik Alıcı Primi — `MarketDemand`)**

#### 5.2.1 Tasarım Özeti ve Neden Seçildiği
- **İlham:** *Dredge* / *Stardew Valley* / *Animal Crossing* özel alıcı talepleri.
- **Mevcut Ekonomiyle Farkı ve Sinerjisi:**
  - *Günün Balığı (`fotd`)* 20 dk'da bir tek bir türü (`×2–×4`) etkiler (NPC dahil).
  - *Lonca Siparişleri (`orders`)* Köy sv 4 (Lonca) sonrası açılır ve "tam N adet sv K balığı tek seferde teslim et" şartı koşar.
  - *Kontratlar (`contract`)* görev ilerlemesidir (Sikke + İnci).
  - **`Pazar Talebi` (`g.demand`):** **1. dakikadan itibaren Pazar'da aktif**, **5 dakikalık (300 sn)** dönen, **kota sınırlı (8–20 balık)** bir **aktif satış fiyat primi**dir. Tek balık satsan bile işler; oyuncuyu *yem seçmeye (`Karides`/`Parlak`), balığı tezgâhta soymaya veya mini oyunda hatasız (`clean`) oynamaya* teşvik eder. Kota tamamen dolunca **Pazar doygunluğunu (`g.mUsed`) yarılar** ve küçük bir itibar primi verir!

#### 5.2.2 Kurallar ve Sayısal Tablo
- **Sabitler (`src/data/balance.ts` — `DEMAND`):**
  - `duration: 300` sn (5 dk — oyun gününün 1/4'ü)
  - `cooldown: 60` sn (kota erken dolunca yeni alıcı gelme süresi)
  - `quotaBase: 8`, `quotaStep: 2` (her 4 olta seviyesinde +2, tavan `20`):
    $$\text{quota}(g) = 8 + \min\!\left(12,\; \left\lfloor\frac{\text{rod.lvl}}{4}\right\rfloor \times 2\right)$$
  - `satRelief: 0.5` (kota dolunca `g.mUsed *= 0.5`)
  - **4 Talep Tipi:**

| `kind` | Koşul (Havuzda Olma) | Eşleşen Balık (`pk(key)`) | Fiyat Çarpanı (`mult`) | Oyuncuyu Yönlendirdiği Karar |
| :--- | :--- | :--- | :---: | :--- |
| `'big'` | Her zaman | `p.z >= 1` (İri, Dev, Altın) | **`×1.40`** | Karides / Parlak Yem tak, fırtına/gece avlan |
| `'clean_catch'` | Her zaman | `p.a === 1` (★ Temiz Av) | **`×1.45`** | Mini oyunda hatasız (`clean`) oynamaya odaklan |
| `'cleaned'` | `g.benches > 0` | `p.k !== 'r'` (`s` veya `t`) | **`×1.35`** | Çiğ satmak yerine tezgâhta soy |
| `'behavior'` | `g.rod.lvl >= 3` | `fishByLevel(p.level).behavior === d.behavior` | **`×1.35`** | İlgili çekme karakterli türleri/bölgeyi hedefle (5 davranıştan 1'i, yeni `'direncli'` dahil!) |

- **Satış ve Hesaplama Kuralı (`act.sell`):**
  - **Kapsam:** Yalnızca oyuncunun manuel satışında (`act.sell(g, 'kova' | 'market', ...)`) geçerlidir. `tick.ts` içindeki NPC satıcı döngüsü bu kotayı **tüketmez ve primi almaz** (böylece pasif idle hattında enflasyon oluşmaz ve oyuncunun kotasını NPC çalmaz!).
  - **Öncelik Sırası:** `act.sell` içinde satılacak anahtarlar `rawValue(b) - rawValue(a)` (en değerliden ucuza) sıralanır; kota kalanı (`rem = d.quota - d.sold`) otomatik olarak **en değerli eşleşen balıklara** uygulanır.
  - **Değer Formülü:**
    - Eşleşen yığından `bonusN = Math.min(count, rem)` adet balık `keyValue(g, k) * d.mult` değerinde, kalan `count - bonusN` balık normal `keyValue(g, k)` değerinde toplanır.
    - Toplam tutar mevcut `marketPay(g, total)` üzerinden ödenir (`marketBudget` kuralı korunur).
  - **Kota Tamamlama Ödülü (`d.sold >= d.quota`):**
    - İtibar: `repGain = 3 + regionOfLevel(g.rod.lvl) * 2` (`3` → `11` itibar).
    - Pazar doygunluğu rahatlaması: `g.mUsed *= 0.5`.
    - `g.demand = null; g.demandCd = DEMAND.cooldown` (60 sn sonra yeni talep gelir).
    - Bildirim & ses: `toast("📣 Pazar talebi doldu! +${repGain} itibar · pazar doygunluğu yarılandı")`, `sfx('fanfare')`.
  - **Süre Dolumu (`tick.ts`):**
    - `g.demand` varsa `g.demand.left -= dt`; `<= 0` olunca önceki `kind` tekrar edilmeyecek şekilde hemen yeni `MarketDemand` üretilir.
    - `g.demand === null` ise `g.demandCd -= dt`; `<= 0` olunca yeni `MarketDemand` üretilir.

#### 5.2.3 Veri Şeması ve Kayıt Uyumluluğu
```ts
// src/game/state.ts
export type DemandKind = 'cleaned' | 'big' | 'clean_catch' | 'behavior';
export interface MarketDemand {
  kind: DemandKind;
  behavior?: Behavior; // yalnızca kind === 'behavior' iken
  mult: number;
  quota: number;
  sold: number;
  left: number; // sn
}
// Game arayüzüne eklenen 2 alan:
// demand: MarketDemand | null;
// demandCd: number;
```
- `v: 2` kayıt sürümü değişmez. Eski kayıtlar `store.ts:fill()` + `sanitizeGame()` ile yüklendiğinde `demand: null, demandCd: 0` gelir ve `ensureDemand(g)` ilk talebi otomatik başlatır.

#### 5.2.4 Denge Botu (`npm run denge`) Etki Analizi
- `tick.ts` NPC satışı (`sellerRate`) bu bonusu almadığı için geç oyundaki (saat 15–80) NPC ekonomisi ve akış oranları (`tutulan/taşınan/soyulan/satılan`) **sıfır sapmayla korunur**.
- Erken/orta oyunda oyuncunun manuel satışlarında kota `8–20 balık / 5 dk` ile sınırlı olduğundan, pasif oynayan botta ortalama toplam sikke artışı `< %8` civarında kalır; buna karşılık talebe göre yem/soyma/temiz av seçen aktif oyuncu 5 dakikada bir anlamlı `+%35–%45` prim ve doygunluk sıfırlaması kazanır.
- Çevrimdışı kazanç (`simulateAway`) `tick()` çalıştırdığı için `%10` sınırına dokunmaz.

#### 5.2.5 Değişecek Dosyalar (Ekonomi)
1. **`src/data/balance.ts`**
   - `DEMAND` sabit tablosu (`duration: 300`, `cooldown: 60`, `quotaBase: 8`, `quotaStep: 2`, `quotaMax: 20`, `satRelief: 0.5`, 4 tipin çarpan ve metinleri) eklenir.
2. **`src/game/state.ts`**
   - `DemandKind`, `MarketDemand` tipleri ve `Game` içine `demand: MarketDemand | null`, `demandCd: number` alanları eklenir; `freshGame()` içinde varsayılanlanır.
3. **`src/game/logic.ts`**
   - `demandQuota(g)`, `demandMatches(d, key)`, `demandLabel(d)` saf yardımcı fonksiyonları eklenir.
4. **`src/game/tick.ts`**
   - `rollDemand(g, rnd?)` ve `ensureDemand(g, rnd?)` eklenir; `tick()` 6. bölümde (gün/siparişler) `g.demand.left` ve `g.demandCd` sayaçları güncellenir.
5. **`src/game/actions.ts`**
   - `act.sell()` içinde yığınlar `rawValue` azalan sırayla dönülerek `demandMatches` eşleşenlere kalan kota kadar `d.mult` uygulanır; kota dolunca `addRep`, `g.mUsed *= DEMAND.satRelief`, `g.demand = null`, `g.demandCd = DEMAND.cooldown` çalıştırılır.
   - `act.migrate()` içinde yeni oyun için `ensureDemand(ng)` çağrılır.
6. **`src/game/store.ts`**
   - `sanitizeDemand(raw)` eklenir; `sanitizeGame()` içinde `g.demand` / `g.demandCd` doğrulanır ve `load()` / `resetAll()` içinde `ensureDemand(g)` çağrılır.
7. **`src/ui/Panels.tsx` ve `src/App.tsx`**
   - `Pazar` panelinde (`Panels.tsx:488+`) "Pazar doygunluğu"nun üstüne **Pazar Talebi** kartı (talep adı, `×1.35–×1.45` rozeti, `sold/quota` ilerleme çubuğu, kalan `dk:sn` sayacı) eklenir; `Stacks` satırında eşleşen balıklara `· talep ×1.35` etiketi basılır.
   - `Pano` sekmesine (`Panels.tsx:368`) Günün Balığı altına 1 satırlık aktif Pazar Talebi özeti eklenir (oyuncu pazara gitmeden görebilir).

---

## 6. Uygulama Sırası ve Doğrulama Kontrol Listesi (Sonraki Görevler İçin)

1. **Minigame Uygulaması:** `src/data/fish.ts` + `src/three/minigames.ts` → `npm run build` ile tip/derleme kontrolü → tarayıcıda sv 7 `Mezgit` veya `balikhane.debug` ile `Koşu & Çekiş` fazlarının (yeşil/sarı/kırmızı/altın, kopma, kaçış, temiz av, Orkinos patronu) elle doğrulanması.
2. **Ekonomi Uygulaması:** `balance.ts` → `state.ts` → `logic.ts` → `tick.ts` → `actions.ts` → `store.ts` → `Panels.tsx` → `npm run build` ve `npm run denge` çalıştırılarak:
   - Eski v2 kaydının hatasız yüklendiği (`sanitizeGame`),
   - Manuel satışta kotanın en değerli eşleşen balıklara işlediği, kota dolunca `mUsed`'un yarılandığı ve NPC satıcısının kotayı harcamadığı,
   - `npm run denge` çıktısının 80 saatlik ölçek ve akış dengesini koruduğu doğrulanır.
