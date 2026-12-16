# Otopilot raporu — balik-oyunu

- Süre: 22 dk · yineleme: 10/10
- Biten: 10 · başarısız: 0 · kalan: 8
- Claude token (giriş/çıkış): planlama 15720/2260 · kontrol noktaları 59673/6530
- Ajan token (giriş/çıkış): 938216/217395

## Görevler
- T1 [done] Işık, gölge, ton eşleme ve gün-gece renk geçişleri (Coder/M)
- T2 [done] Low-poly su: dalga, fresnel, kıyı köpüğü, güneş parıltısı (Coder/M)
- T3 [done] Gökyüzü, bulutlar, sis ve hava efektleri (Coder/M)
- T4 [done] Gemini ile arazi, ahşap, taş, çatı dokuları üret (Artist/M)
- T5 [done] Üretilen dokuları arazi, iskele ve binalara uygula (Coder/M)
- T16 [done] T1-T5 build doğrulaması ve hata düzeltme (Coder/S)
- T6 [done] Yakalama ve satış geri bildirimi: sıçrama, parçacık, sayı, ses (Coder/M)
- T8 [done] Mini oyunların okunabilirliği ve adaleti (Coder/M)
- T7 [done] Kontrol ve kamera hissi (Coder/M)
- T14 [done] İlk 30 dakika ve ilerleme temposu dengesi (Analyst/M)
- T17 [pending] T1-T14 birikmiş build doğrulaması ve regresyon düzeltme (Coder/S)
- T18 [pending] T14 denge sonuçlarının ölçülerek doğrulanması (Analyst/S)
- T13 [pending] Arayüz okunabilirliği ve etkileşim ipuçları (Coder/M)
- T9 [pending] Karakter, NPC ve olta animasyonları (Coder/M)
- T10 [pending] Çevre canlılığı: rüzgâr, martılar, sıçrayan balıklar, baca dumanı, gece fenerleri (Coder/M)
- T15 [pending] Performans ve grafik kalite ayarı (Coder/M)
- T11 [pending] Ortam sesleri ve uyarlanır müzik (Coder/S)
- T12 [pending] Gemini ile arayüz ikon seti ve entegrasyonu (Artist/M)

## Kullanıcı onayı gerekli
- Eski `src/minigames/`, `src/art/`, `GEMINI-PROMPTLARI.md` silinsin mi — README silinebilir diyor, ancak silme grafik/oynanış hedefinin dışında
- Gemini ile 3D balık/karakter modellerinin dış model dosyalarıyla değiştirilmesi — prosedürel üretim mimarisini ve tek dosya boyutunu değiştiren büyük bir kapsam kararı

İnceleme: `git log otopilot` · birleştirme sana ait (otopilot hiçbir şeyi push etmez, main'e dokunmaz).
