# Balıkhane: grafik ve oynanış iyileştirme

Sıra, oyuncunun hissedeceği etkiye göredir. Öncelikler kod haritası ve belgelerden çıkarıldı; her görev işe başlarken ilgili kodu inceler, özellik zaten varsa onu iyileştirir.

Genel kurallar:
- Her görev `npm run build` ile geçer, küçük commit'lerle ilerler. Low-poly stil korunur.
- README "doku dosyası yok" diyor; kullanıcı Gemini assetleri istiyor. Eklenen assetler `src/assets/` altında küçük boyutlu tutulur, tek dosya build'e gömülür, yüklenemezse prosedürel görünüme düşer.
- Gemini erişimi yoksa Artist görevi bunu açıkça raporlar; üretilmemiş asset üretilmiş gibi işaretlenmez.
- Build veya tarayıcı kontrolü çalıştırılamadıysa raporda açıkça yazılır; dosya incelemesi build'in geçtiği anlamına gelmez.
- `oyna.html` ve eski `src/minigames/`, `src/art/` kapsam dışıdır.

ek-kontrol: denge, ekonomi, tempo => npm run denge
ek-kontrol: build, doğrulama, doku, performans => npm run build

## Görevler

Otopilotta bitenler: T1-T8, T14, T16 (satırları değiştirilmedi). Bu görevlerin raporları build/denge komutlarının çalıştırılmadığını söylüyor; doğrulama T17 ve T18'de yapılır.

- [ ] T1 | Işık, gölge, ton eşleme ve gün-gece renk geçişleri | M | Coder | kabul: şafak/öğle/gün batımı/gece belirgin ve yumuşak geçişli, oyuncu ve binalar gölge düşürür, gece sahne okunabilir, build geçer
- [ ] T2 | Low-poly su: dalga, fresnel, kıyı köpüğü, güneş parıltısı | M | Coder | kabul: deniz ve göl hareketli, kıyıda köpük var, renk günün saatine uyar, tekne ve olta su yüksekliğiyle tutarlı, build geçer
- [ ] T3 | Gökyüzü, bulutlar, sis ve hava efektleri | M | Coder | kabul: gradyan gök, hareketli low-poly bulutlar, gece yıldızlar, hava durumuna göre sis/yağmur görünür, build geçer
- [ ] T4 | Gemini ile arazi, ahşap, taş, çatı dokuları üret | M | Artist | kabul: en az 4 döşenebilir stilize doku src/assets/scene altında, toplam en fazla 1.5 MB, promptlar ve üretim yöntemi kayıtlı
- [ ] T5 | Üretilen dokuları arazi, iskele ve binalara uygula | M | Coder | kabul: dokular sahnede görünür, eksik dosyada prosedürel fallback çalışır, dist/index.html çift tıkla açılıp dokuları gösterir
- [ ] T16 | T1-T5 build doğrulaması ve hata düzeltme | S | Coder | kabul: npm run build çıktısı raporda ve hatasız, doku anahtarları doğru dosyalarla eşleşir, kullanılmayan doku kopyaları (ör. wood_planks_v2) tek dosya build'e gömülmez, assetler toplam en fazla 1.5 MB
- [ ] T6 | Yakalama ve satış geri bildirimi: sıçrama, parçacık, sayı, ses | M | Coder | kabul: ısırma, yakalama, kaçırma, soyma ve satışın her birinde ayrı görsel+ses tepkisi var, nadir ve patron balık daha güçlü kutlanır
- [ ] T8 | Mini oyunların okunabilirliği ve adaleti | M | Coder | kabul: dört mini oyun ve patronda hedef bölge, gerilim ve ilerleme net görünür, başarısızlık nedeni gösterilir, girdi kare hızından bağımsız
- [ ] T7 | Kontrol ve kamera hissi | M | Coder | kabul: yürüme ivmeli, kamera yumuşak ve nesnelerin içine girmez, V geçişi animasyonlu, kare hızından bağımsız
- [ ] T14 | İlk 30 dakika ve ilerleme temposu dengesi | M | Analyst | kabul: `npm run denge` önce/sonra çıktısı raporda, en uzun ölü bekleme kısalır, değişiklikler yalnızca balance.ts sayıları, çevrimdışı kazanç en fazla %10 kalır
- [ ] T17 | T1-T14 birikmiş build doğrulaması ve regresyon düzeltme | S | Coder | kabul: npm run build gerçekten çalıştırılır ve hatasız çıktısı raporda, dist/index.html'de T5 dokuları görünür (jpg dosya adları doğru türlere eşleşir), ölçülen asset toplamı en fazla 1.5 MB, tarayıcıda denenemeyen maddeler raporda ayrıca listelenir
- [ ] T18 | T14 denge sonuçlarının ölçülerek doğrulanması | S | Analyst | kabul: npm run denge gerçek çıktısı raporda ve öngörü değil ölçüm olarak sunulur, en uzun ölü bekleme 8.0 saatin altında, sapma varsa yalnızca balance.ts sayılarıyla düzeltilir, çevrimdışı kazanç yetenek dahil en fazla %10
- [ ] T13 | Arayüz okunabilirliği ve etkileşim ipuçları | M | Coder | kabul: HUD (hava simgesi dahil), mini oyun panelleri ve diğer paneller 1280x720'de taşmaz, kontrast yeterli, E/F ipuçları bağlama göre görünür, alınamayan yükseltmede eksik tutar yazar, build geçer
- [ ] T9 | Karakter, NPC ve olta animasyonları | M | Coder | kabul: bekleme, yürüme, atış, çekme ve taşıma animasyonları var ve T7 ivmeli hareketiyle uyumlu, NPC'ler yaptıkları işe uygun hareket eder, build geçer
- [ ] T10 | Çevre canlılığı: rüzgâr, martılar, sıçrayan balıklar, baca dumanı, gece fenerleri | M | Coder | kabul: efektlerin beşi de sahnede görünür, tekrar eden nesneler instancing veya havuzla çizilir, build geçer
- [ ] T15 | Performans ve grafik kalite ayarı | M | Coder | kabul: düşük/orta/yüksek ayarı kalıcı, düşükte gölge, bloom, yağmur parçacıkları ve T10 efektleri azalır, sahneden kalkan nesnelerin geometri/materyalleri dispose edilir, build geçer
- [ ] T11 | Ortam sesleri ve uyarlanır müzik | S | Coder | kabul: dalga, rüzgâr, gece ve yağmur sesleri konuma/saate/T3'teki `Weather` durumuna göre karışır, ses kapatma çalışır, build geçer
- [ ] T12 | Gemini ile arayüz ikon seti ve entegrasyonu | M | Artist | kabul: para birimleri, olta, yem, kontrat ve ana sekmeler için tutarlı ikonlar arayüzde kullanılır, tek dosya build'de görünür, asset toplamı 1.5 MB'ı aşmaz, promptlar kayıtlı

## Kullanıcı onayı gerekli

- Eski `src/minigames/`, `src/art/`, `GEMINI-PROMPTLARI.md` silinsin mi — README silinebilir diyor, ancak silme grafik/oynanış hedefinin dışında
- Gemini ile 3D balık/karakter modellerinin dış model dosyalarıyla değiştirilmesi — prosedürel üretim mimarisini ve tek dosya boyutunu değiştiren büyük bir kapsam kararı
