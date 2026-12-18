# Balıkhane yol haritası: göç, elle toplama, yeni uğraşlar

Arda onayladı (2026-12-18). Başlangıç sürümü: 1.8.x, dal: `otopilot`.

## Her görevde geçerli kurallar

- `CLAUDE.md` kuralları geçerli: sürüm notu, build, iki remote'a push, force push yok.
- **Denge botu:** `npm run denge` her görevde geçmeli. Yeni özellik bota eklenmeden bitmiş sayılmaz.
- **`tools/denge-kurallari.ts` değiştirilmez; botun kuralları gevşetilmez.** Görev yalnız yeni özelliği bota ekler: satın alınan şeyler `tools/denge-katalog.ts`, yeni uğraş ve gelir kaynakları `tools/denge-oyuncu.ts` içine (toplama mekaniği: `gatherModel`). Eşik tutmuyorsa denge sayıları düzeltilir; yine tutmuyorsa dur ve bildir.
- **Boş saat yok:** hiçbir oyun saatinde "alınacak hiçbir şey yok" durumu olmaz.
- **Eski kayıtlar korunur:** inciler, yetenekler, seviyeler silinmez ve azaltılmaz. Yeni alanlar `freshGame` ve `parse.ts` içine varsayılanıyla eklenir, kayıt sürümü `v: 2` kalır.
- **Göç zorunlu değil:** hiçbir şey göçle kilitlenmez, "göçle açılır" yazısı konmaz. Fark yalnız ekonomiden gelir.
- Çevrimiçi dünyada yeni eylemler `server/commands.ts` üzerinden de çalışmalı.

## Faz 0: Denge botu (TAMAMLANDI, v1.8.2)

`npm run denge` yaklaşık 3 dakika sürer. Göçsüz (işçiye bırakan, elle toplayan) ve göç eden oyuncuları 100 oyun saati oynar, kural tutmazsa 1 koduyla çıkar.
Kurallar ilgili görev yapılınca kendiliğinden zorunlu olur; öncesinde "HEDEF" diye yazılır:

| Kural | Ne zaman zorunlu | v1.8.2'de ölçülen |
|---|---|---|
| 60 dk'dan uzun alımsız süre yok | ilk 15 saat şimdi; 100 saatin tamamı Y2 ile | ilk 15 saat tutuyor; sonrasında tutmuyor |
| Göçte inci üst sınırı | Y1 ile | tutmuyor (1e14 kazançta 20.000 inci) |
| Göç etmeyen her şeyi bitiremez | Y2 ile | tutmuyor (yaklaşık 20. saatte bitiyor) |
| Göç sonrası tur en az 1,3 kat hızlı | Y3 ile | 1,9 kat (inciler bolken) |

Botun oyuncusu hiç ara vermeden ve beklemeden oynar; gerçek oyuncu daha yavaştır. Sayıları birbiriyle karşılaştırmak için kullan.

## Faz 1: Ekonomi ve göç

- [ ] Y1 | İnci kazancını azalt | S | Coder | kabul: `pearlsForMigrate` azalarak artan bir eğri kullanır (başlangıç önerisi `max(0, 20 × log10(kazanç / 1e8))`; `denge-kurallari.ts` içindeki inci üst sınırlarını geçmez); birikmiş inciler ve alınmış yetenekler değişmez; npm run build ve npm run denge geçer
- [ ] Y2 | Pahalılaşan yeni yükseltme seviyeleri | L | Coder | kabul: Alet, makara, misina, kova, pazar ve işçi yükseltmelerine mevcut tavanın üstünde seviyeler eklenir; kilit ve "göç" yazısı yoktur, yalnız fiyat gittikçe ağırlaşır; mevcut seviyelerin fiyatı pahalılaşmaz ve hiçbir tavan düşmez; olta ve bıçak 50'de kalır; bot göçsüz oyuncunun tıkanmadığını, göç atanın aynı seviyeye belirgin daha hızlı ulaştığını gösterir
- [ ] Y3 | Yeni göç yetenekleri | M | Coder | kabul: inciyle alınan, etkisi oyunda hissedilen yeni yetenekler eklenir (yeni seviyelere ulaşmayı hızlandıracak gelir, indirim, toplama verimi gibi); eski yetenekler ve seviyeleri aynen kalır; yeni yetenekler bota eklenir

## Faz 2: Elle toplama

- [ ] Y4 | Nokta tıklamalı odun ve taş | M | Coder | kabul: balta savurma ve çatlak mekaniği kalkar; ağaçta ve kayada 4 nokta çıkar, noktanın süresi dolunca yenisi gelir, ceza yoktur; panel açıkken süre işlemez; demir değişmez; yardım metinleri güncellenir; noktalar yalnız tıklama/dokunmayla çalışır, basılı tutma saymaz
- [ ] Y5 | Balta ve kazma kademeleri | M | Coder | kabul: Alet seviyesi yükseldikçe ağaç/kaya başına ödül kademeli artar (yön: 2, 4, 8, 16, 32; sayılar ve eşik seviyeleri botla ayarlanır); işçi üretimi anlamsız kalmaz; Alet ekranında sıradaki kademe görünür

## Faz 3: Yeni uğraşlar

- [ ] Y6 | Ustabaşı | M | Coder | kabul: oyuncu işçinin yanında **çalışırken** (yalnız durmak yetmez) o işçiler hızlanır; etki ekranda görünür; ilk işçi alınınca bir kez açılır pencereyle anlatılır; bota eklenir
- [ ] Y7 | Altın ağaç ve altın kaya | S | Coder | kabul: ara sıra belirir, uzaktan ayırt edilir, normalden çok ödül verir; sıklık ve ödül botla ayarlanır
- [ ] Y8 | Usta siparişleri | M | Coder | kabul: köy panosunda normal kontratlardan daha çok para veren siparişler; özel para birimi eklenmez, ileride eklenebilecek biçimde ödül alanı ayrı tutulur; bota eklenir
- [ ] Y9 | Fırtınada dönüş riski | M | Coder | kabul: uyarı fırtınadan 60 sn önce gelir; fırtına başlayınca tekne oyuncunun kontrolünde kalır, 30 sn geri sayım görünür; süre içinde iskeleye dönmezse ambardaki balıklar silinir ve tekne iskeleye alınır; tekne ve yükseltmeler kalır; oyun kapanır ya da bağlantı koparsa balık silinmez; zorla otomatik dönüş kalkar; süreler en uzak bölgeden dönülebilecek biçimde denenir

## Faz 4: Düzeltme

- [ ] Y10 | "50 kombo" başarımı alınabilsin | S | Coder | kabul: kombo 50'ye ulaşabilir (bugün `src/three/cleaning.ts` 20'de kesiyor); soyma gücü bonusu bugünkü 20 kombo üstüne çıkmaz

## Faz 5: Telefon desteği (en son)

- [ ] Y11 | Dokunmatik kontroller | L | Coder | kabul: telefonda yürüme, bakma, etkileşim, av, soyma, nokta toplama ve paneller dokunarak çalışır; dar ekranda düzen taşmaz; fare ve klavye davranışı değişmez

## Sonraya bırakılanlar (bu haritada yok)

Olta ve bıçakta 50 üstü seviyeler ve yeni balık türleri; özel para birimi; tekne yükleme seferi; büyük köy projesi; demirin elle toplanması; toplama komutuna hız sınırı.
