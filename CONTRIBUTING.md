# Katkı kuralları (kısa)

1. **Herkes kendi dalında çalışır.** `main`'e doğrudan commit/push yapılmaz. İş bitince **PR açılır** (GitHub), gözden geçirilip `main`'e birleştirilir.
2. **Küçük PR:** bir PR = bir konu. Büyük işi parçalara böl; açıklamaya ne değiştiğini ve nasıl denendiğini yaz.
3. **Başlamadan ve her push'tan önce:** iki remote'u da çek ve `main`'i dalına al.
   ```sh
   git fetch --all --prune
   git pull                 # kendi dalın
   git merge origin/main    # ya da: git rebase origin/main (yalnızca henüz paylaşmadığın commit'ler için)
   ```
   Çakışma çıkarsa iki tarafın işini de koru; emin değilsen sor. **Force push yok.**
4. **Push'tan önce:** `npm run build` ve `npm run denge` geçmeli.
5. **Kayıt şekli (`src/game/state.ts`, `Game`) değişirse:**
   - yeni alanın varsayılanını `freshGame` içine ve `src/game/store.ts` → `parseSave`/`sanitizeGame` içine ekle (eski kayıtlar yüklenmeli),
   - kayıt sürümünü (`v: 2`) değiştirme,
   - PR açıklamasında ve gruba **haber ver** (öteki dallar da bu alanı bilmeli).
6. Denge sayılarını (`src/data/balance.ts`: fiyat, oran, ödül) değiştiriyorsan PR'da açıkça yaz.
7. **Yalnızca `main` yayınlanır** (arkadaşların oynadığı 4174). Test sürümü için kendi dalını kullan.
   > Not (2026-12-17): sunucudaki otomatik güncelleyici şu an GitHub'daki **en son commit'lenen dalı** yayınlıyor; düzeltilene kadar dal push'larının 4174'e çıkabileceğini unutma.
8. **Sunucudaki klasörde (`~/ardai-projects/balik-oyunu`) aynı anda tek kişi çalışır.** Başkası oradaysa kendi makinende ya da ayrı bir `git worktree`'de çalış.
9. Gizli bilgi (token, parola, `.env`), `node_modules/`, `dist/` commit'lenmez.
10. Geliştirici paneli: tarayıcı konsolunda `localStorage.setItem('balikhane-dev','1')` + sayfayı yenile. Yaptığın değişiklikler analitik kaydında "dev" etiketiyle yazılır.
