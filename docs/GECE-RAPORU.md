# Gece görevi raporu — 2026-12-19

## Durum

- T1 (gece yönergesi ve rapor dosyaları): Yapıldı. Hedefin tam metni
  `docs/GECE-GOREVI.md` dosyasına özetlenmeden aktarıldı; rapor oluşturuldu.
  Mevcut yol haritası, sanat kuralları, kullanıcı kararları ve çalışma
  kuralları okundu. Bu rapor dosyaları oluşturulmadan önce `hedef.md` okundu.
- G1: Kodlandı; doğrulama eksik. Ağaç/kaya için E ile sabit kamera ve serbest
  imleçli toplama kipi, dört nokta, 80 ms tıklama aralığı, dört isabet, E/Esc
  ile ilerlemeyi koruyan çıkış ve tamamlanınca otomatik çıkış eklendi.
  Nokta zamanlayıcıları panel açıkken durur; her isabette ses, parçacık,
  düğüm sarsıntısı ve +1 geri bildirimi mevcut. Alet ödülleri 2/4/8/16/32/64
  oldu; odun/taş işçisi üretimi aynı Alet ölçeğini kullanıyor, demir değişmedi.
  Build, server:test ve denge botu komut çalıştırmama sınırı nedeniyle
  **denenmedi**. Masaüstü ve telefon görsel denemeleri **denenmedi**; bu yüzden
  kabul ölçütleri doğrulanmış sayılmıyor.
- G2, G3, G4, G5, G6, G7, G8: Yapılmadı; bu görevlerde oyun koduna
  dokunulmadı ve ayrı ayrı denenmedi:
  - G2: Göç/yükseltme değişiklikleri uygulanmadı; denge botu çalıştırılmadı.
  - G3: Ustabaşı uygulanmadı; istasyon hızları ve çok oyunculu davranış
    doğrulanmadı.
  - G4: Rehber/tanıtım pencereleri uygulanmadı; yeni/eski kayıt akışı
    denenmedi.
  - G5 (T1 anındaki durum): Optimizasyon uygulanmamıştı; T9 güncellemesi
    aşağıdadır. Önce/sonra ölçüm ve görüntü karşılaştırması hâlâ yapılmadı.
  - G6: Ortak gemi uygulanmadı; iki tarayıcı oturumunda test edilmedi.
  - G7: Gemi adı etiketi değişikliği uygulanmadı; birinci/üçüncü şahıs
    görünümü denenmedi.
  - G8: Gardırop içeriği uygulanmadı; görünüm, önizleme ve çok oyunculu
    görünürlük doğrulanmadı.
- Başlangıç etiketi `yedek-gece-baslangic`: Yapılmadı/doğrulanmadı. Etiket
  oluşturma veya Forgejo'ya gönderme komutu çalıştırılmadı.
- Veritabanı yedeği: Yapılmadı/doğrulanmadı. `sqlite3 .backup` çalıştırılmadı.
- `gece-2026-12-19` dalı: Yapılmadı/doğrulanmadı. Dal oluşturma komutu
  çalıştırılmadı.
- Push: Yapılmadı/doğrulanmadı. Hiçbir remote'a push komutu çalıştırılmadı;
  `otopilot` ve `main` dallarına push istenmedi.

## Denemeler ve yapılmayan doğrulamalar

- Bu görevde yalnızca dosya okuma ve belge düzenleme yapıldı; kullanıcı
  komut çalıştırılmamasını istedi. Git durumu, remote adları, aktif dal,
  yerel commit'ler ve veritabanı dosyasının varlığı kontrol edilmedi.
- `npm run build`, `npm run server:test`, `npm run denge` çalıştırılmadı.
- G2–G8 uygulanmadı. Oyun, masaüstü/telefon tarayıcıları, iki tarayıcı
  oturumu, görsel karşılaştırma, FPS veya denge ölçümleri denenmedi.
- Hata alınmadı; bu nedenle alternatif yöntem denemesi gerekmedi.

## Kararlar

- Bu oturumdaki T1 kapsamı belge dosyalarını hazırlamakla sınırlandı.
  Hedefteki G1–G8, uygulama ve doğrulama için sonraki görevlerdir; yapılmış
  gibi raporlanmadılar.
- Yedek, dal, test, commit ve push durumu doğrulanamadığında "yapılmadı /
  doğrulanmadı" yazıldı. Komutlar çalıştırılmadığından sonuç veya hash
  uydurulmadı.
- Sonraki her görevden önce `docs/GECE-GOREVI.md` okunmalı; hedefteki yedek,
  dal, fetch/pull, test, sürüm notu ve push kuralları uygulanmalı.

## Yedek etiketleri ve geri dönüş

- Oluşturulan yedek etiketi yok. Başlangıç etiketi için hedefte istenen ad:
  `yedek-gece-baslangic`; bu oturumda oluşturulmadı ve Forgejo'ya gönderilmedi.
- T1 ve başlamamış G1–G8 için görev yedek etiketi oluşturulmadı; mevcut
  etiketler sorgulanmadı.
- Veritabanı yedeği oluşturulmadı; yol ve yedek dosyası doğrulanmadı.
- Bu iki yeni belge geri alınacaksa, yalnızca bu dosyaların T1 commit'inde
  olduğu doğrulandıktan sonra `git revert <T1-commit>` kullanılabilir.
  Commit edilmemiş dosyaları kaldırmak gerekirse yalnız bu iki yeni dosya için:
  `git rm -- docs/GECE-GOREVI.md docs/GECE-RAPORU.md`

## Sonraki adımlar için komutlar (bu raporda çalıştırılmadı)

- Remote/dal ve çalışma ağacı durumunu incele: `git remote -v`,
  `git status --short --branch`.
- Başlangıç etiketi ve Forgejo'ya gönderimi: `git tag yedek-gece-baslangic`,
  `git push <forgejo-remote> yedek-gece-baslangic`.
- Veritabanı yedeği (tarihli/benzersiz dosya adı kullan): `sqlite3
  ~/.local/share/balikhane-mp/balikhane.db ".backup
  ~/.local/share/balikhane-mp/balikhane-<YYYYMMDD-HHMMSS>.db"`.
- Her görev öncesi yeni yedek etiketi oluştur: `git tag
  yedek-gece-<gorev>-<YYYYMMDD-HHMMSS>`.
- Dal oluşturma: `git switch -c gece-2026-12-19`. Hedef dalı iki remote'a
  gönderme: `git push <forgejo-remote> gece-2026-12-19` ve
  `git push <github-remote> gece-2026-12-19`. Bunlar çalıştırılmadı;
  `otopilot`/`main` push'u istenmiyor.
- Görev bitiminde `npm run build`, `npm run server:test`, `npm run denge`
  çalıştır; yalnız gece dalını iki remote'a push et. `otopilot` veya `main`'e
  push etme; push başarılarını remote ve commit hash'i ile güncelle.

## T3 G1 güncellemesi

- Bu bölüm güncel görev durumudur; yukarıdaki T1 kapsamı ve önceki deneme
  notları T1'i anlatır, G1 kod değişikliği ve doğrulama durumu için geçerli
  değildir.
- G1 için `src/three/World.ts`, `src/three/playerCamera.ts`,
  `src/three/gather.ts`, `src/game/logic.ts`, `src/game/tick.ts`,
  `src/game/gatherYield.ts`, `src/data/balance.ts`, `src/ui/Panels.tsx`,
  `src/App.tsx` ve sürüm notları güncellendi. Yukarıdaki T1 kapsamı/deneme
  notlarında G1’in yapılmadığına dair eski kayıtlar bu güncelleme ile geçersizdir.
- Toplama akışı, 4 isabet, E/Esc çıkışı, panelde süre durması, ödül kademeleri,
  işçi ölçeği ve efektler kodlandı. Build, `server:test`, denge botu ve önceki
  World.ts derleme hatasının giderildiği **denenmedi/doğrulanmadı**.
- Masaüstü ve telefon görsel denemeleri **denenmedi**. Bu nedenle G1 kabulü
  tamamlanmış/doğrulanmış sayılmıyor.

## T9 G5 güncellemesi

- İstenen `ardai-sonuclar/hedef.md` çalışma ağacında bulunamadı; G5 için
  `docs/GECE-GOREVI.md` içindeki hedef esas alındı.
- `src/three/perfMonitor.ts`: `?debug` ölçümü FPS, kare başı CPU güncelleme/
  çizim süresi, draw call, üçgen, geometri, doku ve DPR değerlerini gösterir.
  Otomatik kalite düşürme kaldırıldı; performans ölçümü gölgeyi, çözünürlüğü,
  efektleri veya yoğunluğu değiştirmez. `tools/test-perf.ts` yeni ölçüm
  arayüzüne göre güncellendi.
- Sürüm notu: `?debug` performans göstergesi grafik kalitesini değiştirmeden
  CPU ve çizim maliyeti değerlerini gösterir.
- Köy, açık deniz, kalabalık köylü, gece ve fırtına için gerçek ölçüm;
  önce/sonra değerleri ve aynı sahnelerin görsel karşılaştırması **denenmedi**.
  Bu nedenle hiçbir önce/sonra değeri raporlanmıyor.
- Instancing/statik birleştirme, paylaşım, görünmeyeni çizmemek, tahsissiz kare
  güncellemesi, parçacık havuzu, seyrek uzak animasyon, gölge haritası
  zamanlaması ve React HUD optimizasyonları bu görevde uygulanmadı.
- Build, `server:test` ve denge **denenmedi** (komut çalıştırmama isteği).
  Yedek etiketi, dal, commit ve remote işlemleri de komut yasağı nedeniyle
  yapılmadı/doğrulanmadı.
  G5 kısmi; kabul ölçütleri tamamlanmadı. G2–G8 içindeki kalan işler ve
  G1 doğrulaması da eksik olduğundan bütün gece görevi **bitmedi**.

## T16 G6 güncellemesi

- Çevrimiçi istemci artık sunucunun tekne görüntülerini alıp gönderiyor;
  iskelede E ile binme/ilk kaptan, kaptan sürüşü ve iskelede inme istemciye
  bağlandı. Yolcular güvertede kapasiteye göre yerleştirilir; gemi konumu
  yumuşatılır, yolcu görselleri yumuşatılmış gemi konumuna göre güvertede
  güncellenir.
- Hareketli gemide balık tutma etkileşimi sunucu durumuna göre kapatılır
  (kaptan hariç); server tarafındaki yem/olta iadesi ve fırtına kuralları
  mevcut uygulamasında bırakıldı.
- İki tarayıcı oturumunda deneme **yapılamadı**; tarayıcı testi, `npm run
  build` ve `npm run server:test` komutları çalıştırılmadığından çok oyunculu
  görsel kabul ve derleme doğrulanmadı. Masaüstü/telefon görünümü de
  denenmedi. Bu nedenle G6 kod değişikliği yapıldı, kabulü doğrulanmış değil.
