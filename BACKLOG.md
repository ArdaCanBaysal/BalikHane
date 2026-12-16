- [ ] T1 | KNIFE_NAMES ve ROD_NAMES sabitlerini gearNames.ts modülüne taşı | S | Coder | kabul: İki sabit, değerleri birebir aynı kalarak yeni src/three/gearNames.ts içinde tanımlı ve export edilmiş; src/three/models.ts bunları aynı adlarla yeniden export ediyor (models.ts içinde de kullanılıyorlarsa ayrıca import ediyor); mevcut import yolları çalışıyor; models.ts baştan yazılmadan küçük yamayla değişmiş; görünür davranış ve denge sayıları değişmemiş; `npm run build` ve `npm run denge` geçiyor

## Tur 2
- [ ] T2 | scenery.ts içindeki kendi içinde bütün tek bir yardımcı bölümü (tercihen çimen üretimi, değilse bulut üretimi) yeni bir src/three/ modülüne taşı | S | Coder | kabul: seçilen bölüm yeni modülde, scenery.ts onu import ediyor, scenery.ts'in export'ları ve görünür davranış aynı, denge sayılarına dokunulmadı

- [ ] T3 | README.md dosyasına denge botunun `npm run denge` ile çalıştırıldığını anlatan tek bir cümle ekle | S | Coder | kabul: kullanıcının sohbetten yazdığı istek yerine getirildi: README.md dosyasına denge botunun `npm run denge` ile çalıştırıldığını anlatan tek bir cümle ekle

## Tur 3
- [ ] T4 | src/three/grass.ts içinde çimen öbeklerine örnek başına hafif boy (yaklaşık ±%15) ve ton (küçük renk/parlaklık sapması) çeşitliliği ekle; küçük yama | S | Coder | kabul: öbekler gözle farklı boy ve tonda üretilir; öbek sayısı, yerleşim, scenery.ts export'ları ve denge sayıları değişmez
