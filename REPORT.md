# Otopilot raporu — balik-oyunu

- Süre: 21 dk · yineleme: 10/10
- Biten: 8 · başarısız: 2 · kalan: 8
- Claude token (giriş/çıkış): planlama 15143/1983 · kontrol noktaları 53913/5941
- Ajan token (giriş/çıkış): 1189110/196267

## Görevler
- T1 [done] Kalan iş denetimi: DECISIONS maddeleri ve REPORT.md açıkları (Analyst/S)
- T2 [done] Kayıt/yükleme ve eski kayıt uyumu sağlamlaştırma (Coder/M)
- T3 [done] Çevrimdışı kazanç üst sınırı %10 (Coder/S)
- T4 [done] Slot tabanlı geliştirmeler: köy ve ray hattı tamamlama (Coder/M)
- T5 [failed] NPC sınıf yükseltmeleri tamamlama (Coder/M) — değişiklik üretilmedi (hedef zaten sağlanıyor olabilir)
- T16 [failed] T2-T4 değişikliklerinin derleme doğrulaması (Coder/S) — build:  --noEmit && vite build  src/data/balance.ts(37,14): error TS2451: Cannot redeclare block-scoped variable 'DAY_LENGTH'. src/data/balance.ts(38,14): error TS2451: Cannot redeclare block-scoped v
- T17 [done] NPC sınıf yükseltmeleri kanıtlı doğrulama (T5 takibi) (Coder/S)
- T6 [done] Tut, soy/soyma, sat akışında uç durumlar (Coder/M)
- T7 [done] Olta sekmesi ve tüketilebilir yem (Coder/M)
- T9 [done] Kontratlar ve çift para birimi (Coder/M)
- T18 [pending] Derlemeyi onar (T16 takibi; T2-T9 değişiklikleri) (Coder/S)
- T8 [pending] Mini oyun çeşitliliği ve patron doğrulaması (Coder/M)
- T10 [pending] Gün-gece ve hava durumunun tamamlanması (Coder/M)
- T12 [pending] 3D performans ve kaynak sızıntısı (Coder/M)
- T11 [pending] Low-poly grafik kalitesi: mevcut Gemini assetlerini bağlama (Artist/M)
- T13 [pending] Arayüz cilası ve kontrol tutarlılığı (Coder/S)
- T14 [pending] Uçtan uca denge kontrolü (Analyst/M)
- T15 [pending] Yayın hazırlığı: build, oyna.html, README (Coder/S)

## Kullanıcı onayı gerekli
- Eski dosyaları sil (`src/minigames/`, `src/art/`, `GEMINI-PROMPTLARI.md`) — README "silinebilir" diyor ama silme geri dönüşü olan bir kapsam kararıdır, kullanıcı onayıyla yapılmalı
- Model/ses için harici asset dosyalarına geçiş — README "model ve ses dosyası yok, hepsi kodla" diyor; sahne dokularının ötesine geçmek mimari yönü değiştirir

İnceleme: `git log otopilot` · birleştirme sana ait (otopilot hiçbir şeyi push etmez, main'e dokunmaz).
