// Sürüm notlarının TEK kaynağı. En yeni kayıt en üste eklenir; güncel sürüm numarası ilk kayıttan okunur.

export type ChangeKind = 'eklendi' | 'düzeldi' | 'değişti' | 'kaldırıldı';

export interface Release {
  version: string;
  date: string; // YYYY-AA-GG
  title: string;
  changes: { type: ChangeKind; text: string }[];
}

const e = (text: string) => ({ type: 'eklendi' as const, text });
const d = (text: string) => ({ type: 'düzeldi' as const, text });
const g = (text: string) => ({ type: 'değişti' as const, text });
const k = (text: string) => ({ type: 'kaldırıldı' as const, text });

export const CHANGELOG: Release[] = [
  { version: '1.21.6', date: '2026-12-19', title: 'Makara, misina ve kova tavanları', changes: [
    g('Makara (30), misina (30) ve kova (50) yükseltme tavanları eski seviyelerin fiyatı ve etkisi korunarak yükseltildi'),
  ] },
  { version: '1.21.5', date: '2026-12-19', title: 'Pazar, kuyruk ve köylü tavanları', changes: [
    g('Pazar (18), kuyruk kapasitesi (25), Lonca (9) ve köylü sınıf/pazarlık yükseltme tavanları (50 / 25) eski seviyelerin fiyatı ve etkisi korunarak yükseltildi'),
  ] },
  { version: '1.21.4', date: '2026-12-19', title: 'Rehber 3B hedef oku ve toplama HUD düzeni', changes: [
    e('Etkin rehber adımının hedefi 3B sahnede süzülen ok ve zemin halkasıyla gösteriliyor; adım bitince veya hedef yoksa kayboluyor'),
    d('Ayarlar sekmesindeki kontrol açıklaması gerçek tuşlarla (G, B, T ve yeni toplama kipi) güncellendi'),
    d('Toplama noktaları ve ilerleme çubuğu 1. ve 3. şahısta HUD panelleri ve mini haritanın üstüne binmeyecek şekilde hizalandı'),
  ] },
  { version: '1.21.3', date: '2026-12-19', title: 'Gardırop kazanma yolları ve gemi süsleri', changes: [
    e('Kilitli tüm gardırop parçalarının kazanma yolları (başarım, bölge patronu, kasa, gezgin tüccar, hazine, usta siparişi ve koleksiyon) bağlandı'),
    e('Yeni gemi boyaları (Derin Lacivert, Mercan) ve gemi bayrakları (Dalga, Deniz Feneri) eklendi'),
    d('Eski kayıtlarda önceden kazanılmış başarım, patron ve koleksiyon ödülleri gardıroba otomatik işleniyor'),
  ] },
  { version: '1.21.2', date: '2026-12-19', title: 'Ustalık satın alma arayüzü', changes: [
    e('Köy sekmesine 4 ustalık yükseltmesi (Değer, İşçi, Toplama ve Pazar Ustalığı) seviye, fiyat ve alınabilirlik durumuyla eklendi'),
    d('Tek oyunculu, çok oyunculu sunucu ve denge botu aynı ustalık kuralını kullanıyor'),
  ] },
  { version: '1.21.1', date: '2026-12-19', title: 'Rehber ve tanıtım pencereleri', changes: [
    d('İlk yem seçildiğinde ve altın kaya bulunduğunda da tanıtım penceresi açılıyor; ustabaşı tanıtımı yalnızca ilgili köylü varken çıkıyor'),
    d('Rehber veya tanıtım penceresi açıkken fare kilidi ve dokunmatik hareket dahil tüm oyun girdisi durduruluyor'),
    d('Ayarlar üzerinden rehber yeniden başlatıldığında açık panel kapatılıyor ve başlangıç ekranındayken eski kayıtlar için tanıtım birikmiyor'),
  ] },
  { version: '1.21.0', date: '2026-12-19', title: 'Çok oyunculuda tam görünüm', changes: [
    e('Diğer oyuncuların kıyafet, şapka, aksesuar, olta, alet ve yoldaşları artık çevrimiçi dünyada görünüyor'),
    e('Tekne kaptanının burun süsü, gemi boyası ve bayrağı diğer oyunculara yansıtılıyor'),
    d('Görünüm değiştiğinde eski 3B modeller temizleniyor; sahip olunmayan kozmetikler sunucuda reddediliyor'),
  ] },
  { version: '1.20.2', date: '2026-12-19', title: 'Ustalık fiyat dengesi', changes: [
    g('Ustalık yükseltmelerinin başlangıç fiyatı ve artış oranı geç oyundaki uzun alımsız boşlukları kapatacak biçimde ayarlandı'),
  ] },
  { version: '1.20.1', date: '2026-12-19', title: 'Ustalık seviyeleri ve denge', changes: [
    e('Değer, işçi hızı, toplama verimi ve pazar kapasitesi için 100 seviyelik ustalık yükseltmeleri eklendi'),
    g('Geç oyun alım boşluklarını kapatmak için ustalık fiyat eğrisi dengelendi'),
  ] },
  { version: '1.20.0', date: '2026-12-19', title: 'Ortak gemi', changes: [
    e('Çevrimiçi dünyada E ile gemiye bin; ilk yolcu kaptan olur, diğer yolcular güvertedeki ayrı yerlerinde görünür'),
    d('Gemi konumu sunucu görüntülerinden yumuşakça izlenir; yolcular gemiyle birlikte hareket eder ve yalnız kaptan sürer'),
  ] },
  { version: '1.19.1', date: '2026-12-19', title: 'Tekne adı etiketi', changes: [
    d('Teknedeyken kendi teknenin adı gizlenir; kıyıdan yaklaşınca etiket ekranda aşırı büyümez'),
  ] },
  { version: '1.19.0', date: '2026-12-19', title: 'Ustalık ve alet seviyeleri', changes: [
    g('Olta ve bıçak 100. seviyeye kadar yükseltilebilir; balıkçı ve soyucu ustalıkları da bu seviyelere ulaşabilir'),
    g('Balıkçı ve soyucu ustalığı fiyatları her seviyede ×1,25 artar'),
  ] },
  { version: '1.18.0', date: '2026-12-19', title: 'İlk oyun rehberi', changes: [
    e('İlk adımları hedef işaretiyle takip et; rehber yeni oyuncuya otomatik ilerler ve eski kayıtları baştan başlatmaz'),
    e('Binalar, köylüler ve yeni özellikler ilk açıldığında kısa tanıtım penceresi gösterir; ayarlardan rehberi yeniden başlatabilirsin'),
  ] },
  { version: '1.17.0', date: '2026-12-19', title: 'Odun ve taş toplama', changes: [
    e('Ağaca ya da kayaya yaklaş, E ile sabit toplama kipine gir; dört noktaya tıklayarak veya dokunarak dört isabette bitir'),
    d('Toplama kipinde imleç serbest, kamera ve karakter sabit; E veya Esc ile ilerlemeni kaybetmeden çık'),
    g('Alet ödülleri 0/3/6/9/12/15 seviyelerinde 2/4/8/16/32/64 odun veya taş oldu; işçi üretimi de aynı ölçeğe göre artıyor'),
  ] },
  { version: '1.16.0', date: '2026-12-18', title: 'Kombo ve telefon kontrolleri', changes: [
    d('Soyma kombosu artık 50’ye ulaşabiliyor; soyma gücü bonusu 20 kombo tavanını aşmıyor'),
    e('Telefonda dokunmatik yön çubuğuyla yürü, kaydırarak bak, ekrandaki düğmelerle etkileş, avlan, soy ve panelleri kullan'),
    d('Dar ekranda oyun göstergeleri, paneller ve dokunmatik düğmeler ekrana sığacak biçimde düzenlendi'),
  ] },
  { version: '1.15.0', date: '2026-12-18', title: 'Fırtınada dönüş riski', changes: [
    e('Fırtına yaklaşırken 60 saniye önceden uyarı al; fırtına başlayınca tekneyi kendin sürüp 30 saniye içinde iskeleye dön'),
    d('Süre dolarsa ambar balıkları kaybolur ve tekne iskeleye döner; tekne yükseltmeleri korunur. Oyun kapanır veya çevrimiçi bağlantı koparsa ceza uygulanmaz'),
  ] },
  { version: '1.14.0', date: '2026-12-18', title: 'Usta siparişleri', changes: [
    e('Köy panosunda normal kontratlardan daha yüksek sikke ödüllü Usta Siparişleri açılır; özel para ödülü alanı ilerisi için ayrı tutulur'),
  ] },
  { version: '1.13.0', date: '2026-12-18', title: 'Altın ağaç ve altın kaya', changes: [
    e('Nadiren beliren, uzaktan ALTIN işaretiyle ayırt edilen ağaç ve kayalardan 4 kat fazla odun ya da taş topla'),
  ] },
  { version: '1.12.0', date: '2026-12-18', title: 'Ustabaşı', changes: [
    e('Aktif işinde ilgili köylüler %40 hızlanır; etki iş bitince 10 saniye sürer'),
    e('Ustabaşı; balıkçıları, soyucuları, satıcıları, hamalları, toplayıcıları ve ocakçıları destekler'),
  ] },
  { version: '1.11.0', date: '2026-12-18', title: 'Balta ve kazma kademeleri', changes: [
    e('Alet seviyesi yükseldikçe her ağaç ve kayadan daha çok odun ve taş topla'),
    e('Alet ekranında mevcut toplama ödülünü ve sıradaki ödül kademesini gör'),
  ] },
  { version: '1.10.0', date: '2026-12-18', title: 'Nokta tıklamalı odun ve taş', changes: [
    g('Odun ve taş toplama yenilendi: balta savurma ve taş çatlağı kaldırıldı; ağaçta ve kayada 4 tıklanabilir nokta çıkıyor'),
    g('Süresi dolan noktanın yerine yenisi geliyor, kaçırmada ceza yok; panel açıkken nokta süreleri duruyor'),
    g('Noktalar yalnızca tıklama ve dokunmayla çalışıyor, basılı tutma saymıyor'),
  ] },
  { version: '1.9.0', date: '2026-12-18', title: 'Göç yetenekleri', changes: [
    e('Göçten sonra deniz incisiyle Bereketli Ağ yeteneğini alıp balık satış gelirini artırabilirsin'),
    e('Usta Toplayıcı yeteneği odun ve taşı daha az güçle toplamayı sağlar'),
  ] },
  { version: '1.8.3', date: '2026-12-18', title: 'Göç dengesi', changes: [
    g('Göçte kazanılan inci artık toplam kazançla yavaşlayan bir eğriyle artıyor; biriktirdiğin inciler ve aldığın yetenekler korunuyor'),
  ] },
  { version: '1.8.2', date: '2026-12-18', title: 'Denge testi', changes: [
    g('Oyunun denge testi yenilendi: göç eden ve etmeyen oyuncuları ayrı ayrı deniyor. Oyunda henüz bir değişiklik yok'),
  ] },
  { version: '1.8.1', date: '2026-12-18', title: 'Yol haritası', changes: [
    e('Sıradaki güncellemelerin yol haritası hazırlandı: göç dengesi, nokta tıklamalı odun ve taş toplama, yeni uğraşlar, telefon desteği. Oyunda henüz bir değişiklik yok'),
  ] },
  { version: '1.8.0', date: '2026-12-18', title: 'Yeni ada', changes: [
    e('Ada büyüdü ve yeniden düzenlendi: raylar hiçbir yerde yolla kesişmiyor, balıkhane ve pazar liman şeridinde, göl doğuda, Kayalık Koy karaya uzanan dar bir körfez'),
    e('Engebeli arazi: teraslı köy, taş merdivenler ve korkuluklar, kuzey kıyısında yalı kayalıkları ve kaya sütunları, koya inen ahşap merdiven'),
    e('Pazar rayı satıcıya kadar uzanıyor; durağında teslim kasası doluyor'),
    e('Festival: balonlar yere bağlı, ışıklar direkler arasına gerili iplerde, yere renkli ışık vuruyor; akşam başlayıp gece boyunca sürüyor'),
    g('Binalar, karakterler, tekneler, eşyalar, balıklar, vagon ve raylar yeniden yapıldı; binalar karaktere göre ölçeklendi, bacalardan duman tütüyor'),
    g('Yollar kumlu patika, kıyılarda kumsal; çimen ve çiçekler kümeli; yeni mini harita görünümü'),
    g('Simgeler yeni çizildi; oyun dosyası küçüldü'),
    g('Sokak lambaları yanındaki yola bakıyor; oduncu ve madenci gerçek ağaca ve kayaya vuruyor; teknedeki balıkçılar tam boy'),
    g('Yer yazıları uzaklığa, sise ve fırtınaya göre soluyor; Gezgin Tüccar bir gün kalıyor'),
    d('Fırtınada dalgalar artık adanın içinden görünmüyor'),
    d('Lonca\'nın arkasındaki fazla çatı, ters bükülen dirsekler, tente içine giren satıcı ve yerin altında kalan tüccar düzeldi'),
  ] },
  { version: '1.7.0', date: '2026-12-18', title: 'Kalabalık köy', changes: [
    e('Kulübeler artık büyütülebilir: 10 kulübe kurulunca Köy sekmesinden 5 seviyeye kadar büyüt, kulübe başına 6 köylüye kadar yer (en fazla 60 köylü)'),
    e('Sıradaki bölge göstergesi: üst çubukta açılmaya en yakın bölgenin şartları ve ilerlemesi; Bölgeler listesinde şart çubukları'),
    e('Kilitli iskelelerde ip ve şart tabelası; yeni açılan bölgenin iskelesinde ilk avına kadar ışık sütunu'),
    g('Mini oyunlar daha duyarlı: tıklama gecikmesi telafi ediliyor, Ritim\'de yeşil dilim biraz genişledi, Koşu & Çekiş\'te karşı hamle penceresi uzadı, atışta mükemmel bölge daha adil'),
    g('Soyma makineleri artık kendi seviyelerinin üstündeki balıkları da soyuyor (daha yavaş); yüksek seviyeli balıkta bantın tamamen durması düzeldi'),
    g('Büyük teknelerde kaptan köşkü kıça alındı; teknedeyken köşk saydamlaşıyor, birinci şahısta direk görüşü kapatmıyor'),
    g('Demir her yerde demir simgesiyle görünüyor (zincir simgesi kaldırıldı)'),
  ] },
  { version: '1.6.0', date: '2026-12-18', title: 'Kayıt kodu: çevrimiçi yükleme ve düzeltmeler', changes: [
    e('Dünya sahibi, tek oyunculu kayıt kodunu çevrimiçi dünyasına yükleyebiliyor (eski hali sunucuda yedeklenir)'),
    d('"Koddan yükle" artık her hatada "Kod geçersiz." demiyor; sebebini söylüyor (kod eksik, base64, JSON, sürüm)'),
    d('Satır satır bölünmüş ya da boşluklu yapıştırılan kodlar açılıyor'),
    d('Daha yeni bir sürümden alınan kodlar reddedilmiyor'),
    g('Çevrimiçi dünyadayken "Kaydı sıfırla" kapalı (orada zaten çalışmıyordu)'),
  ] },
  { version: '1.5.0', date: '2026-12-18', title: 'Sürüm notları', changes: [
    e('Sol alta güncel sürümü gösteren "Sürüm Notları" düğmesi eklendi'),
    e('Yeni bir sürüm çıktığında neler değiştiğini anlatan panel kendiliğinden açılıyor'),
  ] },
  { version: '1.4.1', date: '2026-12-18', title: 'Kayıt düzeltmesi', changes: [
    d('Gardırop güncellemesinden önce kurulmuş çok oyunculu dünyalar açılırken oyunun çökmesi düzeltildi'),
  ] },
  { version: '1.4.0', date: '2026-12-18', title: 'Topluluk ve mevsimler', changes: [
    e('B tuşu veya düğmeyle hata ve öneri bildirme'),
    e('Köylülere Türkçe adlar verildi; adlarını değiştirebilirsin'),
    e('T tuşuyla 8 farklı hareketli emote'),
    e('Dört mevsim: yaprak, zemin ve su rengi değişiyor; yaprak, kar ve çiçek yağıyor (ayarlardan kapatılabilir)'),
    g('Grafik akıcılığı artırıldı; oyun kasarsa düşük kaliteye kendiliğinden geçiyor'),
  ] },
  { version: '1.3.0', date: '2026-12-18', title: 'Ada olayları', changes: [
    e('Hazine haritası bulup kazı yapma'),
    e('Dönen şeritli kasa açma ekranı'),
    e('Köy olayları: gezgin tüccar, festival, kıyıya vuran şişe ve misafir balıkçı'),
    e('Patron balıkları ilk kez yenince kalıcı şapka, kaplama, boya veya bayrak ödülü'),
    e('Kasandan balık aşıran martı; zamanında ürkütmesen de balığı geri getiriyor'),
  ] },
  { version: '1.2.0', date: '2026-12-18', title: 'Gardırop ve tekne', changes: [
    e('Gardırop: karakter ve saç renkleri, 16 şapka ve olta kaplamaları'),
    e('Daha değerli 6 garip balık çeşidi ve ansiklopedi kayıtları'),
    e('Teknede balık sürüsü, yüzen sandık, fırtına uyarısı ve otomatik pilot'),
    e('Teknene ad, boya ve bayrak seçebilirsin'),
    k('Teknedeki yakıt ve menzil kalıntıları kaldırıldı'),
  ] },
  { version: '1.1.0', date: '2026-12-18', title: 'Görevler ve nişan', changes: [
    e('G tuşu veya göz düğmesiyle görev alanını açıp kapatma'),
    e('Olta atarken suda hedef halkası'),
    g('Olta artık baktığın yöne atılıyor, gerekirse suya doğru düzeltiliyor'),
    d('Köylülerin tuttuğu, soyduğu ve sattığı balıklar artık kontratları ve pazar talebini ilerletiyor'),
  ] },
  { version: '1.0.0', date: '2026-12-18', title: 'Çok oyunculu', changes: [
    e('Hesapla giriş yapma ve ortak dünyalar'),
    e('Aynı dünyadaki oyuncuları adlarıyla görme ve oyuncu listesi (en fazla 8 kişi)'),
    e('Bağlantı koparsa kendiliğinden yeniden bağlanma'),
  ] },
  { version: '0.9.0', date: '2026-12-17', title: 'Oyun testi iyileştirmeleri', changes: [
    e('Köylülerin işlerini tek alandan dağıtma'),
    g('Yol ağı ve ray güzergâhları yeniden düzenlendi'),
    g('Mini harita ayrıntılı hale geldi; yalnız açtığın bölgeleri, binaları ve hatları gösteriyor'),
    g('Soyma makinesi en az bir soyucu kadar hızlı başlıyor'),
    g('Müzeye bağış düğmesi küçültüldü'),
    d('Ray, simge, balık akışı ve Lonca sorunları giderildi'),
    d('Köylü balıkçılar, sen yakalamadan bölge patronunun türünü tutamıyor'),
  ] },
  { version: '0.8.0', date: '2026-12-17', title: 'Toplama ve üretim', changes: [
    e('Odun ve taşı fare hareketiyle toplama'),
    e('Fırın, tuğla ve ocakçı köylü'),
    e('Üretimde nerede tıkanma olduğunu gösteren bilgiler'),
    e('İstersen kapatabileceğin, dışa aktarılabilen oyun analiz kaydı'),
    g('Köylü sınıfları artık tuğla ile açılıyor'),
  ] },
  { version: '0.7.0', date: '2026-12-17', title: 'Yeni balık soyma', changes: [
    e('Hedef noktalara tıklayarak balık soyma, altın nokta ve daralan kritik halka'),
    g('Temiz soyma artık isabetine göre hesaplanıyor'),
    g('Oyun sekmesi arka plandayken geçen süre tam verimle kazandırıyor'),
    d('Panel veya rehber açıkken soyma duraklıyor'),
    d('Soyma sesleri geri getirildi'),
    k('Sürükleyerek kesme mini oyunu kaldırıldı'),
  ] },
  { version: '0.6.0', date: '2026-12-17', title: 'Birinci şahıs balıkçılık', changes: [
    e('Canlı eller ve olta, gerilen misina ve dalan şamandıra'),
    e('Olta savurma, suya düşüş ve makara sesleri'),
    e('Tuttuğun balık elinde çırpınıyor; su halka ve damlalarla tepki veriyor'),
    g('Oyun artık birinci şahıs görünümle başlıyor'),
    g('Vuruş, çekiş ve yakalama anları balığın boyuna ve nadirliğine göre daha etkileyici'),
  ] },
  { version: '0.5.0', date: '2026-12-17', title: 'Yeni mini oyun ve pazar talebi', changes: [
    e('Misina gerilimi mini oyunu'),
    e('Pazar talebi: istenen türden balık satınca daha çok kazanç'),
    e('Nadir ve rekor balıklar için kutlama'),
    g('Her yem farklı bir balık tutma hissi veriyor; yem artık parasını çıkarıyor'),
    g('Alınan geliştirmeler oyunda daha belirgin hissediliyor'),
    d('Birinci şahıs hareketi daha akıcı hale getirildi'),
  ] },
  { version: '0.4.0', date: '2026-12-16', title: 'Yeni görünüm', changes: [
    g('Karakterler, köylüler, pazar ve köy binaları yeniden modellendi'),
    g('Su, kıyı, çimen, renkler ve ışık yenilendi'),
    g('İnsan hareketleri ve kamera tepkileri daha doğal'),
    d('İskele, tekne ve ray uyumu ile performans sorunları giderildi'),
  ] },
  { version: '0.3.1', date: '2026-12-16', title: 'Açılış düzeltmeleri', changes: [
    d('Oyunun açılmamasına yol açan hatalar giderildi'),
    d('Eski veya bozuk kayıtla açılış güvenli hale getirildi'),
    d('Açılış başarısız olursa siyah ekran yerine hata ekranı gösteriliyor'),
  ] },
  { version: '0.3.0', date: '2026-12-16', title: 'Yem ve kontratlar', changes: [
    e('Olta sekmesi ve tükenen yemler'),
    e('Kontratlar ve Deniz İncisi para birimi'),
    e('İlk oyun rehberi ve yeni arayüz simgeleri'),
    g('Köy ve ray geliştirmeleri, ilerleme temposu yeniden dengelendi'),
    g('Oyun kapalıyken kazanç en fazla %10 verimle hesaplanıyor'),
    d('Kayıt yükleme, tut-soy-sat akışı ve göç sonrası itibar sorunları giderildi'),
  ] },
  { version: '0.2.0', date: '2026-12-16', title: 'Daha canlı bir ada', changes: [
    e('Gökyüzü, bulutlar, sis ve hava efektleri'),
    e('Arazi, ahşap, taş ve çatı dokuları'),
    e('Yakalama ve satışta sıçrama, parçacık ve ses efektleri'),
    g('Gün-gece ışığı, su, mini oyunların okunabilirliği ve kamera hissi iyileştirildi'),
  ] },
  { version: '0.1.0', date: '2026-12-16', title: 'İlk oynanabilir sürüm', changes: [
    e('Üç boyutlu ada: balık tut, soy ya da soyma, sat'),
    e('5 bölgede 50 balık türü ve patron balıklar'),
    e('Balıkçı, soyucu ve hamal köylüler; raylar, tekne ve göç'),
  ] },
];

export const CURRENT_VERSION = CHANGELOG[0].version;
