- [ ] T1 | Build ve denge hatalarını gider | M | Coder | kabul: `npm run build` hatasız bitip `dist/index.html` üretir ve `npm run denge` hatasız tamamlanır; hata çıkarsa kök nedeni düzeltilir, tip kontrolü ya da denge testi kapatılmaz/gevşetilmez, yeni paket eklenmez
- [ ] T2 | Oyunun açılış yolunu doğrula ve açılışı bozan hataları düzelt | M | Coder | kabul: `index.html` → `src/main.tsx` → `App` → `World` zinciri, asset yolları ve boş/eski kayıt yüklemesi incelenmiş, açılışta istisna ya da boş ekrana yol açan bulgular düzeltilmiş, düzeltmelerden sonra `npm run build` geçer
- [ ] T3 | Doğrulama sonucunu TEST.md'ye yaz | S | Analyst | kabul: TEST.md build ve denge sonucunu gerçek çıktıya dayanarak (çıktı görülmediyse "doğrulanmadı" diye), yapılan düzeltmeleri ve kullanıcının `dist/index.html` ile deneyeceği kısa kontrol listesini (menü/3D sahne görünür, yürüme, balık tutma, satış, kayıt sonrası yenileme) içerir; tarayıcıda denenmeyen hiçbir adım "çalışıyor" diye işaretlenmez

ek-kontrol: build, derleme, açılış, hata => npm run build
ek-kontrol: denge, ekonomi, balance => npm run denge

- [ ] T4 | Build'i çalıştır, hata varsa düzelt | S | Coder | kabul: npm run build gerçekten çalıştırılır, tam çıktısı ve çıkış kodu TEST.md'ye yazılır, dist/index.html üretilir; hata varsa tip kontrolü gevşetilmeden kök nedeni düzeltilir. Komut çalıştırılamazsa nedeni açıkça raporlanır.
- [ ] T5 | Dengeyi çalıştır, ray ve tekneyi incele | S | Coder | kabul: npm run denge güncel kodla çalıştırılır ve çıktısı TEST.md'ye yazılır; İlk ray ve İlk tekne görünmüyorsa nedeni bulunur, hataysa test gevşetilmeden düzeltilir.
- [ ] T6 | Üretilen oyunun açıldığını dene | S | Coder | kabul: Build sonrası dist/index.html headless tarayıcıda açılır; 3D sahnenin çizildiği ve konsolda açılışı bozan hata olmadığı kanıtla raporlanır. Tarayıcı yoksa 'doğrulanmadı' yazılır.
