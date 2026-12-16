# Otopilot raporu — balik-oyunu

- Sonuç: tüm görevler bitti
- Yineleme: 10/10
- Biten: 15 · başarısız: 5 · kota bekleyen: 0 · kalan: 0

## Görevler
- T1 [done] Oynanabilirlik denetimi ve hata listesi (Analyst/M)
- T2 [done] Ana döngü ve kayıt hatalarını düzelt (Coder/L)
- T3 [done] Mini oyunları ve av hissini tamamla (Coder/M)
- T4 [failed] Olta sekmesi, yem ve çift para birimini tamamla (Coder/M) — değişiklik üretilmedi (hedef zaten sağlanıyor olabilir)
- T5 [done] Slot geliştirmeleri, NPC sınıfları ve rayı tamamla (Coder/L)
- T14 [failed] T2-T5 değişikliklerinde build ve regresyon hatalarını gider (Coder/M) — değişiklik üretilmedi (hedef zaten sağlanıyor olabilir)
- T6 [done] Kontratlar, gün-gece/hava ve çevrimdışı kazancı tamamla (Coder/M)
- T7 [done] Denge ve ilerleme temposu (Coder/M)
- T11 [done] Arayüz ve ilk oyun rehberi (Coder/M)
- T8 [failed] Arazi ve yapılara Gemini dokularını uygula (Artist/M) — build: ror TS2305: Module '"./models"' has no exported member 'Character'. src/three/village.ts(9,31): error TS2306: File '/home/arda/ardai-projects/balik-oyunu/src/three/scenery.ts' is not a module. 
- T15 [failed] Kırık build'i ve T2-T11 regresyonlarını onar (Coder/M) — değişiklik üretilmedi (hedef zaten sağlanıyor olabilir)
- T18 [done] Olta sekmesi, yem ve çift para birimini tamamla (T4 tekrar) (Coder/M)
- T16 [done] Göç sonrası itibar tükenmesini düzelt (Coder/S)
- T17 [done] Bina maliyet duvarını doğrula ve gider (Coder/S)
- T19 [done] Arazi ve yapılara Gemini dokularını uygula (T8 tekrar) (Artist/M)
- T20 [done] Build ve denge doğrulaması, T17 ölçümü (Coder/S)
- T9 [failed] Işık, su, gökyüzü ve hava görselleri (Artist/M) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  src/three/scenery.ts(2,42): error TS1109: Expression expected. src/three/scenery.ts(3,28): error TS1011: An element access expression shoul
- T10 [done] Karakter, NPC, balık ve bina modellerini iyileştir (Artist/L)
- T12 [done] Performans ve kaynak temizliği (Coder/M)
- T13 [done] Son bütünlük kontrolü ve test rehberi (Analyst/S)

## T6 — Entegrasyon doğrulaması

- `DECISIONS.md` içindeki 2026-12-16 kullanıcı izni mevcut. Ancak bu görevdeki açık “komut çalıştırma” kısıtı nedeniyle `npm run build` **çalıştırılmadı**; başarılı sayılmaz. `npm run denge` de bu görevde **çalıştırılmadı**; başarılı sayılmaz.
- Son kayıtlı gerçek denge çalıştırması T20'de (2026-12-16) raporlanmıştır: toplam 80.2 sa; ilk satış 0.0, ilk işçi 5.1, Olta Atölyesi 1/2/3: 1.1/6.9/16.0, Bıçakçı 1/2: 4.3/14.3, Ray Atölyesi 1: 68.1 sa. İlk ray ve ilk tekne çıktıda yok. Bu görevde yeni çalıştırma olmadığı için sayıların önceki değerlere göre değişip değişmediği **karşılaştırılamadı**.
- T1 bulguları değişiklik üretmemiştir; ancak mevcut görev tablosunda T1 `[done]` yazdığı ve `analiz/T1.md`'de analiz tamamlandı denildiği için “başarısız kapandı” bilgisi mevcut kayıtlarda doğrulanamıyor. T4 `[failed]` olarak değişiklik üretmeden kapanmıştır. T5 `[done]` olsa da T13 kaydı, T5 değerlendirmesinin kod incelemesi olduğunu ve build'in çalıştırılmadığını belirtir; ikisinin durumu build başarısı kanıtı değildir.
- Gemini'de üretilip depoya eklenmesi gerekenler: `src/assets/scene/wall_plaster.jpg` (1 dikişsiz duvar dokusu; tam tarif `src/assets/scene/README.md` içinde); `src/assets/icons/` altında şeffaf PNG biçiminde 65 çekirdek ikon ve 2 opsiyonel ikon (`bottle.png`, `whale.png`). 65 çekirdek ikonun tam dosya adları ve kullanım eşlemesi `analiz/gemini-assetler.md` §4.3 ve devamındaki gruplardadır. İkon dosyalarını eklemek tek başına arayüzde kullanıma almaz; ikon yükleme/bağlama kodu ayrıca mevcut değildir.
- Gözle kontrol: oyunu açıp sahne dokularının dikişsiz ve paletle uyumlu olduğunu, 7 binanın duvarlarında yedek beyaz yüzey kalmadığını doğrulayın; ikonlar bağlandıktan sonra HUD/sekme ikonlarının doğru eşleşmesini, küçük boyutta okunurluğunu ve açık/koyu arka planlarda kontrastını kontrol edin. `TEST.md`'deki 1280×720 ve 1920×1080 ekran kontrolleriyle birlikte gündüz/gece ve yağmur/fırtına görünümlerini de gözden geçirin.
