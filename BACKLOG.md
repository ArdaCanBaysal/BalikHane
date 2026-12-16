# BACKLOG

Hedef: kalanı tamamla. Liste DECISIONS.md, README ve kod haritasından çıkarıldı; bir özellik zaten varsa görev "doğrula ve eksiğini kapat" olarak uygulanır. Önceki turların durumu için REPORT.md ve git geçmişine bakılmalı.

- [ ] T1 | Kalan iş denetimi: DECISIONS maddeleri ve REPORT.md açıkları | S | Analyst | kabul: analiz/kalan.md her "Olsun" maddesini var/kısmi/yok olarak dosya:satır kanıtıyla listeler ve eksikleri T2-T15 ile eşler
- [ ] T2 | Kayıt/yükleme ve eski kayıt uyumu sağlamlaştırma | M | Coder | kabul: eksik alanlı ve bozuk kayıtla oyun çökmeden açılır, göç sonrası kaydet-yükle durumu korur, npm run build geçer
- [ ] T3 | Çevrimdışı kazanç üst sınırı %10 | S | Coder | kabul: tüm çevrimdışı gelir yolları (bonuslar dahil) çevrimiçi kazancın en fazla %10'unu verir, saat geri alma kazanç üretmez
- [ ] T4 | Slot tabanlı geliştirmeler: köy ve ray hattı tamamlama | M | Coder | kabul: her köy ve ray yuvasında al/yükselt/tavan durumu çalışır, 3D görünüm duruma uyar, yükleme sonrası korunur
- [ ] T5 | NPC sınıf yükseltmeleri tamamlama | M | Coder | kabul: balıkçı, soyucu ve hamal sınıfları panelden yükselir, etkisi tick hızına yansır ve maliyeti balance.ts'ten gelir
- [ ] T6 | Tut, soy/soyma, sat akışında uç durumlar | M | Coder | kabul: elle ve NPC ile iki yol da çalışır, dolu kapasite ve işçi değişiminde balık kaybolmaz ya da çoğalmaz
- [ ] T7 | Olta sekmesi ve tüketilebilir yem | M | Coder | kabul: panelde olta sekmesinden olta ve yem seçilir, yem atışta azalır, bittiğinde oyun kilitlenmez
- [ ] T8 | Mini oyun çeşitliliği ve patron doğrulaması | M | Coder | kabul: dört çekme oyunu ve patron klavye/fare ile kazanılıp kaybedilebilir, çıkışta girdi ve kamera kilidi takılı kalmaz
- [ ] T9 | Kontratlar ve çift para birimi | M | Coder | kabul: kontrat alınır, ilerler, teslim edilir ve ödülü bir kez verilir; iki para biriminin kazanım ve harcama yeri UI'da görünür
- [ ] T10 | Gün-gece ve hava durumunun tamamlanması | M | Coder | kabul: gün-gece ve en az iki hava hali hem görselde hem oyun durumunda işler, geçişlerde konsol hatası yoktur
- [ ] T11 | Low-poly grafik kalitesi: mevcut Gemini assetlerini bağlama | M | Artist | kabul: src/assets/scene dokuları uygun yüzeylerde kullanılır, doku yüklenemezse kod üretimi görünüm kalır, dist/index.html tek dosya açılır
- [ ] T12 | 3D performans ve kaynak sızıntısı | M | Coder | kabul: bina/NPC/balık yeniden kurulumlarında geometri, materyal ve doku dispose edilir; tekrarlı kur-kaldır ile renderer.info sayaçları sürekli artmaz
- [ ] T13 | Arayüz cilası ve kontrol tutarlılığı | S | Coder | kabul: README'deki tüm tuşlar çalışır, paneller 1280x720'de taşmaz, boş ve yetersiz para durumları açıklama gösterir
- [ ] T14 | Uçtan uca denge kontrolü | M | Analyst | kabul: npm run denge hatasız biter, olta 50 süresi ve darboğazlar analiz/denge-son.md'de önceki analiz/T14.md ile karşılaştırılır
- [ ] T15 | Yayın hazırlığı: build, oyna.html, README | S | Coder | kabul: npm run build geçer, dist/index.html çift tıkla açılır, oyna.html ve README güncel davranışla uyuşur

ek-kontrol: denge, ekonomi, maliyet => npm run denge
ek-kontrol: build, grafik, arayüz, yayın => npm run build

## Kullanıcı onayı gerekli
- Eski dosyaları sil (`src/minigames/`, `src/art/`, `GEMINI-PROMPTLARI.md`) — README "silinebilir" diyor ama silme geri dönüşü olan bir kapsam kararıdır, kullanıcı onayıyla yapılmalı
- Model/ses için harici asset dosyalarına geçiş — README "model ve ses dosyası yok, hepsi kodla" diyor; sahne dokularının ötesine geçmek mimari yönü değiştirir
