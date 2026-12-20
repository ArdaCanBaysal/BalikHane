Claude, bu bir Otopilot işi ve şimdiden onaylıyorum. Sormadan
ardai_otopilot_start çağır: proje balik-oyunu, azami_yineleme 200, hedef
bu mesajın TAMAMI, özetlemeden. Ben uyuyacağım, soru bekleme.

GECE GÖREVİ: Balıkhane (GitHub: ArdaCanBaysal/BalikHane)
Ben uyuyacağım. Otopilot ile, durmadan, baştan sona yap.

İLK İŞ: Bu mesajın TAMAMINI, özetlemeden ve kısaltmadan docs/GECE-GOREVI.md
dosyasına kaydet. Her görevden önce o dosyayı oku.

━━━ YEDEK VE DAL (her şeyden önce) ━━━
- Başlamadan önce yedek al: o anki commit'e "yedek-gece-baslangic" etiketi
  koy, etiketi Forgejo'ya gönder. Oyun veritabanını
  (~/.local/share/balikhane-mp/balikhane.db) sqlite3 .backup ile tarihli bir
  dosyaya yedekle.
- Her görevden önce yeni bir yedek etiketi koy. Silme, üzerine yazma ya da
  veri dönüştürme öncesi ilgili dosyanın yedeğini al. Hiçbir yedeği silme.
- Başlangıç noktası otopilot dalı ve yereldeki gönderilmemiş commit'ler.
  Bunlardan "gece-2026-12-19" adlı yeni bir dal aç, bütün işi orada tut.
- otopilot ve main dallarına PUSH YOK. Yalnız gece dalını push et.
- Yeni dal açamıyorsan Savaş'ın dalına ekle (force push yok, Savaş'ın hiçbir
  commit'ini silme). O da olmazsa hiç push etme.

━━━ ÇALIŞMA KURALLARI ━━━
- Bana soru sorma, onay bekleme. Kararsız kalırsan en sade ve geri alınabilir
  olanı seç, kararını docs/GECE-RAPORU.md dosyasına yaz.
- Kota ya da hesap payı biterse sıradaki hesaba/modele kendin geç. Hepsi
  bittiyse bekleyip yeniden dene. Buna iznim var.
- Hata alırsan nedenini bul ve farklı bir yolla en az 3 kez dene. Yine olmazsa
  yalnız o görevin değişikliğini geri al, rapora yaz, sonraki göreve geç.
- Git, çakışma ve denge işlerini güçlü modele (Claude) ver.
- Her görevden önce fetch yap ve otopilot'taki yeni commit'leri gece dalına al
  (Savaş da push ediyor). Rebase çakışırsa "git rebase --abort" yap, merge ile
  birleştir, iki tarafın işini de koru. Force push yok.
- Her görev: npm run build + npm run server:test + npm run denge geçecek,
  sürüm notu (sade Türkçe) eklenecek, commit, gece dalını iki remote'a push.
  Denge testi birkaç dakika sürer; en az 10 dakika zaman tanı.
- tools/denge-kurallari.ts değişmez. Eşik tutmuyorsa oyunun sayılarını ayarla.
  Yeni satın almalar tools/denge-katalog.ts'e, yeni gelir/uğraşlar
  tools/denge-oyuncu.ts'e eklenir. Botu kolaylaştırarak kural geçirme.
- Eski kayıtlar, inciler, yetenekler, seviyeler ve kozmetikler korunur.
  Kayıt sürümü v: 2 kalır. Her yeni alan freshGame + parse.ts içine girer.
  Her yeni eylem çok oyunculuda da (server/commands.ts) doğrulanarak çalışır.
- Görsel işleri tarayıcıda hem masaüstü hem telefon boyutunda dene ve ekran
  görüntüsüne bak. Denemediğin şeye "çalışıyor" deme.

━━━ G1. TOPLAMA MİNİ OYUNU (odun ve taş) ━━━
Akış: ağaca/kayaya yaklaş → E → toplama moduna gir.
- Modda karakter yürümez, KAFA/KAMERA SABİT. Fare imleci serbest (pointer lock
  bırakılır). Kamera ağacı/kayayı güzelce kadraja alan sabit bir açıda durur.
- Nesnenin üstünde aynı anda 4 nokta. Tıklayınca (telefonda dokununca) puan.
  Süresi dolan noktanın yerine yenisi gelir, ceza yok.
- Noktalar birbirine binmez, HUD altında kalmaz, telefonda parmakla basılacak
  büyüklüktedir. Basılı tutmak saymaz; iki tık arası en az 80 ms.
- Ağaç devrilince/kaya kırılınca moddan otomatik çıkılır. E ya da Esc ile de
  çıkılır, ilerleme kaybolmaz. Panel açıkken süreler durur. Çıkışta kamera eski
  haline döner.
- Her tıkta vuruş sesi, kıymık/taş parçası, hafif sarsıntı, uçan "+1".
Sayılar (ŞU AN YANLIŞ: 1 odun için 12 tık gerekiyor):
- Ağaç/kaya başına 4 isabet. Ağaç başına ödül Alet 0'da 2 (2 noktada 1),
  Alet 3'te 4, 6'da 8, 9'da 16, 12'de 32, 15'te 64. Alet'e yeni seviye
  eklenirse kademe devam eder ama artış yavaşlar.
- Ödül kesirli görünmez. Ekonomi taşarsa maliyetleri botla ayarla; ilk
  kademeyi değiştirme. İşçi üretimi de anlamlı kalacak kadar ölçeklensin.
- Demir değişmez. Altın ağaç/kaya korunur.

━━━ G2. GÖÇ VE PAHALILAŞAN SEVİYELER (geçen sefer yapılamadı) ━━━
Önce analiz/T12.md içindeki riskleri oku.
Amaç: oyuncu "göç atıp daha güçlü dönmeliyim" desin. Zorunluluk, kilit ya da
"göçle açılır" yazısı YOK; yalnız para yetmez olsun, yavaş yavaş ağırlaşsın.
- Alet, makara, misina, kova, pazar, kuyruk ve köylü yükseltmelerine mevcut
  tavanın üstünde seviyeler ekle. Mevcut seviyelerin fiyatı artmaz.
  Olta ve bıçak 50'de kalır.
- "Ustalık" seviyeleri ekle: balık değeri, işçi hızı, toplama verimi,
  satış kapasitesi. Çok yüksek tavanlı (100), her seviye küçük bonus,
  fiyat geometrik artar (başlangıç denemesi ×1,15–1,35). Bunlar hem boş saati
  doldurur hem göç etmeyenin her şeyi bitirmesini engeller.
- Ustalık göçte sıfırlanır; inci yetenekleri ustalığa daha hızlı ulaştırır.
- Tavanları kırpan yerleri güncelle (parse.ts, SUB_MAX, classCap, komutlar);
  yeni seviye kaydedip yükleyince kaybolmasın. Mini oyun formülleri taşmasın.
- Büyük sayılar arayüzde okunur kalsın.
Kabul: npm run denge'de 100 saatte 60 dakikadan uzun alımsız süre yok, göç
etmeyen her şeyi bitiremiyor, göç sonrası tur en az 1,3 kat hızlı, inci
sınırları tutuyor. Geçen sefer 20. saatten sonra 61–71 dakikalık boşluklar ve
%100 bitme yüzünden kaldı.

━━━ G3. USTABAŞI: HER İSTASYONDA ━━━
Oyuncu bir işi AKTİF yaparken o işin köylüleri hızlanır:
- İskelede balık tutuyorsa iskele balıkçıları; gölette gölet balıkçıları;
  koyda ve açık denizde de kendi bölgesinin balıkçıları.
- Soyuyorsa soyucular; satış yapıyorsa satıcılar; balık taşıyorsa hamallar;
  odun/taş topluyorsa o işin işçileri; fırını doldurup topluyorsa ocakçılar.
- Hız +%40, iş bitince 10 sn sürer, üst üste binmez. Yalnız durmak, AFK ya da
  çevrimdışı sayılmaz.
- Ekranda "Ustabaşı: İskele balıkçıları +%40" rozeti; etkilenen köylülerin
  üstünde küçük simge. Çok oyunculuda her oyuncu kendi istasyonunu hızlandırır.

━━━ G4. İLK 10 DAKİKA REHBERİ VE TANITIM PENCERELERİ ━━━
- Yeni oyuncuya sıralı adımlar: yürü → olta at → balığı çek → soy → sat →
  olta yükselt → odun topla → ilk bina → ilk köylü. Hedef yerde ok/işaret,
  adım tamamlanınca kendiliğinden ilerler.
- Her şey ilk açıldığında/alındığında bir kez, ne işe yaradığını anlatan kısa
  pencere: tezgâh, her bina, her köylü türü, ustabaşı, yem, tekne, ray,
  makine, sipariş, kontrat, müze, göç, fırtına, altın ağaç.
- Her pencerede iki düğme: "Devam et" ve "Rehberi atla". Pencere açıkken oyun
  girdisi durur. Ayarlarda "Rehberi yeniden göster".
- Eski oyuncuya (balık tutmuş kayda) baştan rehber gösterme; yalnız yeni
  özelliklerin penceresi çıksın.

━━━ G5. FPS OPTİMİZASYONU ━━━
GRAFİK KALİTESİNİ DÜŞÜRME: gölge, çözünürlük, efekt ve yoğunluk aynı kalacak.
- Önce ölç: draw call, üçgen, kare başı CPU süresi (köy, açık deniz, kalabalık
  köylü, gece, fırtına). Sonuçları rapora önce/sonra olarak yaz.
- Instancing ve statik birleştirme (mergeStatic), malzeme/geometri paylaşımı,
  görünmeyeni çizmeme, her karede bellek ayırmayı kaldırma, parçacık havuzu,
  uzaktaki animasyonları seyrek güncelleme, gölge haritasını gerektiğinde
  güncelleme, React HUD'un gereksiz yeniden çizimini kesme, kullanılmayan
  kaynakları dispose etme.
- Önce/sonra ekran görüntüleri aynı görünmeli. Ekran kartsız ortamda ölçülen
  FPS'e güvenme; draw call ve CPU süresine bak.

━━━ G6. ORTAK GEMİ (çok oyunculu) ━━━
Önce bugün mümkün mü incele. Değilse yap:
- Tekneye ilk binen kaptan olur ve sürer. Diğerleri iskelede yanındayken
  "E: Gemiye bin". Yolcu sayısı gövdeye göre 2/3/4/6.
- Gemi hareket ederken kaptan olmayan olta ATAMAZ; atılmış oltası balık ve
  yem kaybettirmeden toplanır. Gemi durunca herkes güvertede kendi yerinden
  atabilir.
- Herkes geminin üstünde doğru yerde görünür, gemiyle birlikte hareket eder,
  titremez. İniş yalnız iskelede.
- Kaptan koparsa gemi iskeleye döner, kimse ve hiçbir balık kaybolmaz.
- Fırtına kuralı gemidekilerin hepsine uygulanır. Sunucu yetkilidir.
- İki tarayıcı oturumuyla gerçekten dene.

━━━ G7. GEMİ ADI EKRANI KAPATIYOR ━━━
Gemideyken kendi geminin ad etiketi gizlensin (1. ve 3. şahıs). Dışarıdakiler
görmeye devam etsin ve yaklaşınca etiket ekranı kaplayacak kadar büyümesin.

━━━ G8. KİŞİSELLEŞTİRME (Gardırop büyüsün) ━━━
Hepsi kodla low-poly, kendi özgün tasarımımız (telifli karakter/marka yok).
Yalnız görünüş; güç vermez. Mevcut şapka pasifleri aynen kalır.
- Üst (8): sarı yağmurluk, örgü kazak, balıkçı yeleği, denizci çizgili,
  kapüşonlu, oduncu gömleği, aşçı önlüğü, kaptan ceketi.
- Alt (5): salopet, şort, kargo, çizmeye sokulan pantolon, etek.
- Ayakkabı (4): lastik çizme, bot, sandalet, palet.
- Aksesuar (8): yuvarlak gözlük, güneş gözlüğü, sırt sepeti, atkı, sakal,
  bıyık, deniz kabuğu kolye, sırt çantası.
- Şapka (10): balık şapka, ahtapot şapka, kurbağa bere, dalgıç maskesi,
  çiçek tacı, denizci beresi, kulaklık, yaprak şapka, yengeç taç, fener başlık.
- Olta görünümü (10): bambu, sakura, mercan, buz, lav, neon, gökkuşağı,
  korsan, altın, balina kemiği; her birinin kendi şamandırası ve misina rengi.
- Balta/kazma görünümü (5) ve yoldaş (4: martı, kedi, yengeç, papağan;
  yalnız peşinden gelir).
- Gemi: yeni boya, bayrak ve burun süsü.
- Kazanma yolları: başarımlar, patronlar, kasalar, gezgin tüccar, hazine,
  usta siparişleri, koleksiyon dönüm noktaları. Başlangıçta her kategoriden
  2 parça bedava.
- Gardırop: kategorili, dönen 3D önizlemeli; kilitli parça silüet + "nasıl
  açılır". Çok oyunculuda herkes birbirinin görünümünü görür.

━━━ SIRA VE BİTİŞ ━━━
Sıra: G1, G2, G7, G3, G4, G6, G8, G5 (optimizasyon en son, her şeyi ölçsün).
Bitince docs/GECE-RAPORU.md: her görev için yapıldı / yapılmadı, neyi nasıl
denedin, neyi DENEYEMEDİN, verdiğin kararlar, yedek etiketleri ve geri dönüş
komutları. Bir şey eksikse "bitti" deme.
