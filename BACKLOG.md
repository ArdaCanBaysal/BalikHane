# Balıkhane — Backlog (grafik ve oynanış iyileştirme)

Görevler etkiye göre sıralı. Liste belgeler ve kod haritasından çıkarıldı; her görev başında ilgili kod incelenmeli, zaten var olan kısım tekrar yapılmaz.
Genel kurallar: low-poly stil korunur, DECISIONS.md'ye uyulur, her görev `npm run build`'den geçer ve ayrı küçük commit olur, kayıt (state.ts) geriye uyumlu kalır.
Not: README "model, doku ve ses dosyası yok" diyor; DECISIONS.md Gemini assetlerini onaylıyor. Assetler `dist/index.html` tek dosyasına gömülmeli, yüklenemezse kodla üretilen görünüme düşülmeli.

ENGEL (kullanıcı müdahalesi gerekli): T1, T2, T3, T16, T5, T6 aynı hatayla düştü (`tsc: not found`); ortamı onarmak için açılan T16 da aynı hatayla düştü. Otopilot bunu görev olarak çözemiyor görünüyor; aynı türden yeni görev eklenmedi. Bekleyen görevler çalıştırılmadan önce otopilot durdurulmalı ve build'in koştuğu dizinde (worktree kullanılıyorsa o dizinde) `npm ci --include=dev` çalıştırılıp `npm run build` doğrulanmalı; aksi halde bekleyenler de büyük olasılıkla aynı hatayla düşer. Kök neden henüz doğrulanmadı (olası: kurulum yapılmamış, `NODE_ENV=production`, her görevde yeni worktree, kurulum için ağ/izin yok). Ortam düzelince T1, T2, T3, T16, T5, T6 yeniden denenmeli.

Sıralama: önce yalnızca kodla yapılan, başarısız görevlere bağımlı olmayanlar; Gemini'ye bağlı T11 sona yakın; T3'e bağımlı T4 en sonda. T14, ağır görsel görevlerden (T8, T12) sonra ölçüm yapar; T15 görselden bağımsızdır.

- [ ] T1 | Işık ve renk hattı: tone mapping, yumuşak gölge, gün-gece/hava renk paletleri, sis | M | Coder | kabul: şafak, öğle, gün batımı, gece ve yağmur gözle ayırt edilir, gece oynanabilir aydınlıkta, build geçer
- [ ] T2 | Low-poly su shader'ı: dalga, fresnel, kıyı köpüğü, güneş parıltısı | M | Coder | kabul: deniz, göl ve koyda su hareketli, kıyıda köpük var, tekne su hizasında kalır, build geçer
- [ ] T3 | Gemini ile stilize doku seti üret (çim, kum, ahşap, taş, çatı, kumaş) | M | Artist | kabul: en az 6 döşenebilir, tek palette, sıkıştırılmış doku src/assets/ altında, toplam en fazla 3 MB, üretim promptları kayıtlı
- [ ] T16 | Build ortamını onar: otopilotun çalıştığı dizinde bağımlılıkları lockfile'dan kur (`npm ci`, devDependencies dahil) | S | Coder | kabul: temiz çalışma kopyasında `npm ci` sonrası `npm run build` geçer, `tsc: not found` görülmez, kontrolü atlatmak için build betiği değiştirilmez, node_modules commit edilmez
- [ ] T5 | Av geri bildirimi: su sıçraması, halkalar, olta esnemesi, ip gerilimi, yakalama anı | M | Coder | kabul: atış, vuruş, yakalama ve kaçırma için ayrı görsel+ses tepkisi var, dört mini oyun ve patron çalışmaya devam eder, build geçer
- [ ] T6 | Kontrol ve kamera hissi: hızlanma/yavaşlama, kamera yumuşatma, çarpışmada kamera, etkileşim vurgusu | M | Coder | kabul: 1. ve 3. kişide kamera titremez ve duvara girmez, E/F hedefi ekranda vurgulanır, build geçer
- [ ] T9 | Soyma ve satış tatmini: parça efektleri, uçan para, sayaç animasyonu, ses katmanları | S | Coder | kabul: soyma, soymadan satma ve toplu satışta geri bildirim var, çok hızlı satışta efektler sınırlanır, build geçer
- [ ] T10 | Arayüz okunabilirliği: HUD hiyerarşisi, panel kontrastı, sayı biçimi, iki para birimi, ipuçları | M | Coder | kabul: 1280x720 ve 1920x1080'de taşma yok, iki para birimi bir bakışta ayrılır, Tab paneli okunur, build geçer
- [ ] T7 | Gökyüzü: gradyan kubbe, güneş/ay, yıldızlar, low-poly bulutlar, yağmur efekti | S | Coder | kabul: gökyüzü saat ve hava durumuyla kesintisiz değişir, T1 uygulanmamışsa ona bağımlı olmadan çalışır, build geçer
- [ ] T8 | Karakter ve NPC animasyonları: yürüme, bekleme, çalışma, taşıma | L | Coder | kabul: balıkçı, soyucu ve hamal işine uygun animasyon oynar, hareket hızıyla adım uyumlu, sınıf yükseltmeleri bozulmaz, build geçer
- [ ] T12 | Balık modelleri ve ortam canlılığı: yüzme animasyonu, nadirlik parıltısı, martılar, rüzgârda çim/ağaç | M | Coder | kabul: tutulan balık kıvrılır, nadir/patron ayırt edilir, ortam hareketli, performans için instancing kullanılır, build geçer
- [ ] T14 | Performans ve kalite ayarı: gölge, piksel oranı, efekt yoğunluğu için düşük/orta/yüksek | S | Coder | kabul: ayar anında uygulanır ve kalıcıdır, dolu köyde draw call ölçümü önce/sonra raporlanır, build geçer
- [ ] T13 | Ses karışımı: ortam sesleri (dalga, rüzgâr, yağmur, gece), müzik geçişleri, ses ayarları | S | Coder | kabul: ortam sesi saat/havaya göre değişir, müzik ve efekt ayrı kısılır, ayar kalıcıdır, build geçer
- [ ] T15 | İlerleme temposu ve denge: darboğazları botla ölç, mevcut sayıları balance.ts'te ayarla | M | Analyst | kabul: `npm run denge` önce/sonra çıktısı raporlanır, yeni mekanik eklenmez, çevrimdışı kazanç en fazla %10 kalır, build geçer
- [ ] T11 | Gemini ile 2D arayüz ikonları ve entegrasyonu (para, yem, olta, işçi, bina) | M | Artist | kabul: tek stilde en az 12 ikon HUD ve panellerde kullanılır, tek dosya build'e gömülür, eksik ikonda metne düşer, build geçer
- [ ] T4 | Dokuları arazi, iskele ve binalara bağla, tek dosya build'e göm | M | Coder | kabul: önkoşul T3 tamamlanmış olmalı; dist/index.html çift tıkla açıldığında dokular görünür, eksik dokuda düz renge düşer, build geçer

ek-kontrol: denge, tempo, balance => npm run denge

## Kullanıcı onayı gerekli
- Eski dosyaları (`src/minigames/`, `src/art/`, `GEMINI-PROMPTLARI.md`) silmek — README silinebilir diyor, ama silme işlemidir ve grafik/oynanış hedefinin dışındadır
