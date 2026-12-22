// Yetenek ağacı. Düğüm bir kez malzemeyle açılır (göçte açık kalır), ustalık puanıyla takılır (göçte bedelsiz yeniden dağıtılır).
// Malzeme basamağı düğümün önemini izler: sikke+odun < taş < taş+demir < demir+tuğla < tuğla+inci (yol ayrımı).
import type { Mats } from './balance';

export type DalId = 'olta' | 'bicak';
export interface Dugum {
  id: string; dal: DalId; name: string; icon: string; desc: string;
  /** Takmak için ustalık puanı. */
  puan: number;
  cost: Mats; pearls?: number;
  /** Açılmadan önce açık olması gerekenler. */
  req: string[];
  /** Yol ayrımı: ikisi birden takılamaz. */
  karsit?: string;
  /** Haritadaki yer (0–100, 0–60; aşağıdan yukarı büyür). */
  x: number; y: number;
}
export const AGAC: readonly Dugum[] = [
  { id: 'hizliAtis', dal: 'olta', name: 'Hızlı atış', icon: '🎯', desc: 'Balık %12 daha çabuk vurur.', puan: 3, cost: { coins: 2000, wood: 20 }, req: [], x: 36, y: 48 },
  { id: 'sezgi', dal: 'olta', name: 'Sezgi', icon: '👁️', desc: 'Balık vurduğu anda türünü ve boyunu görürsün.', puan: 4, cost: { coins: 25000, wood: 60, stone: 40 }, req: ['hizliAtis'], x: 40, y: 34 },
  { id: 'nefes', dal: 'olta', name: 'Nefes', icon: '🌬️', desc: 'Balık tam kaçarken bir kez toparlanırsın; her avda bir hak.', puan: 8, cost: { coins: 400000, stone: 120, iron: 40 }, req: ['hizliAtis'], x: 23, y: 37 },
  { id: 'ciftKanca', dal: 'olta', name: 'Çift kanca', icon: '🪝', desc: 'Her avda %12 ihtimalle aynı türden ikinci bir balık gelir.', puan: 12, cost: { coins: 5e6, iron: 120, tugla: 30 }, req: ['sezgi', 'nefes'], x: 30, y: 21 },
  { id: 'sabirli', dal: 'olta', name: 'Sabırlı', icon: '🐋', desc: 'Yol ayrımı: balık %35 geç vurur, iri ve dev balık ihtimali %80 artar.', puan: 15, cost: { coins: 2e7, tugla: 60 }, pearls: 5, req: ['ciftKanca'], karsit: 'seri', x: 17, y: 9 },
  { id: 'seri', dal: 'olta', name: 'Seri', icon: '⚡', desc: 'Yol ayrımı: balık %40 erken vurur, iri ve dev balık ihtimali %40 azalır.', puan: 15, cost: { coins: 2e7, tugla: 60 }, pearls: 5, req: ['ciftKanca'], karsit: 'sabirli', x: 42, y: 9 },
  { id: 'ritim', dal: 'bicak', name: 'Ritim', icon: '🥁', desc: 'Kombo daha geç düşer: vuruşlar arasında %35 daha çok zamanın olur.', puan: 3, cost: { coins: 2000, wood: 20 }, req: [], x: 64, y: 48 },
  { id: 'keskinGoz', dal: 'bicak', name: 'Keskin göz', icon: '✨', desc: 'Altın nokta %50 daha sık çıkar (Kritik tık gerekir).', puan: 4, cost: { coins: 25000, wood: 60, stone: 40 }, req: ['ritim'], x: 60, y: 34 },
  { id: 'zincir', dal: 'bicak', name: 'Zincir', icon: '⛓️', desc: 'Komboyu kaçırınca sıfırlanmaz, yarıya iner.', puan: 8, cost: { coins: 400000, stone: 120, iron: 40 }, req: ['ritim'], x: 77, y: 37 },
  { id: 'altinEl', dal: 'bicak', name: 'Altın el', icon: '🖐️', desc: 'Elle soyduğun balıktan sonraki, %25 soyulmuş başlar.', puan: 12, cost: { coins: 5e6, iron: 120, tugla: 30 }, req: ['keskinGoz', 'zincir'], x: 70, y: 21 },
  { id: 'ustaIsi', dal: 'bicak', name: 'Usta işi', icon: '🔪', desc: 'Yol ayrımı: elle soyduğun her iki balıktan biri kendiliğinden özenli sayılır.', puan: 15, cost: { coins: 2e7, tugla: 60 }, pearls: 5, req: ['altinEl'], karsit: 'tezgahSefi', x: 58, y: 9 },
  { id: 'tezgahSefi', dal: 'bicak', name: 'Tezgâh şefi', icon: '👨‍🍳', desc: 'Yol ayrımı: soyucuların %35 hızlanır.', puan: 15, cost: { coins: 2e7, tugla: 60 }, pearls: 5, req: ['altinEl'], karsit: 'ustaIsi', x: 83, y: 9 },
];
export const AGAC_BY_ID: Record<string, Dugum> = Object.fromEntries(AGAC.map((d) => [d.id, d]));
/** acik: malzemeyle açılanlar · takili: puanla etkin olanlar · bedava: bedelsiz yeniden dağıtma hakkı (göçten sonra). */
export interface AgacDurum { acik: Record<string, true>; takili: Record<string, true>; bedava: boolean }
