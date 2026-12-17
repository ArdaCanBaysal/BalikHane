# Balık Oyunu — Çalışma Kuralları

Tarayıcı balık oyunu (Vite + vanilla JS/TS). Bu kurallara her zaman uyulur.

1. **Claude beyindir:** plan yapar, işi böler, kısa özetleri okur, karar verir. Token'ı az harcar.
2. **Küçük ve kritik kodu Claude kendisi yazar:** ekonomi formülleri, kayıt sistemi, NPC mantığı.
3. **Gemini'ye delege (antigravity eklentisi / `agy-delegate`):** büyük/tekrarlı kod, veri tabloları (balık, olta, bıçak), UI, asset üretimi (SVG/canvas), araştırma, büyük dosya okuma.
   - Her delegede `--digest` kullanılır; yalnızca sonucun kısa özeti okunur, ham çıktı okunmaz.
4. **Gemini sınırları:** sadece `~/balik-oyunu` içine yazar (`--dir ~/balik-oyunu`), ayrı bir git dalında çalışır, **`--yolo` asla kullanılmaz**.
5. **Doğrulama:** delege edilen her iş testle veya oyun açılarak doğrulanır (`git status` / `git diff` kontrolü dahil), ancak ondan sonra ana dala (`main`) birleştirilir.
6. **Claude modelleri agy üzerinden çağrılmaz.**

## Kurallar
- Projede başka bir geliştirici de push/PR yapıyor. Her işleme/göreve başlamadan önce ve her push'tan önce iki remote'u fetch edip güncel dalı pull et. Çakışma varsa dikkatle çöz, başkasının işini ezme; çözülemiyorsa dur ve bildir. Force push yok.
- Her görev/prompt sonunda proje build alınabilir hale geldikten sonra build al, commit at ve Forgejo ile GitHub'a push et.
- Build başarısız olursa önce düzelt; düzeltilemiyorsa push etme ve durumu bildir.
- Force push yapma.
