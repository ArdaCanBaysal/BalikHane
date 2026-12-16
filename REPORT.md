# Otopilot raporu — balik-oyunu

- Sonuç: azami yineleme sayısına ulaşıldı
- Yineleme: 10/10
- Biten: 4 · başarısız: 6 · kota bekleyen: 0 · kalan: 16

## Görevler
- T1 [done] Görsel denetim: modelleri, malzemeleri, ışığı ve sahneyi kodda incele (Analyst/S)
- T2 [done] Ortak low-poly sanat dili: renk paleti, malzemeler, gölgelendirme kuralları (Artist/M)
- T3 [done] Işık, gölge ve renk işleme: tone mapping, yumuşak gölgeler, gün-gece ve hava ışığı (Coder/M)
- T4 [failed] Deniz, göl ve kıyı suyu yenileme (Artist/M) — build: . src/three/scenery.ts(33,46): error TS2304: Cannot find name 'COVE'. src/three/scenery.ts(33,76): error TS2304: Cannot find name 'COVE'. src/three/scenery.ts(33,121): error TS2304: Cannot find
- T5 [failed] Gökyüzü: gradyan, güneş/ay, yıldızlar, low-poly bulutlar, uzak silüetler (Artist/M) — build: value is never read. src/three/scenery.ts(5,44): error TS6133: 'vertexStd' is declared but its value is never read. src/three/scenery.ts(6,1): error TS6133: 'getTexture' is declared but its val
- T16 [done] Kırık derlemeyi onar: scenery.ts bütünlüğü, COVE tanımı, export'lar ve T4/T5'ten kalan yarım kod (Coder/M)
- T17 [failed] Su yenilemesini küçük kapsamla tamamla (T4 tekrarı) (Artist/M) — build: y.ts(10,24): error TS1005: ';' expected. src/three/scenery.ts(11,9): error TS1434: Unexpected keyword or identifier. src/three/scenery.ts(12,9): error TS1434: Unexpected keyword or identifier. 
- T18 [failed] Gökyüzünü tamamla ve sahneye bağla (T5 tekrarı) (Artist/M) — build: annot find name 'PALETTE'. src/three/scenery.ts(12,24): error TS2304: Cannot find name 'THREE'. src/three/scenery.ts(17,20): error TS2304: Cannot find name 'mesh'. src/three/scenery.ts(18,13): 
- T6 [failed] Arazi ve zemin: tepe renkleri, kum geçişi, yollar, Gemini dokuları (Artist/M) — build: rc/three/scenery.ts(76,52): error TS2304: Cannot find name 'ROUGHNESS'. src/three/scenery.ts(77,26): error TS7006: Parameter 'sh' implicitly has an 'any' type. src/three/scenery.ts(99,13): erro
- T19 [failed] Acil onarım: scenery.ts ve textures.ts'i tam dosya olarak derlenir hâle getir (Coder/M) — değişiklik üretilmedi (hedef zaten sağlanıyor olabilir)
- T20 [pending] scenery.ts'i su, gökyüzü ve arazi modüllerine ayır (Coder/M)
- T21 [pending] Su: hareketli dalga ve derinlik rengi (Artist/S)
- T22 [pending] Su: kıyı köpüğü ve güneş parıltısı (Artist/S)
- T23 [pending] Gökyüzü: gradyan, güneş/ay ve yıldızlar (Artist/S)
- T24 [pending] Gökyüzü: hareketli bulutlar ve uzak silüetler (Artist/S)
- T25 [pending] Arazi: çimen-kum-kaya renk geçişleri (Artist/S)
- T26 [pending] Arazi: yollar ve mevcut Gemini zemin dokuları (Artist/S)
- T10 [pending] Binalar, tezgâh ve iskeleler: detaylı modeller ve dokular (Artist/L)
- T7 [pending] Bitki örtüsü ve doğa detayları: ağaç, çalı, kaya, saz, çiçek (Artist/M)
- T8 [pending] Ana karakter ve olta modelini yeniden yap (Artist/L)
- T9 [pending] NPC modelleri: sınıfa ve yükseltme seviyesine göre görünüm (Artist/M)
- T11 [pending] Tekne, ray ve vagon modelleri (Artist/M)
- T12 [pending] 50 balık türünün modellerini güzelleştir (Artist/L)
- T13 [pending] Efektler: su sıçraması, halka, yakalama anı, soyma pulları, duman, ateş böcekleri (Coder/M)
- T14 [pending] Performans ve bütünlük kontrolü, grafik kalite ayarı (Coder/M)
- T15 [pending] Oynarken bakılacaklar listesiyle görsel teslim raporu (Analyst/S)
