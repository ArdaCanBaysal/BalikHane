# NPC Sınıf Yükseltmeleri Kanıtlı Doğrulama

Bu belge, `balikhane` projesinde **balıkçı**, **soyucu** ve **hamal** NPC sınıflarının yükseltme zincirini (panel → `balance.ts` maliyeti → `actions.ts` → `logic.ts` / `tick.ts` etkisi) doğrudan kod satırlarıyla doğrular.

> İnceleme sonucu: Üç sınıf için de tüm yükseltme yolları panelde tanımlı, maliyet/tavan kuralları `src/data/balance.ts` + `src/game/logic.ts` + `src/game/actions.ts` üzerinden bağlı ve `src/game/tick.ts` simülasyonunda aktif olarak kullanılmaktadır. Kod tarafında kapatılması gereken bir eksik bulunmamıştır.

## Ortak Kurallar

- **Sınıf alımı (işe alım):** `COST.npcHire` ([src/data/balance.ts:45](src/data/balance.ts#L45)), `hireCost` ([src/game/logic.ts:135-136](src/game/logic.ts#L135-L136)), `npcCap` ([src/game/logic.ts:99](src/game/logic.ts#L99)), `act.hire` ([src/game/actions.ts:237-248](src/game/actions.ts#L237-L248)).
- **Genel sınıf yükseltmesi (`speed`, `bucket`, `cap`):** `COST.classUp` (`base: 300, growth: 1.6, max: 20`) ([src/data/balance.ts:46](src/data/balance.ts#L46)), `pw` ([src/game/logic.ts:10](src/game/logic.ts#L10)), `classCap` (`5 + g.build.lonca * 5`) ([src/game/logic.ts:98](src/game/logic.ts#L98), [src/data/balance.ts:67](src/data/balance.ts#L67)), `act.classUp` ([src/game/actions.ts:249-261](src/game/actions.ts#L249-L261)).
- **Panel yardımcı bileşeni:** `Koyluler` içinde `hire` ve `up` ([src/ui/Panels.tsx:134-144](src/ui/Panels.tsx#L134-L144)).

---

## 1. Balıkçı (`fisher`)

Durum tanımı: `npc.fisher: { n, assign, mastery, speed, bucket }` ([src/game/state.ts:38](src/game/state.ts#L38), başlangıç [src/game/state.ts:82](src/game/state.ts#L82)).

| Yükseltme | Panel (`src/ui/Panels.tsx`) | `balance.ts` Maliyeti | Komut (`actions.ts`) | Hesap & `tick.ts` Etkisi |
| --- | --- | --- | --- | --- |
| **İşe alım** | `hire('fisher', ...)` ([Panels.tsx:150](src/ui/Panels.tsx#L150)) | `COST.npcHire` (`base: 200, growth: 2.2`) ([balance.ts:45](src/data/balance.ts#L45)) | `act.hire('fisher')` ([actions.ts:237-248](src/game/actions.ts#L237-L248)) | `assign[0]++`; `tick.ts:89-92` içinde bölge başına balıkçı sayısı `n` ile üretim birikir. |
| **Balıkçı ustalığı (`mastery`)** | `Up` `"Balıkçı ustalığı"` (`max={g.rod.lvl}`) ([Panels.tsx:152](src/ui/Panels.tsx#L152)) | `COST.fisherMastery` (`base: 60, growth: 1.5`) ([balance.ts:48](src/data/balance.ts#L48)) | `act.classUp('fisher', 'mastery')` (`cap = g.rod.lvl`) ([actions.ts:251-254](src/game/actions.ts#L251-L254)) | `tick.ts:91` (`f.mastery < REGIONS[r].min` bölge kilidi) ve `tick.ts:98` (tutulan balık seviyesi `Math.min(f.mastery, REGIONS[r].max)`). |
| **Balıkçı hızı (`speed`)** | `up('fisher', 'speed', 'Balıkçı hızı', ...)` ([Panels.tsx:153](src/ui/Panels.tsx#L153)) | `COST.classUp` (`base: 300, growth: 1.6, max: 20`) ([balance.ts:46](src/data/balance.ts#L46)) | `act.classUp('fisher', 'speed')` ([actions.ts:255-259](src/game/actions.ts#L255-L259)) | `fisherInterval(g)` (`10 * 0.94^speed`) ([logic.ts:121](src/game/logic.ts#L121)) → `tick.ts:87, 92` (`(n * dt) / interval`). |
| **Kıyı kasası (`bucket`)** | `up('fisher', 'bucket', 'Kıyı kasası', ...)` ([Panels.tsx:154](src/ui/Panels.tsx#L154)) | `COST.classUp` (`base: 300, growth: 1.6, max: 20`) ([balance.ts:46](src/data/balance.ts#L46)) | `act.classUp('fisher', 'bucket')` ([actions.ts:255-259](src/game/actions.ts#L255-L259)) | `shoreCap(g)` (`20 + bucket * 10`) ([logic.ts:104](src/game/logic.ts#L104)) → `tick.ts:93, 97` (kıyı stoğu tavana ulaşınca av durur). |
| **Bölge atama (`assign`)** | Bölge `−`/`+` düğmeleri ([Panels.tsx:155-163](src/ui/Panels.tsx#L155-L163)) | — | `act.assignFisher` ([actions.ts:262-271](src/game/actions.ts#L262-L271)) | `tick.ts:88-90` (bölgeye göre `n = f.assign[r]`, 4–5. bölgede `npcBoats` sınırı). |

---

## 2. Soyucu (`cleaner`)

Durum tanımı: `npc.cleaner: { n, mastery, speed }` ([src/game/state.ts:39](src/game/state.ts#L39), başlangıç [src/game/state.ts:83](src/game/state.ts#L83)).

| Yükseltme | Panel (`src/ui/Panels.tsx`) | `balance.ts` Maliyeti | Komut (`actions.ts`) | Hesap & `tick.ts` Etkisi |
| --- | --- | --- | --- | --- |
| **İşe alım** | `hire('cleaner', ...)` (`g.benches === 0` ise `'Tezgâh gerek'`) ([Panels.tsx:166](src/ui/Panels.tsx#L166)) | `COST.npcHire` (`base: 200, growth: 2.2`) ([balance.ts:45](src/data/balance.ts#L45)) | `act.hire('cleaner')` ([actions.ts:237-248](src/game/actions.ts#L237-L248)) | `tick.ts:118` (`workers = min(cleaner.n, benches - (playerAtBench ? 1 : 0))`). |
| **Soyucu ustalığı (`mastery`)** | `Up` `"Soyucu ustalığı"` (`max={g.knife.lvl}`) ([Panels.tsx:168](src/ui/Panels.tsx#L168)) | `COST.cleanerMastery` (`base: 80, growth: 1.5`) ([balance.ts:48](src/data/balance.ts#L48)) | `act.classUp('cleaner', 'mastery')` (`cap = g.knife.lvl`) ([actions.ts:251-254](src/game/actions.ts#L251-L254)) | `clicksFor(level, z, cleaner.mastery)` ([logic.ts:83-87](src/game/logic.ts#L83-L87)) → `tick.ts:133` (balık başına gereken tık sayısı düşer). |
| **El hızı (`speed`)** | `up('cleaner', 'speed', 'El hızı', ...)` ([Panels.tsx:169](src/ui/Panels.tsx#L169)) | `COST.classUp` (`base: 300, growth: 1.6, max: 20`) ([balance.ts:46](src/data/balance.ts#L46)) | `act.classUp('cleaner', 'speed')` ([actions.ts:255-259](src/game/actions.ts#L255-L259)) | `cleanerCps(g)` (`0.5 * 1.149^speed`) ([logic.ts:122](src/game/logic.ts#L122)) → `tick.ts:122, 126` (`budget = cps * dt`). |

---

## 3. Hamal (`porter`)

Durum tanımı: `npc.porter: { n, speed, cap, cart }` ([src/game/state.ts:40](src/game/state.ts#L40), başlangıç [src/game/state.ts:84](src/game/state.ts#L84)).

| Yükseltme | Panel (`src/ui/Panels.tsx`) | `balance.ts` Maliyeti | Komut (`actions.ts`) | Hesap & `tick.ts` Etkisi |
| --- | --- | --- | --- | --- |
| **İşe alım** | `hire('porter', ...)` ([Panels.tsx:171](src/ui/Panels.tsx#L171)) | `COST.npcHire` (`base: 200, growth: 2.2`) ([balance.ts:45](src/data/balance.ts#L45)) | `act.hire('porter')` ([actions.ts:237-248](src/game/actions.ts#L237-L248)) | `porterRate(g)` ([logic.ts:124](src/game/logic.ts#L124)) → `tick.ts:105, 109, 114` (`g.acc.port` birikimi). |
| **Yürüme hızı (`speed`)** | `up('porter', 'speed', 'Yürüme hızı', ...)` ([Panels.tsx:173](src/ui/Panels.tsx#L173)) | `COST.classUp` (`base: 300, growth: 1.6, max: 20`) ([balance.ts:46](src/data/balance.ts#L46)) | `act.classUp('porter', 'speed')` ([actions.ts:255-259](src/game/actions.ts#L255-L259)) | `porterRate(g)` paydası `36 * 0.95^speed` ([logic.ts:124](src/game/logic.ts#L124)) → `tick.ts:105, 109, 114`. |
| **Taşıma kapasitesi (`cap`)** | `up('porter', 'cap', 'Taşıma kapasitesi', ...)` ([Panels.tsx:174](src/ui/Panels.tsx#L174)) | `COST.classUp` (`base: 300, growth: 1.6, max: 20`) ([balance.ts:46](src/data/balance.ts#L46)) | `act.classUp('porter', 'cap')` ([actions.ts:255-259](src/game/actions.ts#L255-L259)) | `porterCap(g)` (`2 + cap`) ([logic.ts:123](src/game/logic.ts#L123)) → `porterRate(g)` ([logic.ts:124](src/game/logic.ts#L124)) → `tick.ts:105, 109, 114`. |
| **El arabası (`cart`)** | `Row` `"El arabası"` ([Panels.tsx:175](src/ui/Panels.tsx#L175)) | `RAIL.cart` (`5000 sikke, 40 odun, 10 demir`) ([balance.ts:96](src/data/balance.ts#L96)) | `act.buyCart` ([actions.ts:280-284](src/game/actions.ts#L280-L284)) | `porterCap(g)` `* (cart ? 3 : 1)` ([logic.ts:123](src/game/logic.ts#L123)) → `porterRate(g)` ([logic.ts:124](src/game/logic.ts#L124)) → `tick.ts:105, 109, 114`. |
