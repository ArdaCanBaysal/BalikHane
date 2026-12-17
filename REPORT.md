# Otopilot raporu — balik-oyunu

- Sonuç: tüm görevler bitti
- Yineleme: 1/10
- Biten: 0 · başarısız: 1 · kota bekleyen: 0 · kalan: 0

## Görevler
- T1 [failed] Build alıp mevcut durumu Forgejo ve GitHub'a push etmeyi dene (Coder/S) — değişiklik üretilmedi (hedef zaten sağlanıyor olabilir)

## Devir Notu — Forgejo ve GitHub Push Tekrar Denemesi (T1)

### Durum Bildirimi
- **Bu görevde push denenmemiştir.** Ajan ortamında `git` ve shell komutları çalıştırılamadığı için hiçbir remote sorgulanmamış, fetch/pull, build, commit veya push işlemi yapılmamıştır.
- **Hiçbir remote için sonuç, dal adı, remote adı, commit hash ya da hata mesajı uydurulmamıştır.** Aşağıdaki sonuç satırları, işlemi gerçekleştirecek yetkili kişi veya süreç tarafından doldurulmak üzere bilinçli olarak boş bırakılmıştır.
- **Bağlam (`DECISIONS.md` kuralları):** Projede başka bir geliştirici de push/PR yapmaktadır. İşleme başlamadan önce ve push'tan hemen önce iki remote'u fetch edip güncel dalı pull etmek, çakışmalarda başkasının işini ezmemek, build başarısızsa push etmemek ve kesinlikle force push yapmamak zorunludur. (`package.json` içinde `npm run build` komutu `tsc --noEmit && vite build` çalıştırır; `dist` ve `node_modules` `.gitignore` ile hariç tutulmuştur.)

### Git Çalıştırabilen Kişi / Süreç İçin Sıralı Adımlar

> **Not:** Komutlardaki `<forgejo-remote>`, `<github-remote>` ve `<aktif-dal>` yer tutucuları 1. ve 2. adımlarda elde edilen gerçek değerlerle değiştirilmelidir.

1. **İki remote adını bul:**
   ```bash
   git remote -v
   ```
   Çıktıdan Forgejo ve GitHub adreslerine karşılık gelen iki remote adını (`<forgejo-remote>`, `<github-remote>`) not et. (Çıktıda URL içinde token/parola varsa raporlara yapıştırmadan önce maskele.)

2. **Çalışma ağacını ve aktif dalı kontrol et:**
   ```bash
   git status
   git branch --show-current
   ```
   Hangi dalda (`<aktif-dal>`) olunduğunu ve izlenmeyen/değiştirilmiş dosyaları doğrula.

3. **İki remote'u fetch et:**
   ```bash
   git fetch <forgejo-remote>
   git fetch <github-remote>
   ```

4. **Güncel dalı pull et (çözülemeyen çakışmada dur ve bildir):**
   ```bash
   git pull <forgejo-remote> <aktif-dal>
   git pull <github-remote> <aktif-dal>
   ```
   İlgili remote'ta `<aktif-dal>` varsa güncel değişiklikleri çek. Çakışma çıkarsa başkasının işini ezmeden dikkatle çöz; **çözülemeyen bir çakışma varsa işlemi burada durdur ve durumu bildir** (push etme, force push yapma).

5. **Build al (`npm run build`) — başarısızsa push etme:**
   ```bash
   npm run build
   ```
   `tsc --noEmit && vite build` adımı hatasız tamamlanmalıdır. **Build başarısız olursa kesinlikle push etme**; önce hatayı düzelt, düzeltilemiyorsa durumu bildir.

6. **Gerekiyorsa commit at:**
   ```bash
   git status
   ```
   Depoya girmesi gereken commit edilmemiş değişiklik varsa dosyaları gözden geçirip ekle ve commit oluştur:
   ```bash
   git add <dosyalar>
   git commit -m "<açıklayıcı commit mesajı>"
   ```
   (Commit edilecek yeni değişiklik yoksa bu adımı atla.)

7. **Push'tan hemen önce tekrar fetch ve pull et:**
   ```bash
   git fetch <forgejo-remote>
   git fetch <github-remote>
   git pull <forgejo-remote> <aktif-dal>
   git pull <github-remote> <aktif-dal>
   ```
   Çözülemeyen çakışma olursa dur ve bildir. Pull ile yeni değişiklik geldiyse push etmeden önce 5. adımdaki `npm run build` kontrolünü yeniden doğrula.

8. **Forgejo ve GitHub'a ayrı ayrı, force'suz push et:**
   Force bayraklarını (`--force`, `-f`, `--force-with-lease`) **kesinlikle kullanma**. İki push'u birbirinden bağımsız olarak dene; **biri başarısız olsa da diğeri mutlaka denenmelidir**:
   ```bash
   git push <forgejo-remote> <aktif-dal>
   git push <github-remote> <aktif-dal>
   ```
   Başarılı push sonrası gönderilen commit hash'ini `git rev-parse HEAD` ile alıp aşağıdaki tabloya/satırlara işle.

### Push Sonuç Kaydı (İşlem Sonrası Doldurulacak)

Her remote için şu biçimlerden biri yazılmalıdır:
- `başarılı + <commit hash>`
- `başarısız + <tam hata mesajı (token/parola maskeli)>`

- **Forgejo sonucu:**
- **GitHub sonucu:**
