- [ ] T1 | 1. şahıs kamerayı varsayılan yap | S | Coder | kabul: yeni oyunda ve mevcut kayıtla ilk açılışta oyun 1. şahısta başlar, V ile 3. şahsa geçiş çalışır, tekneden inince ve mini oyun bitince oyuncunun seçtiği görünüm korunur, build geçer
- [ ] T2 | World.ts içindeki olta akışını ayrı modüllere böl | M | Coder | kabul: atış, bekleme, vuruş ve yakalama kodu src/three/ altında her biri 300 satırı aşmayan modüllere taşınır, oynanış ve denge sayıları değişmez, build ve denge geçer
- [ ] T3 | Atışa ağırlık ver: savurma, uçuş, suya düşüş | M | Coder | kabul: iki şahısta da olta önce geriye gerilip sonra savrulur, şamandıra misina ile kavisli uçar, suya değince sıçrama, halka ve "şlop" sesi çıkar, animasyon 1 saniyeyi aşmaz
- [ ] T4 | Beklemeyi canlandır: balık gölgesi ve yoklamalar | M | Coder | kabul: beklerken su altında bir gölge şamandıraya yaklaşıp dolanır, asıl vuruştan önce 1-3 küçük titreme (halka ve hafif ses) olur, ısırmaya kadar geçen ortalama süre değişmez
- [ ] T5 | Vuruş anını patlat | S | Coder | kabul: balık vurunca şamandıra sertçe dalar, su sıçrar, olta ucu çekilir, kısa kamera sarsıntısı ve ayırt edilir bir ses olur, oyuncu ekrandaki yazıyı okumadan vuruşu anlayabilir
- [ ] T6 | Çekişi mini oyundan dünyaya taşı | L | Coder | kabul: dört mini oyunda da olta eğimi, misina gerginliği ve makara sesi anlık mücadeleye göre değişir, balık suda yön değiştirip sıçratır ve ilerledikçe yaklaşır, patron balıkta etkiler daha güçlüdür
- [ ] T7 | Yakalama ödül anı | M | Coder | kabul: balık sudan damlalarla fırlayıp oyuncunun önüne gelir ve çırpınır, tür ve boy gösterilir, nadir balık ve rekor için daha güçlü ışık ve ses çalar, sıradan balıkta sahne 1,5 saniyeyi aşmaz ve tıkla geçilebilir
- [ ] T8 | Kaçırmayı hissettir | S | Coder | kabul: balık kaçınca olta geri yaylanır, misina boşalır veya kopar, gölge hızla uzaklaşır ve kısa bir ses çalar, oyuncu hemen yeniden atış yapabilir
- [ ] T9 | Soyma ve satışa dokunma hissi ekle | M | Coder | kabul: her soyma hamlesinde bıçak sesi ve pul parçacıkları, soyma bitince kısa vurgu, elle satışta tezgâhtan sayaca uçan sikkeler ve para sesi vardır, NPC işlemleri bu efektleri üst üste tetiklemez, süre, fiyat ve denge değişmez

## Kullanıcı onayı gerekli
- Atış gücü ve nişan mekaniği (basılı tutup güç ayarla, gördüğün balığın önüne at) — oltayı en çok "benim yaptığım bir şey" hissine yaklaştıracak adım bu olabilir, ama temel oynanışı ve dengeyi değiştirir; önce T3-T8'i oynayıp hâlâ eksik gelirse denenmesini öneririm
- Kupa duvarı (rekor ve patron balıkları kulübede 3D sergileme) — yakalanan balığa satıştan öte bir anlam ve uzun vadeli hedef verir, ama yeni büyük bir özelliktir
- Nadir "efsane an" olayları (martının balığı kapmaya çalışması, kancadaki balığa büyük balığın saldırması) — her atışın aynı gelmesini kırar, ama yeni oynanış kuralları ve kayıp/kazanç dengesi gerektirir

- [ ] T10 | tailscale ile funnela nasıl alırım dışa açmak istiyorum bunu | S | Coder | kabul: kullanıcının sohbetten yazdığı istek yerine getirildi: tailscale ile funnela nasıl alırım dışa açmak istiyorum bunu
