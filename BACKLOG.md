- [ ] T1 | 1. şahıs kamerayı varsayılan yap | S | Coder | kabul: yeni oyunda ve mevcut kayıtla ilk açılışta oyun 1. şahısta başlar, V ile 3. şahsa geçiş çalışır, tekneden inince ve mini oyun bitince oyuncunun seçtiği görünüm korunur, build geçer
- [ ] T2 | World.ts içindeki olta akışını ayrı modüllere böl | M | Coder | kabul: atış, bekleme, vuruş ve yakalama kodu src/three/ altında her biri 300 satırı aşmayan modüllere taşınır, oynanış ve denge sayıları değişmez, build ve denge geçer
- [ ] T3 | Atışa ağırlık ver: savurma, uçuş, suya düşüş | M | Coder | kabul: iki şahısta da olta önce geriye gerilip sonra savrulur, şamandıra misina ile kavisli uçar, suya değince sıçrama, halka ve "şlop" sesi çıkar, animasyon 1 saniyeyi aşmaz
- [ ] T4 | Beklemeyi canlandır: balık gölgesi ve yoklamalar | M | Coder | kabul: beklerken su altında bir gölge şamandıraya yaklaşıp dolanır, asıl vuruştan önce 1-3 küçük titreme (halka ve hafif ses) olur, ısırmaya kadar geçen ortalama süre değişmez
- [ ] T5 | Vuruş anını patlat | S | Coder | kabul: src/three/ altındaki vuruş modülünde, iki şahısta da balık vurunca şamandıra sertçe dalar, su sıçrar, olta ucu çekilir, kısa kamera sarsıntısı ve yoklama sesinden ayırt edilir bir ses olur, oyuncu ekrandaki yazıyı okumadan vuruşu yoklamadan ayırabilir, vuruş penceresi süresi değişmez
- [ ] T8 | Kaçırmayı hissettir | S | Coder | kabul: vuruşta ya da çekişte balık kaçınca olta geri yaylanır, misina boşalır veya kopar, gölge hızla uzaklaşır ve kısa bir ses çalar, gölge ve efektler sonraki atışa taşmaz, oyuncu hemen yeniden atış yapabilir
- [ ] T6 | Çekişi mini oyundan dünyaya taşı | L | Coder | kabul: dört mini oyunda da iki şahısta olta eğimi, misina gerginliği ve makara sesi anlık mücadeleye göre değişir, balık suda yön değiştirip sıçratır ve ilerledikçe yaklaşır, patron balıkta etkiler daha güçlüdür, mini oyun kuralları, zorluk ve denge sayıları değişmez
- [ ] T7 | Yakalama ödül anı | M | Coder | kabul: balık çekişin bittiği noktadan damlalarla fırlayıp oyuncunun önüne gelir ve çırpınır, tür ve boy gösterilir, nadir balık ve rekor için daha güçlü ışık ve ses çalar, sıradan balıkta sahne 1,5 saniyeyi aşmaz ve tıkla geçilebilir, geçilse de balık envantere tam bir kez eklenir
- [ ] T9 | Soyma ve satışa dokunma hissi ekle | M | Coder | kabul: her soyma hamlesinde bıçak sesi ve pul parçacıkları, soyma bitince kısa vurgu, elle satışta tezgâhtan sayaca uçan sikkeler ve para sesi vardır, NPC işlemleri bu efektleri üst üste tetiklemez, süre, fiyat ve denge değişmez
- [ ] T10 | tailscale ile funnela nasıl alırım dışa açmak istiyorum bunu | S | Coder | kabul: kullanıcının sohbetten yazdığı istek yerine getirildi: tailscale ile funnela nasıl alırım dışa açmak istiyorum bunu

ek-kontrol: vuruş, çekiş, yakalama, kaçırma, soyma, satış => npm run denge

## Kullanıcı onayı gerekli
- Atış gücü ve nişan mekaniği (basılı tutup güç ayarla, gördüğün balığın önüne at) — oltayı en çok "benim yaptığım bir şey" hissine yaklaştıracak adım bu olabilir, ama temel oynanışı ve dengeyi değiştirir; önce T3-T8'i oynayıp hâlâ eksik gelirse denenmesini öneririm
- Kupa duvarı (rekor ve patron balıkları kulübede 3D sergileme) — yakalanan balığa satıştan öte bir anlam ve uzun vadeli hedef verir, ama yeni büyük bir özelliktir
- Nadir "efsane an" olayları (martının balığı kapmaya çalışması, kancadaki balığa büyük balığın saldırması) — her atışın aynı gelmesini kırar, ama yeni oynanış kuralları ve kayıp/kazanç dengesi gerektirir

## Tur 2
- [ ] T11 | World.ts'ten birinci şahıs el/olta görünümü ve kare başı güncellemesini ayrı modüle böl | M | Coder | kabul: mantık yeni modülde, World.ts yalnızca çağırır, davranış değişmez
- [ ] T12 | 1. şahısta elleri ve oltayı canlandır: nefes/yürüme salınımı, atışta geri çekip savurma, çekişte balığın yönüne ve gerilime göre bükülme | M | Coder | kabul: bekleme, atış, çekiş ve kaçırmada olta pozu gözle ayırt edilir, 3. şahıs bozulmaz
- [ ] T13 | Misina ve şamandıraya fizik hissi ver: boştayken sarkma, çekişte gerilme ve titreme, yoklamada şamandıra dalması ve su halkası | M | Coder | kabul: misina eğriliği gerilime bağlı, her yoklamada şamandıra tepkisi ve halka görünür
- [ ] T14 | Olta akışına katmanlı ses ekle: savurma vınlaması, suya düşüş, yoklama tıkı, gerilime bağlı makara sesi, kopma | S | Coder | kabul: her olay audio.ts'te kodla üretilen ayrı ses çalar, makara sesi çekiş bitince veya iptalde susar
- [ ] T15 | Balık boyu ve nadirliğine göre his ölçekle: sarsıntı, sıçrama, su patlaması ve yakalama anı süresi | S | Coder | kabul: küçük sıradan balık kısa ve hafif, büyük/nadir balık belirgin biçimde ağır hissedilir, denge sayıları değişmez

## Tur 3
- [ ] T16 | World.ts'ten av sırasındaki kamera ve geri bildirim bağlantılarını ayrı modüle böl | M | Coder | kabul: av kamera/efekt orkestrasyonu yeni modülde, World.ts yalnızca çağırıyor, davranış aynı
- [ ] T17 | Av kamerasına odak ver: atışta şamandırayı hafif takip, vuruşta kısa FOV daralması, çekişte balığa doğru yumuşak eğilme | M | Coder | kabul: 1. şahısta üç etki görünür, fare kontrolü kilitlenmez, av bitince veya iptalde FOV ve açı normale döner
- [ ] T18 | Yakalanan balığı 1. şahısta elde göster: sudan çıkıp ele gelir, türüne ve boyuna göre çırpınır, sonra kovaya atılır | M | Coder | kabul: mevcut fishMesh modeli kullanılır, sahne 2 sn'yi aşmaz ve tuşla geçilir, envantere tek kez eklenir
- [ ] T19 | Suyu olaylara tepkili yap: atış, yoklama, çekiş ve çıkışta büyüklüğe göre halka, damla ve balık izi | S | Coder | kabul: dört olayda farklı su tepkisi var, parçacıklar havuzlanır ve av bitince temizlenir

- [ ] T20 | 1. şahısta sıradan balığın yakalama sahnesini 1,5 saniyeye sığdır | S | Coder | kabul: 1. şahısta el ve kova animasyonu dahil sıradan balığın yakalama sahnesi 1,5 saniyeyi aşmaz, tık/E/Space ile geçilebilir, geçilse de balık envantere tam bir kez eklenir
