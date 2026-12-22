# Arazi yükseklik haritası

`yukseklik.png` adanın yüksekliğidir: 635×635, 16 bit gri, piksel başına 0,6 m. Üst kenar kuzey, sol kenar batı.
Parlaklık yüksekliktir: `yükseklik (m) = değer / 512 − 16` (deniz seviyesi 0 m = 8192, 10 m = 13312).

**Boyama:** Krita ya da GIMP 2.10+ ile aç, 16 bit gri olarak boya, aynı boyutta PNG kaydet. Sonra:

    npx tsx tools/arazi-haritasi.ts iceri
    npm run yerlesim && npx tsx tools/erisim-testi.ts

Yol, merdiven ve ray koridorlarını boyama: yürüme yükseklikleri `layout.ts` içindeki tanımlardan gelir, zemin onlardan ayrılır.

**Yol/teras/tepe tanımı (`layout.ts`) değişince:** `npx tsx tools/arazi-haritasi.ts guncelle`. Formül yeniden hesaplanır, elle boyanan fark korunur.
`taban.png` formülün son halidir; elle dokunma, boyanan yerler buna göre bulunur.
