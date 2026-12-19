# Otopilot raporu — balik-oyunu-calisma

- Sonuç: koşu sona erdi; 5 görev yapılamadı
- Yineleme: 28/200
- Biten: 23 · başarısız: 5 · engellenen: 0 · kota bekleyen: 0 · kalan: 0

## Görevler
- T1 [done] Gece görevi ve rapor dosyaları (Coder/S)
  Push sonucu: Git linki yok; push yapılmaz
- T2 [done] World.ts toplama ve gemi kodunu modüllere ayır (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T3 [done] G1: Toplama mini oyunu (odun ve taş) (Coder/L)
  Push sonucu: Git linki yok; push yapılmaz
- T4 [failed] G2: Göç ve pahalılaşan seviyeler, ustalık (Coder/L) — 3 denemede de olmadı: build: server/split.ts(41,7): error TS2322: Type 'true' is not assignable to type '"mastery"'.
  Push sonucu: Push atlandı: görev başarısız oldu; push çalıştırılmadı
- T5 [failed] G7 ve G3: Gemi adı etiketi ve her istasyonda ustabaşı (Coder/M) — 3 denemede de olmadı: build: tools/denge-oyuncu.ts(63,25): error TS2339: Property 'workWith' does not exist on type '{ catchFish(g: Game, c: { level: number; z: number; clean: boolean; off: number; to
  Push sonucu: Push atlandı: görev başarısız oldu; push çalıştırılmadı
- T6 [done] G4: İlk 10 dakika rehberi ve tanıtım pencereleri (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T7 [failed] G6: Ortak gemi (çok oyunculu) (Coder/L) — 3 denemede de olmadı: değişiklik üretilmedi (hedef zaten sağlanıyor olabilir)
  Push sonucu: Push atlandı: görev başarısız oldu; push çalıştırılmadı
- T8 [failed] G8: Kişiselleştirme ve gardırop (Coder/L) — 3 denemede de olmadı: build: server/commands.ts(37,17): error TS2550: Property 'hasOwn' does not exist on type 'ObjectConstructor'. Do you need to change your target library? Try changing the 'lib' co
  Push sonucu: Push atlandı: görev başarısız oldu; push çalıştırılmadı
- T9 [done] G5: FPS optimizasyonu ve son rapor (Coder/L)
  Push sonucu: Git linki yok; push yapılmaz
- T10 [done] Kalan işlerin envanteri: G2, G3, G6, G7, G8'i koddaki mevcut durumla karşılaştır (Analyst/S)
  Push sonucu: Git linki yok; push yapılmaz
- T11 [failed] G2: 19–24. saatlerdeki 60 dakikayı aşan alımsız boşlukları kapat (ustalık fiyat eğrisi ve ek seviye sayıları; tools/denge-kurallari.ts'e ve botun davranışına dokunma, ilk toplama kademesi ve mevcut seviye fiyatları aynı kalsın, sürüm notu ekle) (Coder/M) — 3 denemede de olmadı: denge: %65 → 1.3 sa · %80 → 1.6 sa · %90 → 1.9 sa   3. tur hedefleri: %50 → 1.1 sa · %65 → 1.5 sa · %80 → 1.8 sa · %90 → 2.0 sa   göçler: 41.1 sa (+124 inci), 82.3 sa (+136 inci)
  Push sonucu: Push atlandı: görev başarısız oldu; push çalıştırılmadı
- T12 [done] G2: göç etmeyen oyuncunun 100 saatte her şeyi bitirmesini engelle (ustalık fiyat artışı ×1,15–1,35 aralığında, tavan 100; yeni satın alma varsa tools/denge-katalog.ts'e ekle, sürüm notu yaz) (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T13 [done] G7: gemideyken kendi geminin ad etiketini 1. ve 3. şahısta gizle, dışarıdan yaklaşınca etiketin ekrandaki boyutunu sınırla (src/three/boatLabel.ts; zaten varsa yalnız eksik kalanı tamamla, sürüm notu ekle) (Coder/S)
  Push sonucu: Git linki yok; push yapılmaz
- T14 [done] G3: ustabaşı bonusunun eksiklerini tamamla (src/game/foreman.ts; iskele/gölet/koy/açık deniz balıkçıları, soyucu, satıcı, hamal, toplayıcı, ocakçı; rozet ve köylü simgesi; sunucuda oyuncu başına; tools/denge-oyuncu.ts tipleriyle uyumlu) (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T15 [done] G6: ortak geminin sunucu kurallarındaki eksikleri tamamla (kaptanlık, gövdeye göre 2/3/4/6 yolcu, yalnız iskelede iniş, hareket ederken yolcu olta atamaz ve atılmış olta kayıpsız toplanır, kaptan koparsa gemi iskeleye döner, fırtına herkese) (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T16 [done] G6: ortak geminin istemci tarafındaki eksikleri tamamla ("E: Gemiye bin", güvertede yolcu yerleri, gemiyle birlikte yumuşatılmış hareket; World.ts büyütülmeden ayrı modülde) (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T17 [done] G8: gardırop katalog ve kayıt eksiklerini tamamla (istenen adetlerde parça, kazanma yolu, kategori başına 2 bedava; freshGame + parse.ts + server/commands.ts; Object.hasOwn kullanma, v: 2 kalsın) (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T18 [done] G8: katalogdaki modeli eksik parçaların low-poly görünümlerini ve gardıropta kategorili 3D önizleme ile "nasıl açılır" yazısını tamamla (yeni modeller ayrı modüllerde; güç vermez) (Coder/L)
  Push sonucu: Git linki yok; push yapılmaz
- T19 [done] G2: 20–22. saatlerdeki 60 dakikayı aşan alımsız boşlukları kapat (ustalık fiyat eğrisi ince ayarı; tools/denge-kurallari.ts'e dokunma, sürüm notu ekle) (Coder/S)
  Push sonucu: Git linki yok; push yapılmaz
- T20 [done] docs/GECE-RAPORU.md'yi güncelle (Coder/S)
  Push sonucu: Git linki yok; push yapılmaz
- T21 [done] İnceleme: Elle toplama bonuslarını geri getir (Coder/S)
  Push sonucu: Git linki yok; push yapılmaz
- T22 [done] G2: "göçsüz, elle toplayan" botunda 21,4. saatteki 63 dk'lık alımsız boşluğu kapat (ustalık fiyat eğrisinde ya da ek seviyelerde küçük ayar; T21'de geri gelen elle toplama bonusları korunsun, tools/denge-kurallari.ts ve botun davranışı değişmesin, mevcut seviye fiyatları artmasın, sürüm notu ekle) (Coder/S)
  Push sonucu: Git linki yok; push yapılmaz
- T23 [done] docs/GECE-RAPORU.md'yi son duruma getir (T21 ve boşluk ayarı; G1–G8 için yapıldı/yapılmadı, neyin nasıl denendiği, tarayıcıda, telefonda ve iki oturumla denenemeyenler, verilen kararlar, yedek etiketleri ve geri dönüş komutları) (Analyst/S)
  Push sonucu: Git linki yok; push yapılmaz
- T24 [done] G8: diğer oyuncuların görünümünü tamamla (src/net/peers3d.ts, presence ve sunucu; kıyafet, şapka, aksesuar, olta, alet, yoldaş, gemi boyası, bayrak ve burun süsü; yalnız eksik kalanı ekle, sürüm notu yaz) (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T25 [done] G4: rehber ve tanıtım pencerelerinin kapsamını denetle ve eksikleri tamamla (src/game/guide.ts; görevdeki özellik listesiyle karşılaştır, sürüm notu yaz) (Coder/S)
  Push sonucu: Git linki yok; push yapılmaz
- T26 [done] G5: ustabaşı simgeleri, ortak gemi, gardırop, yoldaş ve gemi etiketi kodunda ikinci optimizasyon geçişi (grafik kalitesi düşmeden) (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T27 [done] G6: server/test.ts'e ortak gemi kural senaryolarını ekle (yalnız eksik olanlar: kapasite 2/3/4/6, hareket ederken olta yasağı ve kayıpsız toplama, iskele dışında iniş reddi, kaptan kopması, fırtına) (Coder/M)
  Push sonucu: Git linki yok; push yapılmaz
- T28 [done] docs/GECE-RAPORU.md'yi T24–T27 sonrasına göre güncelle (Analyst/S)
  Push sonucu: Git linki yok; push yapılmaz
