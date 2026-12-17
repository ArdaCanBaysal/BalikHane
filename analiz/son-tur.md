# Balıkhane — Son Tur Öncelikli Düzeltme Planı (T13)

> **Kapsam ve Doğrulama Yöntemi:** Bu belge, `analiz/oynanis-sonuc.md` (T10) raporundaki tüm açık oynanış bulgularının güncel kaynak kodla (`src/game/actions.ts`, `src/game/logic.ts`, `src/game/tick.ts`, `src/game/state.ts`, `src/game/store.ts`, `src/data/balance.ts`, `src/data/fish.ts`, `src/three/World.ts`, `src/three/fishing.ts`, `src/three/models.ts`, `src/three/minigames.ts`, `src/ui/Panels.tsx`, `src/App.tsx`, `src/audio.ts`, `tools/denge-botu.ts`) ve `DECISIONS.md` kararlarıyla satır satır karşılaştırılmasına dayanır. Bu görevde kaynak koda dokunulmamış, komut çalıştırılmamış ve yeni paket eklenmemiştir.

---

## 1. `analiz/oynanis-sonuc.md` Açık Bulgularının Güncel Kodla Karşılaştırması

Güncel kod okunduğunda `oynanis-sonuc.md` içinde açık bırakılan bulguların tamamının **hâlâ açık** olduğu doğrulanmıştır. Aşağıdaki tablo her bulgunun mevcut kod kanıtını, oynanış etkisini ve son turdaki öncelik kararını özetler:

| # | `oynanis-sonuc.md` Açık Bulgusu | Güncel Kod Durumu (Doğrulanan Kanıt) | Oynanış / Denge Etkisi | Son Tur Kararı |
| :-: | :--- | :--- | :---: | :---: |
| 1 | **Pazar Talebi (`MarketDemand`) kota sonrası tekrar tetiklenme + satış sırası + `benches === 0` + görünürlük** (§3.1, §3.2) | **Açık.** `src/game/actions.ts:211-220` kota dolunca talebi kapatmıyor; `L195` `Object.keys(s)` sırasız; `src/game/tick.ts:13, 21-24` `benches === 0` iken `'cleaned'` seçebiliyor; `src/ui/Panels.tsx:56-76, 351-396` talep etiketi/Pano özeti yok. | **Kritik** (her satışta tekrar itibar + doygunluk yarılanması; denge botu `50.0 sa`'te Göç açıyor) | **Öncelik 1 (Seçildi)** |
| 2 | **Yem ekonomisi (`baitExtraIncome` `/ waitMult` hatası, `Solucan` negatif getirisi) ve seviye-sınırsız `baitTargets`** (§2.3, §2.4) | **Açık.** `src/game/logic.ts:127` `baitValue / def.waitMult` şişirmesi duruyor; `src/data/balance.ts:61` `solucan` (`sizeBoost: 0.55`, `1 🪙/yem`, Derin Çukur hedefi yok); `src/three/fishing.ts:19-24` `baitTargets` `g.rod.lvl`'e bakmıyor (sv 1 oltayla sv 10 patron geliyor); `src/ui/Panels.tsx:123-124` kilitli bölgeleri ve eksi getiriyi uyarı olmadan gösteriyor. | **Yüksek** (Kullanıcı şikâyeti #3 `Kısmen` + erken oyunda patron/zorluk sıçraması) | **Öncelik 2 (Seçildi)** |
| 3 | **FPS kamera geçiş pürüzleri (`toggleView`, `startAim`, `viewBlend` boşluğu)** (§2.1) | **Açık.** `src/three/World.ts:402-406` `toggleView()` `this.pitch`'i anlık sıfırlıyor; `L518` `startAim()` `yaw`/`pitch`'i anlık kilitliyor; `L867-869, L908` `viewBlend ∈ [0.5, 0.75)` aralığında hem karakter gövdesi hem `fpRod` gizli kalıyor. | **Orta-Yüksek** (Kullanıcı şikâyeti #1 `Kısmen`) | **Öncelik 3 (Seçildi — paket içi)** |
| 4 | **Upgrade hissi boşlukları (3D olta geometrisi, 1. şahıs savurma, Hat/Tekne önizleme, jenerik `fx-pop`)** (§2.6) | **Açık.** `src/three/models.ts:172-177` `makeRod().setTier` yalnız renk/pürüzlülük değiştiriyor; `src/three/World.ts:913-916` 1. şahıs `castRod` kademesiz; `src/ui/Panels.tsx:168, 309-342` Tezgâh/Hat/Tekne önizlemesi yok; `src/App.tsx:18-21` jenerik `"Geliştirme tamamlandı"` metni. | **Orta-Yüksek** (Kullanıcı şikâyeti #6 `Kısmen`) | **Öncelik 3 (Seçildi — paket içi)** |
| 5 | **`BossGame` 2.–3. aşamada `'direncli'` çıkmaması** (§2.2) | **Açık.** `src/three/minigames.ts:18-19` `all.filter((b) => b !== first).slice(0, 3)` dizinin sonundaki `'direncli'`yi ilk 4 patronda dışarıda bırakıyor. | **Düşük** (yalnız 4 patronun ara aşamalarını etkiler; şikâyet #2 zaten `Çözüldü`) | Ertelendi |
| 6 | **Çekme bükülmesinin gerçek gerilime bağlanmaması + sabit makara sesi (`H1`)** (§2.5) | **Açık.** `src/three/World.ts:909` `1 - progress` + sinüs kullanıyor; `World.ts:649` ve `src/audio.ts:94` sabit `0.07 sn` / sabit ton. | **Orta** (cila / yeni arayüz özelliği; şikâyet #5 zaten `Çözüldü`) | Ertelendi (sonraki P1) |
| 7 | **`World.ts` dosya boyutu (1.337 satır)** (§3.3) | **Açık.** Oyuncu/kamera ve av döngüsü hâlâ `World.ts` içinde. | **Teknik borç** (doğrudan oynanış hatası değil) | Ertelendi |

---

## 2. En Etkili 3 Düzeltme (Dosya ve Fonksiyon Düzeyinde)

---

### Öncelik 1 — Pazar Talebi (`MarketDemand`) Kota Sonrası Tekrar Tetiklenme Hatasının Kapatılması, Değer Sıralı Satış ve Pano/Stok Görünürlüğü

#### Kök Neden (Kod Kanıtı)
- `src/game/actions.ts:211-220` (`act.sell`): `demandCompleted = demand.kind !== null && demand.progress >= demand.target` koşulu talep kota sınırına ulaştığında `demand`'i sıfırlamıyor veya tamamlandı diye işaretlemiyor. Sonuç olarak 5 dakikalık (`300 sn`) talep penceresi bitene kadar yapılan **her sonraki `act.sell()` çağrısı** (eşleşen tek balık satılmasa bile) yeniden `addRep(g, 3 + regionOfLevel(g.rod.lvl) * 2)` ekliyor ve `g.mUsed *= 0.5` ile pazar doygunluğunu tekrar tekrar yarıya indiriyor. Bu istismar ardai'nin son `npm run denge` çıktısında `Göç açıldı (köy seviyesi 8)` eşiğinin yapay olarak `50.0 sa`'e çekilmesinin doğrudan sebebidir.
- `src/game/actions.ts:195` (`act.sell`): Yığınlar `Object.keys(s)` sırasıyla dönülüyor (oysa `act.transfer` `L229`'da `rawValue` azalan sıralıyor); bu yüzden talep kotası en değerli balıklar yerine ucuz balıklara harcanabiliyor.
- `src/game/tick.ts:13-33` (`advanceMarketDemand`): `DEMAND_KINDS` sabit listesi `g.benches === 0` iken erişilemeyen `'cleaned'` talebini ve `g.rod.lvl < 3` iken İskele'de henüz yakalanamayan (`agir` sv 6, `direncli` sv 7, `hamle` sv 8) davranış taleplerini üretebiliyor.
- `src/ui/Panels.tsx:56-76, 351-396, 524-527`: Aktif talep Pano sekmesinde görünmüyor, `Stacks` listesi taleple eşleşen balıkları işaretlemiyor ve `Pazar` ekranında ilerleme çubuğu bulunmuyor.

#### Hedef Dosyalar ve Fonksiyon Düzeyi Değişiklikler
1. **`src/data/balance.ts`** (`MARKET_DEMAND`, `L28-31`)
   - `cooldown: 60` ve `satRelief: 0.5` sabitlerini ekle (`firstIn: 60, duration: 300, cooldown: 60, satRelief: 0.5, ...`).
2. **`src/game/actions.ts`** (`act.sell`, `L191-223`)
   - Döngü öncesi yığın anahtarlarını `Object.keys(s).sort((a, b) => rawValue(b) - rawValue(a))` ile en değerliden ucuza sırala; talep kotası otomatik olarak en yüksek değerli eşleşen balıklara işlesin.
   - `wasIncomplete = demand.kind !== null && demand.progress < demand.target` durumunu satış öncesi kaydet; `const demandCompleted = wasIncomplete && demand.progress >= demand.target;` ile yalnızca **tamamlanma geçiş anında tek kez** tetikle.
   - `if (demandCompleted)` bloğunda `addRep(...)` ve `g.mUsed *= MARKET_DEMAND.satRelief` uyguladıktan hemen sonra aktif talebi temizleyip bekleme süresine al:
     `demand.kind = null; demand.behavior = null; demand.target = 0; demand.progress = 0; demand.remaining = MARKET_DEMAND.cooldown;`
     *(Bu yaklaşım mevcut `Game.marketDemand` şemasını ve `src/game/store.ts:235-239` sanitizasyon kurallarını değiştirmeden `v: 2` kayıt uyumluluğunu %100 korur.)*
3. **`src/game/tick.ts`** (`advanceMarketDemand`, `L16-33`)
   - Havuzu oyuncu durumuna göre filtrele: `g.benches === 0` iken `'cleaned'` çıkarılsın; `g.rod.lvl < 3` iken `'behavior'` çıkarılsın (veya yalnızca açık bölgelerde `level <= g.rod.lvl + 2` aralığındaki balıkların davranışları arasından seçilsin).
   - `remaining` sıfırlandığında yeni talep üretimi mevcut `while (left >= g.marketDemand.remaining)` döngüsüyle hem ilk başlangıç (`firstIn`) hem tamamlama sonrası bekleme (`cooldown`) için tek tip çalışır.
4. **`src/ui/Panels.tsx`** (`Stacks` `L56-76`, `Pano` `L351-396`, `Pazar` `L504-543`)
   - `Stacks` satırında (`L68`) `g.marketDemand.kind && g.marketDemand.progress < g.marketDemand.target && matchesMarketDemand(...)` eşleşen balıklara `· talep ×${marketDemandMultiplier(...)}` etiketi ekle.
   - `Pazar` panelinde (`L524-527`) talep için ilerleme çubuğu (`meter`) ekle; `demand.kind === null` durum metnini `"İlk talep..."` yerine `"Sonraki pazar talebi ${Math.ceil(demand.remaining)} sn içinde gelir."` yap (ilk açılış ve kota sonrası cooldown için doğru olsun).
   - `Pano` sekmesinde (`L384-386`, Günün Balığı altına) aktif Pazar Talebi özet satırı/kartı ekle.

#### Ölçülebilir Kabul Ölçütleri
- **Tekrar tetiklenme kapanması:** Kota dolduktan (`progress >= target`) hemen sonra yapılan ardışık 2. ve 3. `act.sell()` çağrılarında `g.rep` artışı `0`, `g.mUsed` üzerinde ek `×0.5` azaltma `0` olur; `g.marketDemand.kind === null` ve `g.marketDemand.remaining === 60` durumuna geçer.
- **Değer sıralı kota tüketimi:** Kovada hem sv 1 (`Hamsi`, `big`) hem sv 8 (`Barbun`, `big`) varken `target - progress === 1` durumunda `act.sell(g, 'kova')` çağrıldığında talep primi `Barbun`'a uygulanır (`paid` değeri, `Hamsi`'ye uygulanmış haline göre kesinlikle büyüktür).
- **Erişilebilir talep havuzu:** `g.benches === 0` iken `advanceMarketDemand()` 100 ardışık yenilemede hiç `'cleaned'` üretmez; `g.rod.lvl < 3` iken hiç erişilemeyen davranış üretmez.
- **Arayüz ve kayıt uyumu:** `Pazar`, `Pano` ve `Stacks` üzerinde aktif talep ve eşleşen balık etiketi görünür; eski `v: 2` kayıtları `parseSave` / `sanitizeGame` ile hatasız yüklenir.
- **Doğrulama komutları:** `npm run build` hatasız geçer; `npm run denge` geçer, akış dengesi korunur ve itibar patlaması kaynaklı yapay erken Göç (`50.0 sa`) ortadan kalkar.

#### `DECISIONS.md` Uyumu
- Tam uyumlu: `tut → soy ya da soyma → sat → köyü geliştir` akışını ve aktif pazar kararını düzeltir; `Olmasın` listesindeki hiçbir mekaniğe dokunmaz, çevrimdışı `%10` sınırına dokunmaz.

---

### Öncelik 2 — Yem Kârlılık Formülü (`baitExtraIncome`), `Solucan` Dengesi ve Olta Seviyesi Korumalı Hedef Seçimi (`baitTargets` / `rollBite`)

#### Kök Neden (Kod Kanıtı)
- `src/game/logic.ts:127` (`baitExtraIncome`):
  `return (1 - FISHING.weirdChance) * (baitValue / def.waitMult - plainValue);`
  Yem saniye başına değil **atış başına 1 adet** harcanır. `baitValue / def.waitMult` bölmesi `Solucan`'a (`waitMult: 0.8`) sanki 1 yemle `1,25` balık yakalanıyormuş gibi `+%25` sanal ek gelir ekler.
- `src/data/balance.ts:61` (`BAITS` — `solucan`): `sizeBoost: 0.55` beklenen boy çarpanını `1,68`'den `1,374`'e (`×0,818`) düşürür. İskele'de `rod.lvl = 1` iken atış başına gerçek ek değer yalnızca `+0,61 🪙` olup `1 🪙` birim maliyetin altındadır; `rod.lvl = 6`'da ise `Solucan` hâlâ sv 1–5 hedeflerine çektiği için mevcut şişirilmiş formülle bile negatif ek gelir üretir. Ayrıca `solucan.targets` dizisinde 5. bölgeye (Derin Çukur, sv 41–50) ait hiçbir tür yoktur (`src/data/fish.ts:72-81` ile kesişimi boştur).
- `src/game/logic.ts:64-67` (`baitTargets`) ve `src/three/fishing.ts:19-24` (`rollBite`): `baitTargets(bait, region)` oyuncunun `g.rod.lvl` seviyesine bakmadığı için sv 1 oltayla İskele'de `Karides` atan oyuncu `%42` ihtimalle sv 8 `Barbun` veya sv 10 bölge patronu `Koca Zargana` (`off = +9`) çeker; Göl'de sv 11 oltayla `Parlak Yem` doğrudan sv 20 `Ulu Yayın` patronunu tetikler. Bu hem normal `LEVEL_ROLL` (`off ∈ [-2, +2]`) ilerleme eğrisini kırar hem `pullMult: 1.18–1.42` ile birleşip adil olmayan zorluk duvarı yaratır.
- `src/ui/Panels.tsx:123-124` (`Olta`): Yem satırı kilitli bölgelerin ek gelirini de gösterir, negatif değerlerde uyarı vermez ve 5 bölgedeki 10 hedef türü tek karışık listede basar.

#### Hedef Dosyalar ve Fonksiyon Düzeyi Değişiklikler
1. **`src/data/balance.ts`** (`BAITS`, `L60-64`)
   - `solucan` profilini gerçek başlangıç/hız yemi olarak dengele: paket fiyatını `cost: 5` (`pack: 10` → `0,5 🪙/yem`), `sizeBoost: 0.95` (veya `1.0`) ve `waitMult: 0.75` yap (böylece `Karides` `sizeBoost: 1.45` ve `Parlak Yem` `2.10` ile net kademe farkı korunurken `Solucan` erken İskele'de kendi maliyetini çıkarır).
   - `solucan.targets` dizisine 2 Derin Çukur türü ekle (ör. `'kalkan'`, `'vatoz'`, sv 41–42) ki 5. bölgede hedef çekme mekaniği devre dışı kalmasın.
2. **`src/game/logic.ts`** (`baitTargets` `L64-67`, `baitExtraIncome` `L112-128`)
   - `baitTargets(bait, region, rodLvl?)` (isteğe bağlı `rodLvl` parametresiyle geriye uyumlu) fonksiyonuna olta seviye tavanı ekle: `rodLvl !== undefined` iken yalnız `fish.level <= Math.min(REGIONS[region].max, rodLvl + 2)` (ve patron balıklar için `rodLvl >= REGIONS[region].max - 2`) koşulunu sağlayan hedefleri döndür.
   - `baitExtraIncome(g, bait, region)` içinde `baitTargets(bait, region, g.rod.lvl)` çağır ve `L127`'deki `/ def.waitMult` bölmesini kaldır:
     `return (1 - FISHING.weirdChance) * (baitValue - plainValue);`
     (Böylece ekranda yazan `ek gelir / yem` sayısı gerçek atış başı sikke farkını dürüstçe gösterir; hız katkısı UI'da `bekleme -%X` olarak ayrı gösterilir.)
3. **`src/three/fishing.ts`** (`rollBite`, `L16-35`)
   - `L19`: `const targets = baitTargets(bait.id, region, g.rod.lvl);` şeklinde seviye-filtreli hedef listesini kullan. Hedef listesi mevcut `rod.lvl` için boşsa `baitTargeted = false` olur ve normal `rolled.level` + yemin boy/şans/hız çarpanları yine sorunsuz işler.
4. **`src/ui/Panels.tsx`** (`Olta`, `L112-133`)
   - `L123`: Çekilen türleri yalnızca `regionUnlocked(g, regionOfLevel(f.level))` açık bölgeler için göster (veya aktif/açık bölgeye göre grupla).
   - `L124`: `baitExtraIncome` listesini `REGIONS.filter((r) => regionUnlocked(g, r.id) && baitTargets(b.id, r.id, g.rod.lvl).length > 0)` ile sınırla; bekleme hızı avantajını (`bekleme -%${Math.round((1 - b.waitMult) * 100)}`) ayrı yaz; `extra < unitCost` olan bölgelerde kârsız olduğunu açıkça işaretle (ör. `−` işareti / `maliyetin altında`).

#### Ölçülebilir Kabul Ölçütleri
- **Dürüst kârlılık hesabı:** `baitExtraIncome()` formülünde `def.waitMult` bölmesi bulunmaz; `rod.lvl = 1` İskele'de `Solucan` için `baitExtraIncome(g, 'solucan', 0) > (solucan.cost / solucan.pack)` (net pozitif kâr) sağlanır.
- **5 bölgede hedef kapsamı:** Her 3 ücretli yem (`solucan`, `karides`, `parlak`) için 5 bölgenin tamamında (`region = 0..4`, yeterli `rod.lvl` ile) `baitTargets(id, region, REGIONS[region].max).length >= 1` sağlanır.
- **Seviye atlama / erken patron engelinin doğrulanması:** `rod.lvl = 1` iken İskele'de `rollBite(..., karides)` ve `rollBite(..., parlak)` çağrıları 1.000 denemede `level > 3` veya `boss === true` döndürmez (`off <= 2`).
- **Arayüz doğruluğu:** Olta sekmesinde kilitli bölgelerin yem ek geliri listelenmez; hız bonusu (`bekleme -%X`) ayrı görünür ve birim maliyetin altındaki bölgeler açıkça belirtilir.
- **Doğrulama komutları:** `npm run build` ve `npm run denge` hatasız geçer (`denge-botu.ts` yem kullanmadığı için 80 saatlik akış ölçeği bozulmaz).

#### `DECISIONS.md` Uyumu
- Tam uyumlu: `tüketilebilir yem` `DECISIONS.md` **Olsun** maddesindedir; yeni üretim/envanter karmaşıklığı veya ürün yönü değişikliği getirmez.

---

### Öncelik 3 — 1. Şahıs Kamera Geçiş Pürüzlerinin Giderilmesi ve Upgrade Hissi Boşluklarının Kapatılması

#### Kök Neden (Kod Kanıtı)
- **FPS kamera geçiş pürüzleri (`oynanis-sonuc.md` §2.1 — Şikâyet #1 `Kısmen`):**
  - `src/three/World.ts:402-406` (`toggleView`): `this.pitch = view === 'fp' ? 0 : -0.28` ataması `viewBlend` henüz `1 → 0` geçişinin başındayken (`vk ~ 1`, `L1010-1013`) ham `this.pitch` kullanan `fpFwd`'yi (`L991-992`) tek karede aşağı sıçratır.
  - `src/three/World.ts:518` (`startAim`): 1. şahısta `this.yaw = this.facing; this.pitch = -0.12` ile bakışı yumuşatma olmadan anlık kilitler.
  - `src/three/World.ts:867-869, L908` (`updatePlayer`): Oyuncu gövdesi `this.viewBlend < 0.5` iken, `fpRod` ise `this.viewBlend >= 0.75` iken görünür; `0.5 ≤ viewBlend < 0.75` geçiş aralığında hem karakter/3. şahıs kamışı hem 1. şahıs kamışı sahneden kaybolur.
- **Upgrade hissi boşlukları (`oynanis-sonuc.md` §2.6 — Şikâyet #6 `Kısmen`):**
  - `src/three/models.ts:154-179` (`makeRod` / `setTier`): 5 olta kademesinde (`söğüt` → `titanyum`) yalnız `stick.color`, `metalness` ve `roughness` değişir; kamış uzunluğu, makara ayrıntısı veya halka geometrisi aynı kalır ve 4 olta modeli (`standart`, `hizli`, `sansli`, `usta`) görsel olarak ayrışmaz.
  - `src/three/World.ts:913-916` (`updatePlayer`): 3. şahıs `castArm` `rodTier` ile ölçeklenirken (`L895-897`), 1. şahıs `castRod` açıları sabit (`-0.15`, `-0.55`, `0.2`) kalır.
  - `src/ui/Panels.tsx:168, 309-311, 324, 340-342` (`Bicak`, `Hat`, `Tekne`): `Soyma tezgâhı`, `Vagon sayısı`, `Vagon hızı`, `Vagon kapasitesi`, `Makine seviyesi`, `Motor`, `Fener` ve `Vinç` satırlarında `eski → yeni` etki önizlemesi (`preview`) eksiktir.
  - `src/game/actions.ts:15, 20-25` (`hooks.upgrade`, `done`) ve `src/App.tsx:18-21`: Her yükseltmede sabit `"Geliştirme tamamlandı"` / `"Yeni kademe etkisi etkin"` metni basılır; oyuncuya neyi kaçıncı seviyeye çıkardığı gösterilmez.

#### Hedef Dosyalar ve Fonksiyon Düzeyi Değişiklikler
1. **`src/three/World.ts`** (`toggleView` `L402-406`, `startAim` `L518`, `updatePlayer` `L867-916`, `updateCamera` `L981-1032`)
   - `toggleView()`: `this.pitch`'i anlık sıfırlamak yerine mevcut dikey açıyı hedef modun sınırına yumuşakça çek (`fp → tp` geçişinde `clamp(this.pitch, -1.25, 0.35)` ile sınırla, `tp → fp` geçişinde mevcut `pitch`'i koru); böylece `fpFwd` ilk karelerde ani sıçrama yapmaz.
   - `startAim()`: 1. şahısta iskele/tekne avına başlarken `yaw`/`pitch`'i tek karede atamak yerine kısa hedef geçişine (`aimAlignT` veya `cameraEase` üzerinden 0.15–0.2 sn'de `facing` / `-0.12`'ye çekme) bağla; fare hareketi geldiğinde hedef kilidini iptal et.
   - `updatePlayer()`: `viewBlend` görünürlük eşiğini tek noktada hizala (`const fp = this.viewBlend >= 0.5;` — `p.group.visible = !fp && ...`, `this.fpRod.rod.visible = fishing && fp`), böylece `[0.5, 0.75)` ölü bölgesi tamamen kapanır.
   - `updatePlayer()` (`L906, L913-916`): `setTier(g.rod.lvl, g.rod.selected)` çağır ve 1. şahıs `castRod` geriye kurulma / öne savurma açılarını `rodTier` ile ölçekle (3. şahıs `castArm` ile uyumlu geri bildirim).
2. **`src/three/models.ts`** (`makeRod`, `L154-179`)
   - `makeRod()` içinde kademe/model bazlı gerçek 3D geometri farkı ekle:
     - `tier >= 1` ek misina halkası ve geliştirilmiş tutamak bileziği, `tier >= 2` büyüyen/çift gövdeli makara, `tier >= 3` uzun/incelen karbon uç (`bend.scale.y`), `tier === 4` altın/titanyum uç halkası ve makara kolu aksanı.
     - `setTier(lvl: number, model?: RodId)` ile 4 olta modeline (`standart`, `hizli`, `sansli`, `usta`) belirgin aksan rengi/makara detayı (ör. `hizli` elektrik mavisi, `sansli` zümrüt yeşili, `usta` altın halka) ver.
3. **`src/ui/Panels.tsx`** (`Bicak` `L168`, `Hat` `L309-325`, `Tekne` `L340-343`)
   - Eksik `eski → yeni` önizlemelerini ekle:
     - `Bicak`: `Soyma tezgâhı` için `tezgâh ${g.benches} → ${g.benches + 1}, çıkış kapasitesi ${cleanOutCap(g)} → ${cleanOutCap(g) + 10}`.
     - `Hat`: `Vagon sayısı` (`${1 + r.wagons} → ${2 + r.wagons} vagon · ${(railRate(g) * 60).toFixed(0)} → ... balık/dk`), `Vagon hızı` (`tur ${(30 * Math.pow(0.93, r.speed)).toFixed(1)} → ${(30 * Math.pow(0.93, r.speed + 1)).toFixed(1)} sn`), `Vagon kapasitesi` (`${10 + r.cap * 5} → ${15 + r.cap * 5} balık/vagon`), `Makine seviyesi` (`sv ${r.machineLvl - 1} → sv ${r.machineLvl} balık soyar`).
     - `Tekne`: `Motor` (`hız ${boatSpeed(g).toFixed(1)} → ${(9 * (1 + (b.motor + 1) * 0.1)).toFixed(1)}, menzil ${fmt(boatRange(g) * 3)} → ${fmt(BOAT.hulls[b.hull].range * (1 + (b.motor + 1) * 0.12) * 3)} m`), `Fener` (`fırtına cezası -%${Math.round((b.lamp / 5) * 70)} → -%${Math.round(((b.lamp + 1) / 5) * 70)}`), `Vinç` (`Dev balık ${Math.max(1, 4 - b.winch)} → ${Math.max(1, 3 - b.winch)} yer`).
4. **`src/game/actions.ts`** (`hooks.upgrade` `L15`, `done` `L20-25` ve çağrıları) + **`src/App.tsx`** (`L18-21`)
   - `hooks.upgrade: (info?: { title: string; sub?: string }) => void` ve `done(sound, upgradeInfo?)` biçiminde geriye uyumlu opsiyonel etiket ekle; `buyRod`, `buyRodModel`, `buyBucket`, `buyKnife`, `buyBench`, `build`, `classUp`, `railUp`, `machineUp`, `buyHull`, `boatUp`, `buyTalent` içinde alınan yükseltmenin adını ve yeni seviyesini geçir (ör. `Olta sv 6`, `Pazar sv 2`, `Motor sv 3`).
   - `src/App.tsx:18-21` içinde `pushFx(info?.title ?? 'Geliştirme tamamlandı', 'rare', info?.sub ?? 'Yeni kademe etkisi etkin')` kullan.

#### Ölçülebilir Kabul Ölçütleri
- **Kamera geçiş sürekliliği:** `toggleView()` çağrıldığında `this.pitch` değeri `tp → fp` geçişinde değişmez (`|Δpitch| === 0`), `fp → tp` geçişinde yalnızca `[-1.25, 0.35]` aralığına kırpılır (sınır içindeyse `|Δpitch| === 0`). `viewBlend` `[0, 1]` taramasında hiçbir değerde `p.group.visible === false && fpRod.rod.visible === false` (av modundayken) durumu oluşmaz.
- **3D olta kademe & model ayrımı:** `makeRod().setTier(lvl, model)` `lvl = 1, 11, 21, 31, 41` için en az 1 görünür geometri alt-parçası veya ölçek değişimi üretir; `RODS` içindeki 4 model görsel aksan olarak ayrışır; `fpRod.rod.rotation.x` atış (`casting`) fazında `rodTier = 0` ile `rodTier = 4` arasında ölçülebilir açı farkı verir.
- **Tam `eski → yeni` önizleme kapsamı:** `Olta`, `Bıçak` (Tezgâh dahil), `Köy`, `Köylüler`, `Hat` (Vagon/Makine dahil) ve `Tekne` (Motor/Fener/Vinç dahil) sekmelerindeki tüm seviyeli yükseltmelerde `→` önizlemesi görünür.
- **Özel `fx-pop` geri bildirimi:** Herhangi bir yükseltme/inşa eylemi tetiklendiğinde `ui.fx` içine jenerik metin yerine o yükseltmenin adını/seviyesini içeren başlık düşer.
- **Doğrulama komutları:** `npm run build` ve `npm run denge` hatasız geçer.

#### `DECISIONS.md` Uyumu
- Tam uyumlu: `3D, 1. ve 3. kişi, low-poly stil` ve `Slot tabanlı geliştirmeler (köy, ray hattı dahil)` kararlarını doğrudan güçlendirir; `Olmasın` veya ürün yönü kısıtlarına takılan hiçbir unsur içermez.

---

## 3. Bilinçli Olarak Bu 3 Madde Dışında Bırakılan Açık Notlar

Bu 3 madde tamamlandığında `oynanis-sonuc.md`'deki **tüm 3 `Kısmen` kullanıcı şikâyeti** (#1 FPS, #3 Yem parası, #6 Upgrade hissi) ve **tek kritik ekonomi/denge hatası** (Pazar Talebi) kapanmış olur. Şu maddeler daha düşük aciliyet veya daha geniş kapsam nedeniyle son tur kapsamı dışında bırakılmıştır:

1. **`BossGame` ara aşamalarda `'direncli'` çıkmaması (`src/three/minigames.ts:18-19`):** Yalnız 4 patronun 2.–3. aşamalarını etkileyen küçük bir çeşitlilik notudur (normal 50 balık dağılımı ve 5. patron `Dev Orkinos` zaten tam çalışır).
2. **Gerçek gerilime bağlı kamış bükülmesi + gerilime göre makara sesi (`H1`, `src/three/World.ts:649, 909`, `src/audio.ts:94`):** 5 minigame sınıfının tamamına yeni `tension` arayüzü eklemeyi gerektiren yeni cila mekaniğidir; mevcut kritik hatalar ve `Kısmen` şikâyetler kapatıldıktan sonraki ilk P1 adayı olarak tutulmalıdır.
3. **`src/three/World.ts` modüler bölünmesi (1.337 satır):** Doğrudan oynanış hatası üretmeyen yapısal temizlik işidir; fonksiyonel düzeltmelerle aynı turda birleştirilmemelidir.

---

## 4. `DECISIONS.md` Uyum Denetimi

| `DECISIONS.md` Kuralı | Öncelik 1 (Pazar Talebi) | Öncelik 2 (Yem Ekonomisi) | Öncelik 3 (FPS & Upgrade) |
| :--- | :---: | :---: | :---: |
| **Olsun:** 3D, 1./3. kişi, low-poly stil | Uyumlu | Uyumlu | Doğrudan güçlendirir |
| **Olsun:** Slot tabanlı geliştirme, NPC sınıf yükseltme | Uyumlu | Uyumlu | Doğrudan güçlendirir |
| **Olsun:** Akış (tut → soy/soyma → sat → geliştir) | Doğrudan düzeltir | Doğrudan güçlendirir | Doğrudan güçlendirir |
| **Olsun:** Tüketilebilir yem, mini oyunlar, kontrat, çift para | Uyumlu | Doğrudan düzeltir | Uyumlu |
| **Olsun:** Çevrimdışı kazanç en fazla %10 | Korunur (`logic.ts:177`) | Korunur | Korunur |
| **Olmasın:** Tetris envanter, bayatlama, pişirme/tütsü, karmaşık zincir, komşuluk bonusu, yüzen üs, sualtı şehri, pasif tuzak | İhlal yok | İhlal yok | İhlal yok |
| **Kısıt:** Ürün yönü değiştiren öneriler görev olmaz | Yön değişikliği yok | Yön değişikliği yok | Yön değişikliği yok |
