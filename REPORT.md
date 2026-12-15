# Otopilot raporu — balik-oyunu

- Süre: 20 dk · yineleme: 10/10
- Biten: 0 · başarısız: 10 · kalan: 6
- Claude token (giriş/çıkış): planlama 15531/2236 · kontrol noktaları 58078/9763
- Ajan token (giriş/çıkış): 732761/177416

## Görevler
- T1 [failed] Işık ve renk hattı: tone mapping, yumuşak gölge, gün-gece/hava renk paletleri, sis (Coder/M) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T2 [failed] Low-poly su shader'ı: dalga, fresnel, kıyı köpüğü, güneş parıltısı (Coder/M) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T3 [failed] Gemini ile stilize doku seti üret (çim, kum, ahşap, taş, çatı, kumaş) (Artist/M) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T16 [failed] Build ortamını onar: otopilotun çalıştığı dizinde bağımlılıkları lockfile'dan kur (`npm ci`, devDependencies dahil) (Coder/S) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T5 [failed] Av geri bildirimi: su sıçraması, halkalar, olta esnemesi, ip gerilimi, yakalama anı (Coder/M) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T6 [failed] Kontrol ve kamera hissi: hızlanma/yavaşlama, kamera yumuşatma, çarpışmada kamera, etkileşim vurgusu (Coder/M) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T9 [failed] Soyma ve satış tatmini: parça efektleri, uçan para, sayaç animasyonu, ses katmanları (Coder/S) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T10 [failed] Arayüz okunabilirliği: HUD hiyerarşisi, panel kontrastı, sayı biçimi, iki para birimi, ipuçları (Coder/M) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T7 [failed] Gökyüzü: gradyan kubbe, güneş/ay, yıldızlar, low-poly bulutlar, yağmur efekti (Coder/S) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T13 [failed] Ses karışımı: ortam sesleri (dalga, rüzgâr, yağmur, gece), müzik geçişleri, ses ayarları (Coder/S) — build: > balikhane@0.1.0 build > tsc --noEmit && vite build  sh: 1: tsc: not found
- T15 [pending] İlerleme temposu ve denge: darboğazları botla ölç, mevcut sayıları balance.ts'te ayarla (Analyst/M)
- T8 [pending] Karakter ve NPC animasyonları: yürüme, bekleme, çalışma, taşıma (Coder/L)
- T12 [pending] Balık modelleri ve ortam canlılığı: yüzme animasyonu, nadirlik parıltısı, martılar, rüzgârda çim/ağaç (Coder/M)
- T14 [pending] Performans ve kalite ayarı: gölge, piksel oranı, efekt yoğunluğu için düşük/orta/yüksek (Coder/S)
- T11 [pending] Gemini ile 2D arayüz ikonları ve entegrasyonu (para, yem, olta, işçi, bina) (Artist/M)
- T4 [pending] Dokuları arazi, iskele ve binalara bağla, tek dosya build'e göm (Coder/M)

## Kullanıcı onayı gerekli
- Eski dosyaları (`src/minigames/`, `src/art/`, `GEMINI-PROMPTLARI.md`) silmek — README silinebilir diyor, ama silme işlemidir ve grafik/oynanış hedefinin dışındadır

İnceleme: `git log otopilot` · birleştirme sana ait (otopilot hiçbir şeyi push etmez, main'e dokunmaz).
