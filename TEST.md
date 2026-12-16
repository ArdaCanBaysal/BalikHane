# Balıkhane — Doğrulama Sonucu ve Kullanıcı Test Listesi

> **Doğrulama Kuralı:** Bu belge yalnızca doğrudan okunan kaynak kod, derleme çıktısı (`dist/index.html`) ve depodaki kayıtlı analiz dosyalarına (`REPORT.md`, `DECISIONS.md`, `README.md`, `analiz/acilis.md`, `analiz/bitis.md`, `analiz/T20.md`) dayanır. Görev kısıtı nedeniyle **hiçbir kabuk komutu çalıştırılmamış ve oyun tarayıcıda açılmamıştır**; gerçek çıktısı görülmeyen komutlar **"doğrulanmadı"** olarak işaretlenmiş, **tarayıcıda denenmeyen hiçbir adım "çalışıyor" olarak işaretlenmemiştir**.

---

## 1. Build ve Denge Doğrulama Sonucu

| Kontrol | Durum | Gerçek Çıktı / Gözlem Dayanağı |
|---|---|---|
| **`npm run build`** (`tsc --noEmit && vite build`) | **Doğrulanmadı** | Bu görevde komut çalıştırılmadı; proje belgelerinde güncel `src/` koduna ait gerçek `tsc --noEmit && vite build` terminal çıktısı bulunmuyor (`REPORT.md` içinde T7 *"değişiklik üretilmedi"* notuyla başarısız kaydedilmiş, `analiz/T20.md` içinde de build çıktısı yok). **Salt dosya gözlemi:** Diskteki mevcut `dist/index.html` incelendiğinde T2–T5 düzeltmelerinin (`ErrorBoundary`, `ErrorScreen`, WebGL2 ön denetimi, `EXT_color_buffer_float`/`maxSamples` yedeği, `PCFShadowMap`, `fishThumb` SVG yedeği ve yalnızca 4 sahne JPEG dokusu) paketlendiği görülmüştür; ancak güncel kaynak için `tsc --noEmit` dahil tam build çıktısı görülmediğinden sonuç **doğrulanmadı**dır. |
| **`npm run denge`** (`tsx tools/denge-botu.ts`) | **Doğrulanmadı** | Güncel dalda yeni çalıştırma çıktısı görülmedi (bu görevde komut çalıştırılmadı). **Depodaki son kayıtlı gerçek çıktı (`analiz/T20.md`, 2026-12-16):** `80.2 sa · olta 40 · bıçak 30 · köy 7` · `İlk satış: 0.0 sa` · `İlk işçi: 5.1 sa` · `Olta Atölyesi 1/2/3: 1.1 / 6.9 / 16.0 sa` · `Bıçakçı 1/2: 4.3 / 14.3 sa` · `Ray Atölyesi 1: 68.1 sa` — **`İlk ray` ve `İlk tekne` 80.2 saatte çıktıda görünmüyor (varış doğrulanamadı).** |
| **Tarayıcı testi (`dist/index.html`)** | **Doğrulanmadı** | Tarayıcıda çalıştırılmadı; aşağıdaki 5 maddelik kullanıcı kontrol listesinin tamamı elle doğrulama bekler. |

### Çalıştırma Komutları (Kullanıcı Doğrulaması İçin)

```bash
npm install
npm run build    # tsc --noEmit && vite build -> dist/index.html üretir
npm run denge    # tsx tools/denge-botu.ts -> ekonomi/ilerleme dönüm noktaları
npm run dev      # geliştirme sunucusu (http://localhost:5173)
```

> **Açılış yolu notu (`README.md:14-17`):** Sunucusuz tek dosya sürümü **`dist/index.html`** dosyasıdır. Kök dizindeki `index.html` yalnızca Vite giriş şablonudur (`file://` ile doğrudan açılmaz); kök dizindeki `oyna.html` ise eski derlemedir ve `npm run build` tarafından güncellenmez.

---

## 2. Yapılan Düzeltmeler (Kaynak Kodda Doğrulananlar)

Aşağıdaki düzeltmelerin kaynak kodda mevcut olduğu dosya/satır incelemesiyle doğrulanmıştır (tarayıcı çalışma zamanı davranışları henüz doğrulanmadı):

### A. Açılış, Derleme ve Çalışma Zamanı Düzeltmeleri (T2–T6)
1. **Eski klasörlerin TypeScript dışlaması (`tsconfig.json:15`):** Kullanılmayan `src/minigames` ve `src/art` klasörleri `"exclude"` listesine eklendi.
2. **Sahne dokuları glob daraltması ve WebGL2 `texStorage2D` düzeltmesi (`src/three/textures.ts:8-23, 98-109`):**
   - `!../assets/scene/README/**` dışlamasıyla `README/` altındaki 12 UI ikonunun sahne dokusu gibi paketlenmesi ve `stone`/`pier` için yanlış eşleşmesi kaldırıldı (`dist/index.html:4485` içinde yalnızca 4 sahne JPEG'i — `roof_tiles.jpg`, `stone_cobble_texture.jpg`, `terrain_grass.jpg`, `wood_planks.jpg` — gömülüdür).
   - `getBaseTexture()` içinde `img.onload` sırasında `t.image = img` atamasından önce `t.dispose()` çağrısı eklendi.
3. **WebGL2, gölge ve RenderTarget uyumluluğu (`src/three/World.ts:159-195, 1340-1371`):**
   - `shadowMap.type`, Three.js `0.187.0` uyumlu `THREE.PCFShadowMap` olarak güncellendi (`World.ts:165`).
   - `isWebGL2`, `EXT_color_buffer_float` / `EXT_color_buffer_half_float` ve `maxSamples` kontrolleriyle desteklemeyen ortamlarda `THREE.UnsignedByteType` ve `samples: 0` yedeği eklendi (`World.ts:186-194`).
   - `World.loop()` `try/catch` ile sarıldı; kare içi istisnalar `onError` callback'i ile hata ekranına iletilir (`World.ts:1340-1371`).
4. **Balık küçük resmi ikincil WebGL koruması (`src/three/fishMesh.ts:158-204`):** `fishThumb()` içine `try/catch`, başarısızlık kilidi (`thumbRendererFailed`), kaynak temizliği ve yedek SVG (`fallbackThumb`) eklendi.
5. **Boş ekran yerine Türkçe açılış hata ekranı (`src/main.tsx:6-32`, `src/App.tsx:23-64, 275-287`, `src/styles.css:9-13`):**
   - React `ErrorBoundary`, açılış öncesi `webgl2` bağlam kontrolü, `new World(...)` `try/catch` koruması, `webglcontextlost` dinleyicisi ve `ErrorScreen` (*"Balıkhane açılamadı"* + hata ayrıntısı) eklendi.
6. **Eski ve bozuk kayıt koruması (`src/game/store.ts:310, 341-402`):**
   - `parseSave()` artık `v: 2`/`version: 2`, `v: 1`/`version: 1` (hem eski `v1` hem `v2`-biçimli `rod` nesnesi) ve sürümsüz eski kayıtları kurtarma yoluna alır.
   - Okunamayan kayıtlar üzerine yazılmadan önce `balikhane-kayit-yedek-<zaman>` anahtarına yedeklenir; ana anahtarın yedeği alınamazsa `saveBlocked = true` ile mevcut verinin ezilmesi engellenir (`store.ts:357-385, 398-401`).
   - `g.seen` gelecek tarihleri `Math.min(Date.now(), ...)` ile sınırlandırıldı (`store.ts:310`).
7. **Çalıştırma belgesi güncellemesi (`README.md:14-17`):** `dist/index.html` tek dosya açılış yolu ve `oyna.html`'nin build çıktısı olmadığı eklendi.

### B. Önceki Turdan Kodda Mevcut Olan Temel Düzeltmeler
- **Kayıt bütünlüğü (`store.ts:20, 109-120, 217-228`):** Aktif kontrat ve `karides`/`parlak` yem stoklarının yüklemede silinmesi giderilmiş (K-1, K-2).
- **Dünya sıfırlama (`World.ts:286-310, 1347`):** Göç/sıfırlama/içe aktarma sonrası `resetForGame()` ile tekne/soyma modunda kilitlenme giderilmiş (K-3).
- **Oynanabilirlik ve kurallar:** `RhythmGame` ilk kare ıskası (`World.ts` `hook()` içinde `this.tap = false`), soyma modunda `Space` sıfırlaması (`World.ts` `action()`), çevrimdışı kazanç `%10` üst sınırı (`balance.ts:176`, `logic.ts:132` — `DECISIONS.md` uyumlu).

---

## 3. Kullanıcı İçin Kısa Kontrol Listesi (`dist/index.html`)

**Nasıl denenir:** `dist/index.html` dosyasını güncel bir masaüstü tarayıcıda (Chrome / Edge / Firefox) açın (tercihen önce `npm run build` ile tazeleyerek). Geliştirici Konsolu'nu (`F12` → Console) açık tutun.

> **Uyarı:** Aşağıdaki 5 adımın tamamı **tarayıcıda denenmemiştir** (`Doğrulanmadı`). Hiçbiri "çalışıyor" olarak işaretlenmemiştir.

- [ ] **1. Menü ve 3D sahne görünür** *(Durum: Doğrulanmadı — tarayıcıda denenmedi)*
  - **Adım:** `dist/index.html` dosyasını açın; ardından **Başla** düğmesine tıklayın (ilk açılışta çıkan *İlk oyun rehberi*ni geçin veya kapatın).
  - **Beklenen:** Boş `#0f2a3a` ekran veya *"Balıkhane açılamadı"* hata ekranı yerine 3D ada/deniz sahnesi ve üstünde *Balıkhane* karşılama menüsü görünür; konsolda WebGL/JS istisnası olmaz.
- [ ] **2. Yürüme** *(Durum: Doğrulanmadı — tarayıcıda denenmedi)*
  - **Adım:** `WASD` ile yürüyün, `Shift` ile koşun, fareyle etrafa bakın (tıkla: kilitle, `Esc`: bırak) ve güney iskelesinin ucuna gidin; isteğe bağlı `V` ile 1./3. şahıs kamerasını deneyin.
  - **Beklenen:** Karakter ve kamera girdiyle uyumlu hareket eder; iskeleye sorunsuz çıkılır.
- [ ] **3. Balık tutma** *(Durum: Doğrulanmadı — tarayıcıda denenmedi)*
  - **Adım:** Güney iskelesinin ucunda `E` ile olta atın, güç barında atışı yapın, ısırmada `Boşluk`/tık ile çekin ve açılan mini oyunu tamamlayın (`Hamle` gelirse `A`/`D` veya `←`/`→`).
  - **Beklenen:** Av tamamlanınca bildirim görünür ve üst HUD'daki kova sayacı (`🪣`) 1 artar.
- [ ] **4. Satış** *(Durum: Doğrulanmadı — tarayıcıda denenmedi)*
  - **Adım:** İskeleden köye dönüp Pazar tezgâhının önünde `E` ile **Pazar** panelini açın ve **Hepsini sat** (veya tek balık **Sat**) düğmesine basın.
  - **Beklenen:** Üst HUD'daki sikke (`🪙`) artar, kova sayacı düşer ve satış efekti görünür.
- [ ] **5. Kayıt sonrası yenileme** *(Durum: Doğrulanmadı — tarayıcıda denenmedi)*
  - **Adım:** Satış (ve isteğe bağlı olta yükseltmesi / yem alımı) yaptıktan sonra en az 15 sn bekleyin ya da başka bir sekmeye geçip dönün (veya `Tab` → **Ayarlar** → **Kayıt kodunu göster** ile kaydı tetikleyin), ardından sayfayı yenileyin (`F5`).
  - **Beklenen:** Yenileme sonrasında sikke, kova/ekipman ve ilerleme korunur. *(Not: Bazı tarayıcılar `file://` altında `localStorage`'ı kısıtlayabilir; bu durumda `npm run preview` üzerinden `http://localhost` ile karşılaştırın.)*

---

## 4. Koddan Bilinen Açık Riskler ve Kalan Notlar

- **Modül üst seviye çevrimdışı simülasyon (`src/game/store.ts:419`):** `simulateAway(...)` hâlâ modül yükleme anında `try/catch` dışında çağrılır; React `ErrorBoundary` kurulmadan önce beklenmedik bir istisna oluşursa hata ekranına düşmeden açılışı kesebilir.
- **Eksik görsel varlıklar (bilinen yedekli durum):** `src/assets/scene/` altında `wall` dokusu yoktur (duvarlar `1×1` beyaz yedek dokuya düşer); `src/assets/icons/` klasörü yoktur (`src/ui/Icon.tsx` emojiye düşer).
- **Denge ve açık oynanabilirlik maddeleri (`analiz/bitis.md`, `analiz/T20.md`):**
  - Son kayıtlı denge çıktısında (`analiz/T20.md`, 80.2 sa) `İlk ray` ve `İlk tekne` açılmamıştır; yeni `npm run denge` çalıştırması doğrulanmadı.
  - Kodda açık kalan önceki denetim bulguları: **Y-3** (`kombo50` başarımı 20 tavanı yüzünden ulaşılamaz), **O-1** (teknede `[E] Tekrar at`), **O-2/O-3** (modal/`Tab` açıkken arkada girdi/av akışı), **O-4** (kesim kombo süresi), **O-5** (soyma makinesi `<` koşulu), **O-6..O-9** (bkz. `analiz/bitis.md`).
