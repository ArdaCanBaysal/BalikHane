# Balıkhane

3D tarayıcı balık oyunu (Three.js). Tut, soy ya da soyma, sat; sonra balıkçılar, soyucular, hamallar ve raylar işi devralır. Köy, tekne ve göç dahil.

## Çalıştırma

```
npm install
npm run dev      # geliştirme sunucusu: http://localhost:5173
npm run build    # dist/index.html üretir; tek dosya olarak tarayıcıda açılabilir
npm run denge    # denge botu: olta 50'ye kaç saatte varılıyor
```

Denge botunu çalıştırmak için `npm run denge` komutunu kullanın.

Geliştirme sırasında `http://localhost:5173` adresini açın. Sunucusuz, tek dosyalık
sürümü kullanmak için önce `npm run build` çalıştırıp `dist/index.html` dosyasını açın.
Kök dizindeki `oyna.html`, Vite'ın giriş dosyası veya build çıktısı değildir; build
bu dosyayı güncellemez.

## Kontroller

WASD yürü/tekne · Shift koş · fare ile bak (tıkla: kilitle, Esc: bırak) · tekerlek yakınlaş · E etkileşim · F ikinci eylem ·
V 1./3. şahıs · Tab yönetim paneli · Boşluk tık/basılı tut · A/D hamle oyununda yön

## Dosyalar

| Yer | Ne var |
| --- | --- |
| `src/data/balance.ts` | Bütün denge sayıları ve tablolar: boylar, fiyat, maliyetler, binalar, tekne, ray, yetenekler, başarımlar |
| `src/data/fish.ts` | 5 bölge, 50 tür (gövde tipi, renk, çekme karakteri, patron) |
| `src/game/state.ts` | Oyun durumunun şekli (kayıt bu nesnedir) |
| `src/game/logic.ts` | Saf kurallar: fiyat, zar, tavanlar, hızlar, maliyetler |
| `src/game/tick.ts` | Ekonomi simülasyonu: balıkçı → taşıma → soyma → satış, işçiler, gün, siparişler |
| `src/game/actions.ts` | Oyuncu komutları (al, kur, sat, ata, göç...) |
| `src/game/store.ts` | Kayıt/yükleme, çevrimdışı kazanç, React bağlantısı |
| `src/game/ui.ts` | 3D dünya ile arayüz arasındaki köprü |
| `src/three/layout.ts` | Adanın planı: kıyı, göl, koy, iskeleler, bina yuvaları, yollar, ray güzergâhları |
| `src/three/scenery.ts` | Gökyüzü, deniz, arazi, çimen, ağaçlar, iskeleler |
| `src/three/models.ts` | Karakter, olta, tekne, binalar, tezgâh, ray, ağaç, kaya modelleri |
| `src/three/village.ts` | Duruma göre binalar, raylar, vagonlar, NPC'ler |
| `src/three/minigames.ts` | Dört çekme mini oyunu ve patron |
| `src/three/World.ts` | Motor: oyuncu, kamera, gece-gündüz, av, soyma, toplama, tekne |
| `src/three/fishMesh.ts` | 3D balık modelleri ve küçük resimleri |
| `src/audio.ts` | Kodla üretilen sesler ve müzik |
| `src/ui/Panels.tsx`, `src/App.tsx` | Arayüz |
| `tools/denge-botu.ts` | Denge simülasyonu (`npm run denge`) |

Model, doku ve ses dosyası yok; hepsi kodla üretilir.
`src/minigames/`, `src/art/` ve `GEMINI-PROMPTLARI.md` eski sürümlerden kalma, silinebilir.

