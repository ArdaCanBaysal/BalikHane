// Game nesnesinin ortak (dünya) / kişisel (üye) ayrımı.
//
// ORTAK (worlds.shared_json, dünyadaki herkes aynısını görür):
//   v, seen                                  şema ve zaman damgası
//   coins, rep, earned                       para ve itibar
//   rod.{lvl,reel,line,luck,owned}           olta/makara/misina/şans yükseltmeleri, sahip olunan oltalar
//   knife, bucket, benches, queueLvl         bıçak, kova yükseltmesi, tezgâh ve kuyruk yükseltmeleri
//   shore, queue, cleanOut, market           kıyı / kuyruk / soyulmuş / pazar stokları
//   npc (işçi dağılımı dahil), build, rail, boat
//   mats, surge, furnace                     malzemeler ve fırın
//   boss, day (günün balığı dahil), orders, orderT, orderId
//   mUsed, marketDemand, contract, contractOffers, contractId
//   acc, cl, flow, stats                     tick biriktiricileri, işteki balıklar, akış ve istatistik
//   meta.* (hat, outfit, rodSkin hariç)                       inci, yetenekler, göç, özellik, müze, sahip olunan şapkalar, başarımlar, ansiklopedi, rekorlar
//
// KİŞİSEL (members.personal_json, her üyenin kendisi):
//   workerAssist                            Ustabaşı etkinliği ve kalan süre
//   kova, hold                               taşıdığı balık ve ambar
//   bait                                     yem envanteri + seçili yem
//   rod.selected  -> personal.rodSelected    seçili olta
//   meta.hat      -> personal.hat            takılı şapka (görünüm)
//   meta.outfit, meta.rodSkin -> personal    karakter renkleri ve takılı olta kaplaması (sahip olunanlar ortak: meta.hats, meta.rodSkins)
//   maps                                     hazine haritaları (kazılmamış noktalar)
//   settings, tutorialSeen, guideStep/Seen, guideBase   ses/grafik ve rehber durumu: kişiye ait
//   (konum kalıcı değildir; MP-3'te yalnızca bellekte tutulacak)
import { ensureContractOffers } from '../src/game/actions';
import { parseSave } from '../src/game/parse';
import { freshGame, type Game, type Meta } from '../src/game/state';

export const SHARED_KEYS = [
  'v', 'seen', 'coins', 'rep', 'earned', 'knife', 'bucket', 'benches', 'queueLvl', 'kulubeLvl', 'mastery',
  'shore', 'queue', 'cleanOut', 'market', 'npc', 'build', 'rail', 'boat', 'mats', 'surge', 'furnace',
  'boss', 'day', 'orders', 'orderT', 'orderId', 'mUsed', 'marketDemand',
  'contract', 'contractOffers', 'contractId', 'event', 'eventT', 'gull', 'acc', 'cl', 'flow', 'stats',
] as const satisfies readonly (keyof Game)[];
export const PERSONAL_KEYS = ['workerAssist', 'kova', 'hold', 'bait', 'settings', 'tutorialSeen', 'guideStep', 'guideSeen', 'guideBase', 'maps'] as const satisfies readonly (keyof Game)[];
/** Alt alanlarına bölünen üst düzey anahtarlar. */
type SplitKey = 'rod' | 'meta';

// Game'e yeni bir üst düzey alan eklenirse burası derlenmez: alanı bir listeye koy.
type Unassigned = Exclude<keyof Game, (typeof SHARED_KEYS)[number] | (typeof PERSONAL_KEYS)[number] | SplitKey>;
const _allAssigned: [Unassigned] extends [never] ? true : Unassigned = true;
void _allAssigned;

/** meta içinde kişiye ait (görünüm) alanlar */
const PERSONAL_META = ['hat', 'outfit', 'rodSkin', 'wardrobeEquipped'] as const;
type PersonalMeta = (typeof PERSONAL_META)[number];

export type Shared = Pick<Game, (typeof SHARED_KEYS)[number]> & {
  rod: Omit<Game['rod'], 'selected'>;
  meta: Omit<Meta, PersonalMeta>;
};
export type Personal = Pick<Game, (typeof PERSONAL_KEYS)[number]> & {
  rodSelected: Game['rod']['selected'];
  hat: string;
  outfit: Meta['outfit'];
  rodSkin: string;
  wardrobeEquipped: Meta['wardrobeEquipped'];
};

/** Üst düzey anahtarları birleştirir. Nesne alanları referansla paylaşılır; act sonrası splitGame çağrılmalı. */
export function composeGame(shared: Shared, personal: Personal): Game {
  const g = {} as Record<string, unknown>;
  for (const k of SHARED_KEYS) g[k] = shared[k];
  for (const k of PERSONAL_KEYS) g[k] = personal[k];
  g.rod = { ...shared.rod, selected: shared.rod.owned.includes(personal.rodSelected) ? personal.rodSelected : 'standart' };
  g.meta = {
    ...shared.meta,
    // Eski kayıtlarda (kozmetik öncesi) bu alanlar yok olabilir: parseSave tamamlar, burada çökmesin.
    hat: shared.meta.hats?.includes(personal.hat) ? personal.hat : shared.meta.hats?.[0] ?? '',
    outfit: personal.outfit,
    rodSkin: shared.meta.rodSkins?.includes(personal.rodSkin) ? personal.rodSkin : 'klasik',
    wardrobeEquipped: personal.wardrobeEquipped ?? freshPersonal().wardrobeEquipped,
  };
  return g as unknown as Game;
}

/** g'deki anahtarları shared ve personal nesnelerine geri yazar. */
export function splitGame(g: Game, shared: Shared, personal: Personal): void {
  const s = shared as unknown as Record<string, unknown>, p = personal as unknown as Record<string, unknown>;
  for (const k of SHARED_KEYS) s[k] = g[k];
  for (const k of PERSONAL_KEYS) p[k] = g[k];
  const { selected, ...rod } = g.rod;
  const { hat, outfit, rodSkin, wardrobeEquipped, ...meta } = g.meta;
  shared.rod = rod;
  shared.meta = meta;
  personal.rodSelected = selected;
  personal.hat = hat;
  personal.outfit = outfit;
  personal.rodSkin = rodSkin;
  personal.wardrobeEquipped = wardrobeEquipped;
}

export function freshPersonal(): Personal {
  return toParts(freshGame()).personal;
}

export function toParts(g: Game): { shared: Shared; personal: Personal } {
  const shared = {} as Shared, personal = {} as Personal;
  splitGame(g, shared, personal);
  return { shared, personal };
}

export function freshShared(): Shared {
  const g = freshGame();
  ensureContractOffers(g);
  return toParts(g).shared;
}

/** DB'den okunan JSON'ları oyunun kendi kayıt temizleyicisinden geçirir. */
export function loadShared(json: string): Shared {
  const raw = JSON.parse(json) as Shared;
  const g = parseSave(JSON.stringify(composeGame(raw, freshPersonal())));
  if (!g) throw new Error('dünya kaydı okunamadı');
  return toParts(g).shared;
}
export function loadPersonal(json: string | null, shared: Shared): Personal {
  if (!json) return freshPersonal();
  const raw = { ...freshPersonal(), ...(JSON.parse(json) as Partial<Personal>) };
  const g = parseSave(JSON.stringify(composeGame(shared, raw)));
  return g ? toParts(g).personal : freshPersonal();
}

/**
 * Elle düzenlenebilen kayıt kodu sunucuya yüklenmeden önce: tick döngülerini süren sayıları sınırlar.
 * Oyunda ulaşılabilen değerler bu sınırların çok altındadır.
 */
export function limitForServer(g: Game): Game {
  for (const cls of ['fisher', 'cleaner', 'porter', 'seller', 'worker'] as const) {
    const n = g.npc[cls] as unknown as Record<string, unknown>;
    for (const [k, v] of Object.entries(n)) if (typeof v === 'number') n[k] = Math.min(v, 100);
  }
  g.npc.idle = Math.min(g.npc.idle, 100);
  g.npc.fisher.assign = g.npc.fisher.assign.map((v) => Math.min(v, 100));
  g.boat.npcBoats = Math.min(g.boat.npcBoats, 100);
  g.acc = freshGame().acc; // yalnızca kesirli üretim biriktiricileri
  g.cl = g.cl.slice(0, 200);
  return g;
}
