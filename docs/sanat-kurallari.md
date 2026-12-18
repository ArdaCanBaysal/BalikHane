# BalıkHane sanat ve ölçek kuralları

Bütün görsel değişiklikler (model, bina, araç, çevre, arazi, efekt) bu kurallara uyar. Kural dışına çıkmak gerekiyorsa önce burada güncellenir.

## 1. Genel tarz
- Low-poly 3D, izometrik oyun varlığı, belirgin poligon fasetleri. Pürüzsüz, fotogerçekçi, yüksek poligonlu ya da boyama dokulu yüzey yok.
- Flat shading + vertex color ile ton oynaması. Doku (texture) yalnızca zorunluysa.
- Işık: sıcak gün ışığı, yumuşak ortam gölgesi, hafif yönlü gölgeler, pastel-doygun palet.

## 2. Palet (palette.ts bu değerleri izler)
| Öğe | Renk |
|---|---|
| Çimen | #7EB855 – #95C658 |
| Patika (güneşten açılmış kumlu/topraksı açık yeşil-bej) | #C9D390 – #D9DDAC |
| Sığ su (turkuaz) | #52A8B5 – #3B8D99 |
| Derin su (lacivert) | #254D6E |
| Kiremit çatı | #B84232 |
| Kereste | #7B5033 – #996A44 |
| Duvar | beyaz / krem kireçli ahşap |
| Demir, sanayi | #3B4E5E – #4C5E6E |
| Pirinç, bakır | #C58B35 |

## 3. Nesne kuralları
**Karakterler ve NPC'ler**
- Hafif tıknaz, sevimli oranlar.
- Kıyafetler işlevsel balıkçı giysileri: su geçirmez önlük, sarı çizme, sırt çantası, kemer.
- Meslek aletleri (pul kazıyıcı, kasa, el arabası, sepet, kova) karakterle bütünleşik, low-poly.
- Galeride her karakter küçük yuvarlak çim tümseği üstünde durur. Oyunda tümsek yok.

**Binalar (seviye ilerlemesi)**
- Galeride her bina yuvarlak çim parsel üstünde durur. Oyunda bina zemini araziyle kaynaşır.
- **Seviye 1:** küçük, derme çatma, tek modül, basit ahşap ve kiremit çatı.
- **Seviye 3:** ekler, veranda, baca, fener, dışarıda alet kutuları, tabela, işlevsel detay.
- **Seviye 5 / en üst:** büyük, taş temelli, çok katlı ya da genişlemiş kompleks, çatı çıkıntıları, bayrak, fener, avlu ya da iskele.

**Araçlar, raylar, makineler**
- **Vagon:** ağır, perçinli, kalın ahşap, demir köşebentli. Doluyken taşan balıklar ve halat bağları görünür.
- **Ray:** ahşap traversler, aralarında low-poly çakıl balast, koyu çelik raylar.
- **Makine:** kompakt, retro-endüstriyel. Kollu, çarklı, küçük bacalı, basınç göstergeli. 1–41 seviyeye göre gelişir.

## 4. Ölçek kuralları (1 birim = 1 m)
Referans boy **H = 1,8**, şapkasız insan.
- **İnsanlar** (oyuncu, köylü, teknedeki NPC balıkçılar):
  - Hepsi aynı ölçekte (scale 1). İnsan modeli asla küçültülmez.
  - Teknedeki balıkçı güvertede ayakta durur, gövdesi küpeşteden görünür.
- **Kapı:** yükseklik ≥ 2,3, genişlik ≥ 1,1. Oyuncu kapıdan eğilmeden geçebilecek gibi görünmeli.
- **Kat yüksekliği:** ≥ 2,9.
  - Tek katlı binada saçak ≥ 2,8, mahya 4,5–5,5.
  - Her ek kat +2,9.
- **Pencere:** alt kenarı ~0,9, yüksekliği ~0,9–1,1.
- **Tezgâh, masa:** üst yüzey ~0,9.
- **Kasa:** 0,5–0,6.
- **Fıçı:** ~0,9 yüksek.
- **Sokak lambası:** toplam 3,2. Fenerin alt kenarı ≥ 2,4.
- **Kuyu:** ağız ~0,9, çatı tepesi ~3.
- **Bina taban alanı (en küçük → en büyük seviye):**

  | Bina | Taban alanı |
  |---|---|
  | Kulübe | 4,5×4,5 → 7×6 |
  | Atölye (olta, bıçakçı, ray) | 5×5 → 8×7 |
  | Balıkhane sundurması | ≥ 14×7, saçak ≥ 3,2 |
  | Lonca | 6×5 → 12×12 |
  | Pazar tezgâhı | ≥ 3×2,5, tente altı ≥ 2,4 |
  | Deniz feneri | kule 10–14 yüksek |
  | Tersane | kızak ≥ 10 uzun |

- **Tekneler:**
  - Seviye 0 boyu ≥ 3,5.
  - Seviye 4 boyu ≥ 9.
  - Küpeşte suyun ~0,5 üstünde. İçinde ayakta duran insan dizden yukarı görünür.
- **Ağaçlar:** çam 5–8, yapraklı 4–6 yüksek.
- Bina büyüyünce yerleşim (layout.ts slot yarıçapı, yollar, raylar) birlikte güncellenir. Yerleşim testi (`npm run -s yerlesim`) geçmeli.

## 5. Teknik sınırlar
- Malzemeler paylaşılır. Renk oynaması için yeni malzeme değil vertex color kullanılır.
- Yeni ışık eklenmez. Işıklar `lightPool.ts` havuzundan ödünç alınır, parıltı için emissive kullanılır.
- Bina başına üçgen bütçesi eski modelin en fazla 2,5 katı. Hareketli parçalar (duman, bayrak) birleştirilmeyen ayrı bir çocukta durur.
- Yazılar, etiketler sis ve görüş mesafesine göre solar.

## 6. Yeni alan tasarlarken kullanılacak prompt şablonu
```
A professional low-poly 3D game asset / concept art showcase for the incremental fishing game 'BalıkHane', in a stylized, faceted 3D isometric aesthetic, set on a soft light blue background.

[KONU / ALAN TANIMI]: Render [...]. The scene is built on a rounded low-poly green grassy and rocky island mound / terrain disc with visible polygonal facet shading, soft ambient daylight, and gentle low-poly shadows.

[MİMARİ VE DETAYLAR]: [...]

[ÇEVRE & ARAZİ]: [...]

[KARAKTERLER / YAŞAYAN DÜNYA]: [...]

[SUNUM & UI]: Isolated on a rounded 3D low-poly terrain base with soft ambient lighting. Includes a clean, slightly rounded white game UI label banner at the bottom with clear typography: '[AD]'.

Style constraints: Clean isometric camera angle, vibrant and harmonious low-poly game asset lighting, faceted polygonal surfaces, no smooth gradients, cheerful tactile diorama feel, matching BalıkHane visual style.
```
