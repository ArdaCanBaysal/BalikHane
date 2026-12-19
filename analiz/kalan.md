# Kalan İşler Envanteri: G2, G3, G6, G7, G8 (Görev T10)

> **Tarih:** 2026-12-19  
> **Kaynaklar:** `ardai-sonuclar/hedef.md`, `DECISIONS.md`, `analiz/T12.md`, `docs/GECE-RAPORU.md` ve çalışma ağacındaki güncel kaynak kod (`src/**`, `server/**`, `tools/**`).  
> **Yöntem ve Kısıt:** Salt statik kod analizi yapılmıştır; koda ve `DECISIONS.md` dosyasına dokunulmamış, hiçbir shell komutu veya tarayıcı testi çalıştırılmamıştır. Çalıştırılmadan doğrulanamayan tüm noktalar hem ilgili bölümlerde hem de Bölüm 7'de ayrıca listelenmiştir.

---

## 1. Yönetici Özeti

| Hedef | Genel Durum | Özet Bulgu |
|---|---|---|
| **G2 — Göç ve Pahalılaşan Seviyeler** | **kısmi** *(çekirdek eklemeler eksik)* | Mevcut 50 olta/bıçak tavanı, kilitsiz yapı ve mevcut inci/göç altyapısı **var**; ancak tavan üstü seviyeler, 4 "Ustalık" (tavan 100) seviyesi, tavan kırpma güncellemeleri (`parse.ts`, `SUB_MAX`, `classCap`), yüksek seviye mini oyun taşma koruması ve denge botu Y2 koşulları **eksik**. |
| **G3 — Ustabaşı: Her İstasyon** | **kısmi** *(yalnız odun/taş eski sürüm)* | Yalnızca `wood`/`stone` için `workerAssist` (%50, 3 sn) ve basit HUD etiketi **var**; balıkçılar (4–5 bölge), soyucular, satıcılar, hamallar, ocakçılar, +%40 / 10 sn değerleri, köylü üstü simge, çevrimdışı koruması ve çok oyunculuda oyuncu başına istasyon ayrımı **eksik**. |
| **G6 — Ortak Gemi (Çok Oyunculu)** | **eksik** | Bugün ortak gemi **mümkün değil**: tekne konumu, hızı, sürüşü ve fırtına tamamen istemci-yerel (`World.ts`). Kaptan/yolcu sistemi, 2/3/4/6 kapasite, hareketliyken olta iptali + yem koruması, güverte yerleşimi, kaptan kopma koruması ve sunucu yetkili fırtına **eksik**. |
| **G7 — Gemi Adı Ekranı Kapatıyor** | **eksik** *(dışarıdan görünüm var)* | Dışarıdan ad etiketi görünmesi **var**; ancak gemideyken (1. ve 3. şahıs) gizleme ve yaklaşınca etiketin ekranı kaplayacak kadar büyümesini engelleyen mesafe/ölçek sınırı **eksik**. |
| **G8 — Kişiselleştirme (Gardırop)** | **kısmi** *(temel gardırop var, genişleme eksik)* | Temel renk/saç seçimi, 16 mevcut şapka (pasifleri korunmuş), 11 olta kaplaması (yalnız kamış rengi/deseni), 12 tekne boyası/bayrağı, patron/kasa/tüccar kaynakları ve temel çok oyunculu şapka/renk senkronu **var**; 8 üst, 5 alt, 4 ayakkabı, 8 aksesuar, 10 yeni şapka, yeni olta görünümleri + özel şamandıra/misina rengi, 5 balta/kazma görünümü, 4 yoldaş, gemi burun süsü, başarım/usta siparişi/koleksiyon kazanımları, dönen 3D önizleme ve genişletilmiş çok oyunculu senkron **eksik**. |

---

## 2. G2 — Göç ve Pahalılaşan Seviyeler

**Hedef kapsamı:** `ardai-sonuclar/hedef.md:54-71` · İlgili risk denetimi: `analiz/T12.md`.

| Madde | Durum | Dosya, İşlev / Sembol ve Mevcut Kod Kanıtı |
|---|---|---|
| Alet, makara, misina, kova, pazar, kuyruk ve köylü yükseltmelerine mevcut tavanın üstünde seviyeler eklenmesi | **eksik** | `src/data/balance.ts:5,102-111,144-145`: `SUB_MAX = 20`, `COST.reel.max = 20`, `COST.line.max = 20`, `COST.bucket.max = 30`, `COST.tool.max = 15`, `COST.queue.max = 10`, `COST.classUp.max = 30`, `COST.haggle.max = 15`, `BUILDINGS` içinde `pazar.max = 12`, `lonca.max = 5`. `src/game/actions.ts:361-370,404-440,511-524` (`act.buyRod`, `act.buyBucket`, `act.buyKnife`, `act.buyQueue`, `act.build`, `act.classUp`) bu tavanlarda alımı kesiyor. `src/game/gatherYield.ts:3-10` (`gatherYield`) Alet 15 üstü kademe içermiyor. |
| Mevcut seviyelerin fiyatının artmaması | **var** | `src/data/balance.ts:100-113,138-149` (`COST`, `BUILDINGS`) ve `src/game/logic.ts:12` (`pw`) mevcut fiyat eğrilerini koruyor. |
| Olta ve bıçak tavanının 50'de kalması | **var** | `src/data/balance.ts:4` (`MAX_LEVEL = 50`); `src/game/logic.ts:191-192` (`rodCap`, `knifeCap`) `MAX_LEVEL` ile sınırlar. |
| Zorunluluk, göç kilidi veya "göçle açılır" yazısı olmaması | **var** | `src/game/actions.ts:361-524` (`buyRod`, `buyBucket`, `buyKnife`, `buyQueue`, `build`, `classUp`) göç şartı aramaz. `src/ui/Panels.tsx:119-400` (`Olta`, `Bicak`, `Koy`, `Koyluler`) içinde göç kilidi metni yoktur. |
| "Ustalık" seviyeleri (balık değeri, işçi hızı, toplama verimi, satış kapasitesi — tavan 100, küçük bonus, geometrik fiyat ×1,15–1,35) | **eksik** | `src/game/state.ts:59-119,130-169` (`Game`, `freshGame`): ustalık alanları yok (`npc.fisher.mastery` ve `npc.cleaner.mastery` yalnızca av/bıçak seviyesidir). `src/data/balance.ts`: ustalık maliyet/bonus tablosu yok. `src/game/logic.ts` (`saleMult`, `workerRate`, `marketBudget`) ve `src/game/gatherYield.ts` (`gatherYield`): ustalık çarpanı yok. `src/game/actions.ts`, `server/commands.ts`, `src/ui/Panels.tsx`, `tools/denge-katalog.ts` (`OFFERS`): ustalık satın alma ve arayüzü yok. |
| Ustalığın göçte sıfırlanması; inci yeteneklerinin ustalığa daha hızlı ulaştırması | **eksik** | `src/game/actions.ts:632-648` (`act.migrate`) tur alanlarını `freshGame(meta, g.settings)` ile sıfırlamaya hazır, fakat ustalık alanı henüz yok. `src/data/balance.ts:183-193` (`TALENTS`) mevcut 9 yeteneği tutuyor; ustalığı hızlandıran/ucuzlatan ek veya bağlı yetenek etkisi yok. |
| Tavanları kırpan yerlerin güncellenmesi (`parse.ts`, `SUB_MAX`, `classCap`, komutlar, sunucu ayrımı) ve `v: 2` kayıt uyumluluğu | **eksik** *(kayıt `v: 2` **var**)* | `src/game/state.ts:60` ve `src/game/parse.ts:449` (`parseSave`) `v: 2` şemasını koruyor. Ancak `src/game/parse.ts:110-112,131,136,146,181` (`sanitizeGame`) hâlâ eski `SUB_MAX`/eski `COST.*.max` tavanlarına kırpıyor. `src/game/logic.ts:78,193-194` (`effLuck`, `luckCap`, `classCap`) `SUB_MAX` ve `5 + lonca * 5` (30) değerine bağlı. `server/split.ts:30-35,122-134` (`SHARED_KEYS`, `limitForServer`) ve `server/commands.ts:45-103` (`SPEC`, `CLASS_STATS`) yeni seviyeler/ustalık için güncellenmemiş. |
| Mini oyun formüllerinin yüksek seviyelerde taşmaması | **kısmi** *(yüksek tavan riski açık)* | Mevcut `reel/line <= 20` aralığında çalışıyor; ancak tavan yükseltilirse kritik taşma/işaret değişimi riskleri var: `src/three/minigames/shared.ts:90-96` (`tight` `1 - (p.reel/20)*0.6` değeri `reel > 33`'te negatifleşir; `agility` ve `speed` üstten sınırsız), `src/three/minigames/bar.ts:21` ve `src/three/minigames/exhaust.ts:44` (`1 - this.p.line * 0.02` ifadesi `line > 50`'de işaret değiştirip ilerleme düşüşünü artışa çevirir), `src/three/minigames/dash.ts:12-14` (`DashGame`) ve `src/three/minigames/rhythm.ts:12-13` (`RhythmGame`) yüksek `diff`/`reel`/`line` değerlerinde `N`/`maxFail`/`maxMiss` üstten-alttan korumalı değil. |
| Büyük sayıların arayüzde okunur kalması | **kısmi** | `src/game/logic.ts:332-338` (`fmt`) `['', 'B', 'Mn', 'Mr', 'Tr', 'Kt']` ile yalnızca `10^15` (Katrilyon) düzeyine kadar kısaltıyor; 100 seviyeli geometrik ustalık maliyetlerinde (`10^18+`) üst birimler (`Kn`, `Sk` veya bilimsel kısaltma) eksik. |
| Denge botu hedefleri (100 sa boşluk ≤ 60 dk, göçsüz ≤ %97, göç ≥ 1,3×, inci sınırları) | **kısmi** *(çalıştırılmadan doğrulanamaz)* | `tools/denge-kurallari.ts:8-36` (`KURAL`, `zorunlu`) içindeki `yeniSeviyeler: COST.tool.max > 15` koşulu şu an `false`. Son `ardai` kontrol çıktısında zorunlu kurallar (ilk 15 sa, inci, göç kazancı) geçmiş; ancak 19.2–23.2 sa sonrası 61–67 dk boşluklar ve göçsüz profillerde %100 bitme nedeniyle G2 kabul ölçütü **karşılanmıyor**. `tools/denge-katalog.ts` (`OFFERS`) yeni seviye/ustalıkları henüz kapsamıyor. |

---

## 3. G3 — Ustabaşı: Her İstasyon

**Hedef kapsamı:** `ardai-sonuclar/hedef.md:73-84`.

| Madde | Durum | Dosya, İşlev / Sembol ve Mevcut Kod Kanıtı |
|---|---|---|
| İskele, gölet, koy, açık deniz (ve derin çukur) balıkçılarının oyuncu o bölgede balık tutarken hızlanması | **eksik** | `src/game/tick.ts:127-146` (`tick`, balıkçı döngüsü) `fisherInterval(g)` değerini sabit kullanır; bölge bazlı ustabaşı çarpanı yok. `src/three/World.ts:710-990` (`startAim`, `cast`, `hook`, `land`, `updateFishing`), `src/three/casting.ts:25`, `src/three/hooking.ts:24` ustabaşı tetiklemiyor. |
| Oyuncu soyarken soyucuların hızlanması | **eksik** | `src/game/tick.ts:160-198` (`tick`, soyucu döngüsü) `cleanerCps(g)` için ustabaşı çarpanı uygulamıyor. `src/three/cleaning.ts:104-142,350-407` (`Cleaning.pointerDown`, `Cleaning.strike`) ustabaşı tetiklemiyor. |
| Oyuncu satış yaparken satıcıların hızlanması | **eksik** | `src/game/tick.ts:200-214` (`tick`, satıcı döngüsü) `sellerRate(g)` için ustabaşı çarpanı uygulamıyor. `src/game/actions.ts:253-275` (`act.sell`) ustabaşı tetiklemiyor. |
| Oyuncu balık taşırken hamalların hızlanması | **eksik** | `src/game/tick.ts:148-158` (`tick`, taşıma döngüsü) `porterRate(g)` için ustabaşı çarpanı uygulamıyor. `src/game/actions.ts:277-291` (`act.transfer`) ustabaşı tetiklemiyor. |
| Oyuncu odun/taş toplarken o işin işçilerinin hızlanması | **kısmi** | `src/game/foreman.ts:1-4` (`ForemanTask`, `FOREMAN_MULTIPLIER = 1.5`, `FOREMAN_WINDOW = 3`), `src/game/state.ts:61` (`workerAssist`), `src/game/actions.ts:448-453` (`act.workWith`), `src/three/World.ts:403-404` (`bind` pointerdown içinde koru/taşlık mesafe kontrolü), `src/game/tick.ts:217-226` (`tick`). Çalışıyor ancak çarpan +%50 (hedef +%40) ve süre 3 sn (hedef 10 sn). |
| Oyuncu fırını doldurup toplarken ocakçıların hızlanması | **eksik** | `src/game/tick.ts:227-233` (`tick`, ocakçı döngüsü) `brickRate(g)` için ustabaşı çarpanı uygulamıyor. `src/game/actions.ts:487-510` (`act.furnaceStart`, `act.furnaceCollect`) ustabaşı tetiklemiyor. |
| Hız +%40, iş bitince 10 sn sürer, üst üste binmez | **kısmi** | `src/game/foreman.ts:3-4`: değerler `1.5` (+%50) ve `3` sn — hedef `1.4` (+%40) ve `10` sn ile uyuşmuyor. Üst üste binmeme `src/game/actions.ts:450` (`g.workerAssist = { kind, left: FOREMAN_WINDOW }`) ile yalnız `wood`/`stone` için tekil alan üstüne yazarak sağlanıyor. |
| Yalnız durmak, AFK ya da çevrimdışı sayılmaz | **kısmi** | Aktif etkileşim şartı `src/three/World.ts:404`'te yalnız nokta vuruşunda `A.workWith` çağrılarak mevcut (durmak/AFK sayılmaz). Ancak **çevrimdışı koruması eksik**: `src/game/away.ts:15` (`advanceAway`) `sim.offline = true` ve `quiet = true` ile `tick` çağırırken `src/game/tick.ts:218` (`tick`) `sim.offline`/`quiet` denetimi yapmıyor; kayıtta kalan `workerAssist.left` süresi çevrimdışı simülasyonda da tüketilip bonus veriyor. |
| Ekranda "Ustabaşı: <İstasyon> +%40" rozeti | **kısmi** | `src/App.tsx:222` (`App`) yalnızca `Oduncular` ve `Taşçılar` için `Ustabaşı: ... ×1,5` chip'ini gösteriyor; `+%40` biçimi ve diğer tüm istasyon etiketleri (İskele/Göl/Koy/Açık Deniz/Derin Çukur balıkçıları, Soyucular, Satıcılar, Hamallar, Ocakçılar) yok. `src/game/actions.ts:472` (`act.hire`) ve `src/game/guide.ts:64` (`guideIntros`) metinleri de yalnızca oduncu/taşçı ve %50 anlatıyor. |
| Etkilenen köylülerin üstünde küçük simge | **eksik** | `src/three/village.ts:275-290` (`Village.updateLabels`) yalnızca oyuncu yakınındayken isim etiketi (`makeLabel`) yönetiyor; etkilenen köylülerin üstünde ustabaşı rozeti/simgesi oluşturulmuyor. |
| Çok oyunculuda her oyuncunun kendi istasyonunu hızlandırması | **eksik** | `server/split.ts:31` (`SHARED_KEYS`) `workerAssist` alanını tüm dünya için tek bir ortak kayıt olarak tutar; iki oyuncu aynı anda farklı istasyonlarda çalışırsa son çağrı diğerini ezer. `server/commands.ts:57` (`SPEC.workWith`) yalnızca `oneOf('wood', 'stone')` kabul ediyor. Oyuncu-istasyon eşlemesi (`server/sim.ts` içinde oda bazlı veya istasyon bazlı süre tablosu) yok. |
| Denge botu uyumu | **kısmi** | `tools/denge-oyuncu.ts:62-63` (`play` → `spend`) yalnızca `wood`/`stone` için `act.workWith` çağırıyor; diğer istasyonlar eklendiğinde balık tutma/soyma/satış/fırın akışlarında da temsil edilmelidir. |

---

## 4. G6 — Ortak Gemi (Çok Oyunculu)

**Hedef kapsamı:** `ardai-sonuclar/hedef.md:107-119`.

> **Ön inceleme sonucu ("bugün mümkün mü?"):** **Hayır, bugün mümkün değil.** Teknenin konumu, yönü, hızı, biniş durumu ve fırtına sayacı tamamen istemcinin yerel `World` örneğinde tutuluyor (`src/three/World.ts:212-215,1229-1267,1344-1413`). Sunucu (`server/sim.ts`) tekne hareketi, kaptan/yolcu veya ortak fırtına bilgisini hiç yönetmiyor; `server/sim.ts:94-110` (`sendPoses`, `pose`) yalnızca ham oyuncu `[x, y, z, yaw]` duruşunu yayınlıyor.

| Madde | Durum | Dosya, İşlev / Sembol ve Mevcut Kod Kanıtı |
|---|---|---|
| Tekneye ilk binen kaptan olur ve sürer; diğerleri iskelede yanındayken "E: Gemiye bin" | **eksik** | `src/three/World.ts:632,1204-1215` (`scanZones`, `enterBoat`) şu an yalnız tekil `[F] Tekneye bin` akışını yerel olarak çalıştırır. `server/sim.ts` ve `server/commands.ts` içinde gemiye binme/inme, kaptan atama veya yolcu listesi protokolü yok. |
| Yolcu sayısının gövdeye göre 2 / 3 / 4 / 6 olması | **eksik** | `src/data/balance.ts:157-163` (`BOAT.hulls`) yalnızca `{ name, hold }` tutar; gövde bazlı yolcu/koltuk kapasitesi (2/3/4/6) tanımlı değil. |
| Gemi hareket ederken kaptan olmayan olta atamaz; atılmış oltası balık ve yem kaybettirmeden toplanır | **eksik** | `src/three/World.ts:619,710-760` (`scanZones`, `startAim`, `cast`) yalnız yerel `Math.abs(this.boatSpeed) < 1.5` kontrolü yapar; kaptan/yolcu ayrımı ve gemi hareketlenince yolcu oltasını otomatik toplama yok. `src/game/actions.ts:387-402` (`act.consumeBait`) yemi atışta hemen tüketir; iptalde yem iadesi mekaniği yok. |
| Gemi durunca herkesin güvertede kendi yerinden olta atabilmesi | **eksik** | `src/three/World.ts:744-760` (`cast`), `src/three/casting.ts:32-34` (`castFishing`) ve `src/three/World.ts:1412` (`updateBoat`) gemide tek bir sabit nokta (`boatPos`) varsayar; koltuk bazlı güverte konumu ve atış başlangıç noktası yok. |
| Herkesin geminin üstünde doğru yerde görünmesi, gemiyle birlikte hareket etmesi ve titrememesi | **eksik** | `src/net/peers3d.ts:48-84` (`Peers.update`) ve `src/net/presence.ts:39-48` (`smoothToward`) diğer oyuncuları yalnızca dünya koordinatlarında gecikmeli yumuşatır (~100–120 ms ağ aralığı); hareketli tekne yerel uzayına (koltuk ofsetine) bağlama olmadığı için gemi hareketinde geride kalma/titreme kaçınılmazdır. Sunucu tarafında tekne pozu yayını (`server/sim.ts`, `src/net/client.ts`) yoktur. |
| İnişin yalnız iskelede olması | **kısmi** *(yalnız yerel tekil akış)* | `src/three/World.ts:621,1216-1227` (`scanZones`, `leaveBoat`) yerel tekneyi iskeleye `< 9` mesafede `[F] İskeleye yanaş` ile indirir; ancak sunucu doğrulamalı ortak biniş/iniş (yolcu ve kaptan iniş kuralları) **eksik**. |
| Kaptan koparsa geminin iskeleye dönmesi, kimsenin ve hiçbir balığın kaybolmaması | **eksik** | `server/sim.ts:127-134` (`drop`) bağlantı kopunca yalnızca `room.conns` ve `room.poses` temizler; kaptan kopması algılama, gemiyi sunucu tarafında güvenli iskeleye alma ve yolcu `hold` stoklarını koruma mantığı yok. |
| Fırtına kuralının gemidekilerin hepsine uygulanması ve sunucunun yetkili olması | **eksik** | `src/three/World.ts:1229-1267` (`updateStorm`) fırtınayı istemci-yerel yürütür; `server/sim.ts` içinde ortak fırtına zamanlayıcısı/yayını yok. `src/game/actions.ts:721-726` (`act.stormLoss`) ve `server/split.ts:36` (`PERSONAL_KEYS` içinde `hold`) nedeniyle `stormLoss` yalnızca komutu gönderen tek oyuncunun ambarını siler; gemideki tüm yolculara sunucu otoritesiyle uygulama yok. |
| İki tarayıcı oturumuyla gerçek doğrulama | **eksik** *(çalıştırılmadan doğrulanamaz)* | Ortak gemi henüz uygulanmadığı ve tarayıcı testi yapılmadığı için denenmedi. |

---

## 5. G7 — Gemi Adı Ekranı Kapatıyor

**Hedef kapsamı:** `ardai-sonuclar/hedef.md:121-124`.

| Madde | Durum | Dosya, İşlev / Sembol ve Mevcut Kod Kanıtı |
|---|---|---|
| Gemideyken kendi geminin ad etiketinin gizlenmesi (1. ve 3. şahıs) | **eksik** | `src/three/boatLabel.ts:4-11` (`makeNamedBoat`) `makeLabel(look.name, 1.1)` sprite'ını `boat` grubuna ekler ancak gemi etiketine gizleme bayrağı (`userData.boatLabel` vb.) koymaz. `src/three/World.ts:1369-1370` (`updateBoat`) yalnızca `c.userData.mast` öğelerini ve o da sadece 1. şahısta (`hideMast = active && ui.view === 'fp'`) gizler; ad etiketi hem 1. şahısta hem 3. şahısta açık kalır. *(Not: `src/three/models.ts:329` `makeBoat` içinde de aynı `if (look.name)` etiket bloğu bulunuyor; iki yerin tutarlı kalması gerekir.)* |
| Dışarıdakilerin gemi ad etiketini görmeye devam etmesi | **var** *(gizleme sonrası yeniden doğrulanmalı)* | `src/three/boatLabel.ts:6-9` (`makeNamedBoat`) ve `src/three/World.ts:1352` (`updateBoat`) gemi iskeledeyken etiketi sahnede gösterir. |
| Yaklaşınca etiketin ekranı kaplayacak kadar büyümemesi | **eksik** | `src/three/models.ts:36-50` (`makeLabel`) sabit dünya boyutlu `THREE.Sprite` (`scale.set(scale, scale / 4, 1)`; gemi `scale = 1.25` ile `1.375 × 0.344` birim) üretir. `src/three/World.ts:1516-1525` (`fadeLabels`) yalnızca uzak mesafede sis/fırtına saydamlığını düşürür (`1 - sstep(d, a, b)`); kameraya yaklaşıldığında açısal/ekran boyutunu sınırlayan mesafeye bağlı ölçek kırpması yoktur. |

---

## 6. G8 — Kişiselleştirme (Gardırop Büyüsün)

**Hedef kapsamı:** `ardai-sonuclar/hedef.md:126-148`.

| Madde | Durum | Dosya, İşlev / Sembol ve Mevcut Kod Kanıtı |
|---|---|---|
| Kodla low-poly özgün tasarım; yalnız görünüş (güç vermez); mevcut şapka pasiflerinin korunması | **kısmi** *(mevcut temel **var**)* | `src/data/balance.ts:207-238` (`HATS`) ve `src/game/logic.ts:32-36` (`hatPassive`) mevcut 16 şapkanın pasiflerini koruyor; `src/three/humans.ts` (`makeCharacter`, `fillHat`) ve `src/three/models.ts` (`makeRod`, `makeBoat`) kodla low-poly üretiyor. Yeni kategoriler henüz eklenmedi. |
| Üst (8): sarı yağmurluk, örgü kazak, balıkçı yeleği, denizci çizgili, kapüşonlu, oduncu gömleği, aşçı önlüğü, kaptan ceketi | **eksik** | `src/data/cosmetics.ts:2-14` (`Outfit`) yalnız `shirt` rengi tutar. `src/three/humans.ts:212-233` (`fillUniform`) yalnız 4 şapka türüne bağlı sabit ceket/önlük çizer; gardıroptan bağımsız seçilebilen 8 üst kıyafet kataloğu, kayıt alanı ve 3D modeli yok. |
| Alt (5): salopet, şort, kargo, çizmeye sokulan pantolon, etek | **eksik** | `src/data/cosmetics.ts:2` (`Outfit`) yalnız `pants` rengi tutar. `src/three/humans.ts:246-277` (`makeCharacter` → `makeLeg`) tek tip pantolon geometrisi kurar; 5 alt kıyafet çeşidi yok. |
| Ayakkabı (4): lastik çizme, bot, sandalet, palet | **eksik** | `src/data/cosmetics.ts` ve `src/game/state.ts` içinde ayakkabı tanımı/seçimi yok. `src/three/humans.ts:242-270` (`makeCharacter`) oyuncuya sabit sarı lastik çizme (`RUBBER`, `tallBoots = true`) uygular. |
| Aksesuar (8): yuvarlak gözlük, güneş gözlüğü, sırt sepeti, atkı, sakal, bıyık, deniz kabuğu kolye, sırt çantası | **eksik** | `src/data/cosmetics.ts` ve `src/game/state.ts` içinde aksesuar kataloğu/seçimi yok. `src/three/humans.ts:245,326-341,404` (`makeCharacter`) oyuncuya sabit `bedroll` sırt çantası koyar, sakal yalnız NPC seçeneğidir (`CharacterOptions.beard`). |
| Şapka (10 yeni): balık şapka, ahtapot şapka, kurbağa bere, dalgıç maskesi, çiçek tacı, denizci beresi, kulaklık, yaprak şapka, yengeç taç, fener başlık | **eksik** *(mevcut 16 şapka **var**)* | `src/data/balance.ts:205,221-238` (`HatStyleId`, `HATS`) mevcut 16 şapkayı içerir; istenen 10 yeni şapkanın hiçbiri `HATS` tablosunda veya `src/three/humans.ts:31-162` (`fillHat`) içinde tanımlı değil. |
| Olta görünümü (10): bambu, sakura, mercan, buz, lav, neon, gökkuşağı, korsan, altın, balina kemiği + her birinin kendi şamandırası ve misina rengi | **kısmi** | `src/data/cosmetics.ts:17-31` (`ROD_SKINS`) 11 kaplama içerir; listeden yalnızca `buz`, `altin`, `sarmal` (Gökkuşağı Sarmalı) benzer/mevcut, **`bambu`, `sakura`, `mercan`, `lav`, `neon`, `korsan`, `balina kemiği`** eksik. **Şamandıra ve misina rengi tamamen eksik:** `RodSkin` bu alanları taşımaz; `src/three/World.ts:276-282,297-300` ve `src/three/casting.ts:44` şamandırayı sabit `0xe94f37`, misinayı sabit `0xffffff` kullanır. (`src/three/firstPersonView.ts:76` 1. şahısta `rod.setSkin` çağırır ama şamandıra/misina `World.ts`'dedir.) |
| Balta/kazma görünümü (5) | **eksik** | `src/data/cosmetics.ts`, `src/game/state.ts`, `src/game/actions.ts`, `src/three/models.ts:154-170` (`makeWorkTool`): balta/kazma kaplama kataloğu, seçimi ve oyuncu görseli yok. |
| Yoldaş (4: martı, kedi, yengeç, papağan; yalnız peşinden gelir) | **eksik** | `src/data/cosmetics.ts`, `src/game/state.ts`, `src/three/World.ts`: yoldaş seçimi, 3D modeller ve takip davranışı yok (`src/three/gull.ts` yalnızca kasadan balık aşıran köy olayı martısıdır). |
| Gemi: yeni boya, bayrak ve burun süsü | **kısmi** | `src/data/cosmetics.ts:34-65` (`BOAT_PAINTS` 12 adet, `BOAT_FLAGS` 12 adet), `src/three/models.ts:241-334` (`makeBoat`, `flagTexture`), `src/ui/Panels.tsx:488-504` (`BoatLook`) mevcut boya ve bayrakları destekliyor. Ancak G8 için yeni boya/bayrak eklenmemiş ve **burun süsü** (`figurehead`) `state.ts`, `cosmetics.ts`, `parse.ts`, `models.ts`, `Panels.tsx`, `server/commands.ts` içinde hiç yok. |
| Kazanma yolları: başarımlar, patronlar, kasalar, gezgin tüccar, hazine, usta siparişleri, koleksiyon dönüm noktaları | **kısmi** | **Var:** Patronlar (`src/data/bossRewards.ts:1-10`, `src/game/actions.ts:190-198`), kasalar/hazine (`src/data/crates.ts:21-38`, `src/game/actions.ts:670-690` `openCrate`, `digMap`), gezgin tüccar (`src/game/events.ts:13-27` `makeOffers`, `src/game/actions.ts:696-703` `buyOffer`). **Eksik:** Başarımlardan kozmetik ödülü (`src/game/actions.ts:37-42` `award`), usta siparişlerinden kozmetik ödülü (`src/game/actions.ts:104-114,344-357` `makeMasterOrder`, `claimContract`), ansiklopedi/müze koleksiyon dönüm noktası ödülleri yok. |
| Başlangıçta her kategoriden 2 parça bedava | **eksik** | `src/game/state.ts:127` (`freshMeta`) ve `src/game/parse.ts:276-297` (`sanitizeGame`): başlangıçta yalnızca 1 şapka (`hasir`), 1 olta kaplaması (`klasik`), 6 gemi boyası ve 3 bayrak bedava; yeni kategoriler yok ve mevcut şapka/olta kaplamasında 2 bedava kuralı sağlanmıyor. |
| Gardırop arayüzü: kategorili, dönen 3D önizlemeli; kilitli parça silüet + "nasıl açılır" | **kısmi** | `src/ui/Panels.tsx:761-806` (`Preview`, `Gardirop`): önizleme **statik 2D SVG**'dir, **dönen 3D önizleme yok**. Alt kategori sekmeleri yok; tekne görünümü ayrı `Tekne` sekmesinde (`BoatLook`, satır 488-504). Kilitli parçalarda kaynak metni (`bossHint`, `HAT_SOURCE_TEXT`) var ancak **silüet görseli yok**, yalnızca `"???"` metni gösteriliyor. |
| Çok oyunculuda herkesin birbirinin görünümünü görmesi | **kısmi** | **Var:** `server/split.ts:44-53` (`PERSONAL_META`), `server/sim.ts:94-103` (`sendPoses`), `src/net/client.ts:8` (`PeerPos`), `src/net/peers3d.ts:57-62` (`Peers.update` → `applyLook`) mevcut `hat` ve `outfit` (gömlek/pantolon/saç/ten rengi + saç modeli) bilgisini diğer oyunculara aktarıp çiziyor. **Eksik:** Yeni giysi/aksesuar/ayakkabı alanları, `rodSkin` (diğer oyuncunun olta görünümü), balta/kazma görünümü ve yoldaşlar `server/commands.ts:74-81` (`SPEC.setOutfit`), `server/sim.ts:99`, `PeerPos` ve `Peers.update` içinde taşınmıyor ve çizilmiyor. |

---

## 7. Çalıştırılmadan Doğrulanamayanlar

Bu görevde hiçbir shell komutu, test betiği veya tarayıcı oturumu çalıştırılmadığı için aşağıdaki maddeler yalnızca statik kod incelemesiyle doğrulanamaz; uygulama sonrası gerçek çalıştırma ve görsel kontrol gerektirir:

1. **Derleme ve sunucu testleri (`npm run build`, `npm run server:test`):** Mevcut çalışma ağacının hatasız derlendiği ve `server/test.ts` + `server/test-client.ts` testlerinin güncel kodda geçtiği bu görevde çalıştırılarak doğrulanmadı (yalnızca istek metninde verilen önceki `ardai` kontrol çıktısı biliniyor).
2. **G2 — Denge botu (`npm run denge`):** 100 oyun saati boyunca 5 profilde 60 dk alımsız boşluk sınırı, göçsüz ≤ %97 ilerleme, göç kazancı ≥ 1,3× ve inci üst sınırlarının tutması bot gerçek olarak çalıştırılmadan doğrulanamaz.
3. **G2 — Yüksek seviye mini oyun oynanabilirliği ve büyük sayı biçimi:** `BarGame`, `TensionGame`, `RhythmGame`, `DashGame`, `ExhaustGame` ve `BossGame` çekme sürelerinin/zorluklarının yeni `reel`/`line` tavanlarında bozulmadığı ve `fmt()` çıktılarının masaüstü/telefon HUD ve panellerinden taşmadığı tarayıcıda çalıştırılmadan doğrulanamaz.
4. **G3 — Gerçek zamanlı Ustabaşı akışı ve çok oyunculu eşzamanlılık:** Tüm istasyonlarda +%40 hızlanmanın ve 10 sn penceresinin gerçek zamanlı çalışması, AFK/çevrimdışı dönüşte bonus oluşmaması, HUD rozetinin görünümü, etkilenen köylüler üstündeki simgenin okunabilirliği ve iki oyuncunun aynı anda farklı istasyonları hızlandırması çalıştırmadan doğrulanamaz.
5. **G6 — İki tarayıcı oturumunda ortak gemi sınaması:** Kaptan/yolcu biniş-inişi, 2/3/4/6 kapasite sınırı, hareketliyken yolcu oltasının yem/balık kaybettirmeden toplanması, güvertede konum hizalaması ve titremsizlik, kaptan kopunca iskeleye dönüş ve ortak fırtına uygulaması gerçek sunucu ve iki tarayıcı oturumu olmadan doğrulanamaz.
6. **G7 — Gemi ad etiketi görsel kontrolü:** 1. ve 3. şahısta kendi gemi adının tamamen gizlendiği, dışarıdaki oyuncuların görebildiği ve iskelede/suda yaklaşınca etiketin ekranı kapatmadığı hem masaüstü hem telefon ekranında bakılmadan doğrulanamaz.
7. **G8 — 3D kozmetik görsel kalitesi, 3D önizleme ve çok oyunculu görünüm:** Yeni low-poly giysi/aksesuar/şapka/olta/şamandıra/misina/alet/yoldaş/burun süsü parçalarının karakter/tekne üzerinde çakışma (clipping) yapmadığı, dönen 3D Gardırop önizlemesinin akıcılığı ve dar ekran uyumu, kilitli silüetlerin okunabilirliği ve çok oyunculuda diğer oyuncuların tüm yeni görünümlerinin doğru çizildiği tarayıcıda denenmeden doğrulanamaz.

---

## 8. Uygulama Öncesi Dikkat Edilecek Teknik Riskler (Koddan Saptanan)

- **G2 (`SUB_MAX` ve `effLuck`):** `src/game/logic.ts:78,193` `SUB_MAX`'a doğrudan bölüyor; `SUB_MAX`'ı büyütmek yerine makara/misina tavanını ayrı tutmak veya `effLuck` paydasını sabitlemek şans dengesini korur (`analiz/T12.md` ile uyumlu).
- **G2 (`bar.ts` / `exhaust.ts` işaret terslenmesi):** `1 - this.p.line * 0.02` (`bar.ts:21`, `exhaust.ts:44`) `line >= 50` olduğunda 0 veya negatif olur; `tight()` (`shared.ts:90-93`) `reel > 33`'te beklenmedik genişleme yapar. Tavan artırılırken bu formüller üstten/alttan güvenli aralığa sıkıştırılmalıdır.
- **G3 (`server/split.ts` ve `away.ts`):** `workerAssist` şu an `SHARED_KEYS` altında tekil bir nesnedir; çok oyunculuda oyuncu başına istasyon hızlandırması için istasyon bazlı aktif süre/oyuncu haritasına geçilmeli ve `tick.ts` içinde `sim.offline` aktifken ustabaşı çarpanı devre dışı bırakılmalıdır.
- **G7 (Çift etiket noktası):** Hem `src/three/boatLabel.ts:6` (`makeNamedBoat`) hem `src/three/models.ts:329` (`makeBoat`) `look.name` için `makeLabel` oluşturuyor; gizleme ve mesafe ölçek sınırı ortaklaştırılmalıdır.
- **G8 (Kayıt uyumluluğu ve sunucu ayrımı):** Yeni kozmetik koleksiyonları (sahip olunanlar ortak `shared.meta`, kuşanılanlar kişisel `personal`) `freshMeta()`, `parse.ts` (`sanitizeGame`), `server/split.ts` (`PERSONAL_META`) ve `server/commands.ts` (`SPEC`) içine `v: 2` kayıtları bozmadan eklenmelidir.
