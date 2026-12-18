# Gece görevi raporu — 2026-12-19

## Durum

- T1 (gece yönergesi ve rapor dosyaları): Yapıldı. Hedefin tam metni
  `docs/GECE-GOREVI.md` dosyasına özetlenmeden aktarıldı; rapor oluşturuldu.
  Mevcut yol haritası, sanat kuralları, kullanıcı kararları ve çalışma
  kuralları okundu. Bu rapor dosyaları oluşturulmadan önce `hedef.md` okundu.
- G1, G2, G3, G4, G5, G6, G7, G8: Yapılmadı. Bu T1 hazırlık görevinde oyun
  koduna dokunulmadı; görevler ayrı ayrı denenmedi:
  - G1: Toplama mini oyunu uygulanmadı; tıklama/dokunma ve oyun içi görsel
    doğrulaması yapılmadı.
  - G2: Göç/yükseltme değişiklikleri uygulanmadı; denge botu çalıştırılmadı.
  - G3: Ustabaşı uygulanmadı; istasyon hızları ve çok oyunculu davranış
    doğrulanmadı.
  - G4: Rehber/tanıtım pencereleri uygulanmadı; yeni/eski kayıt akışı
    denenmedi.
  - G5: Optimizasyon uygulanmadı; önce/sonra draw call, üçgen, CPU ölçümü ve
    görüntü karşılaştırması yapılmadı.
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
- G1–G8'in hiçbiri uygulanmadı. Oyun, masaüstü/telefon tarayıcıları, iki
  tarayıcı oturumu, görsel karşılaştırma, FPS veya denge ölçümleri denenmedi.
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
