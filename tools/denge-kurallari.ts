// DENGE KURALLARI. Bu dosya ürün kararıdır: özellik eklerken DEĞİŞTİRİLMEZ, gevşetilmez.
// Kural tutmuyorsa oyunun sayıları (src/data/balance.ts) düzeltilir.
import { COST, TALENTS } from '../src/data/balance';
import { pearlsForMigrate } from '../src/game/logic';
import { freshGame } from '../src/game/state';

export const KURAL = {
  /** Oyuncu hiçbir zaman bundan uzun süre hiçbir şey almadan kalmaz (sn). */
  azamiBosluk: 3600,
  /** Yeni yükseltme seviyeleri (Y2) eklenene kadar boşluk kuralı yalnız bu saate kadar zorunlu: bugünkü oyunda
   *  yaklaşık 20. saatten sonra her şey bittiği için sonrası zaten tutmuyor. Y2'den sonra bütün süre için zorunlu. */
  y2OncesiSaat: 15,
  /** Benzetim süresi (oyun saati). */
  saat: 100,
  /** Göç sonrası ikinci tur, hedef ilerlemeye ilk turdan en az bu kat hızlı ulaşır (en iyi zamanlamayla). */
  gocKazanci: 1.3,
  /** İlerleme karşılaştırmasının hedefi (denge-oyuncu.ts GOALS içinden). */
  gocHedefi: 0.8,
  /** Göçte kazanılan inci üst sınırları: [turdaki toplam kazanç, en fazla inci] */
  inciTavani: [[2.9e9, 50], [2.55e10, 100], [1e12, 200], [1e14, 300]] as [number, number][],
  /** Göç etmeyen oyuncu benzetim sonunda her şeyi bitirmiş olamaz (yeni seviyeler eklenince). */
  gocsuzTavan: 0.97,
};

/**
 * Bazı kurallar ilgili yol haritası görevi yapılınca kendiliğinden zorunlu olur (koddan anlaşılır).
 * O görevden önce yalnız "HEDEF" olarak yazdırılır.
 */
export function zorunlu() {
  const g = freshGame();
  g.earned = 1e10;
  return {
    inci: pearlsForMigrate(g) !== Math.floor(Math.sqrt(1e10) / 500), // Y1
    yeniSeviyeler: COST.tool.max > 15, // Y2
    gocYetenekleri: TALENTS.length > 7, // Y3
  };
}
