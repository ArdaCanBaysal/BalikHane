// 5 bölge × 10 seviye = 50 tür. Sıra = seviye. Her bölgenin son türü bölge patronudur.
// shape: 3D modelin gövde tipi. behavior: çekme karakteri (hangi mini oyunun geleceğini belirler).
export type FishShape = 'ince' | 'klasik' | 'yuvarlak' | 'yassi' | 'uzun' | 'iri' | 'yilan' | 'ahtapot' | 'kalamar';
/** titrek: takip çubuğu · agir: gerilim ibresi · duzenli: ritim halkası · hamle: yön hamlesi · direncli: koşu ve çekiş */
export type Behavior = 'titrek' | 'agir' | 'duzenli' | 'hamle' | 'direncli';

export interface FishDef {
  level: number;
  id: string;
  name: string;
  shape: FishShape;
  hue: number;
  behavior: Behavior;
  boss: boolean;
}

export interface RegionDef { id: number; name: string; min: number; max: number; unlock: string }
export const REGIONS: RegionDef[] = [
  { id: 0, name: 'İskele', min: 1, max: 10, unlock: 'Başlangıç' },
  { id: 1, name: 'Göl', min: 11, max: 20, unlock: 'Olta 9 + İskele patronu' },
  { id: 2, name: 'Kayalık Koy', min: 21, max: 30, unlock: 'Olta 19 + Göl patronu' },
  { id: 3, name: 'Açık Deniz', min: 31, max: 40, unlock: 'Tersane ve tekne' },
  { id: 4, name: 'Derin Çukur', min: 41, max: 50, unlock: 'Tekne gövdesi 3. kademe' },
];

const RAW: [string, string, FishShape, number, Behavior][] = [
  // 1. İskele
  ['hamsi', 'Hamsi', 'ince', 205, 'titrek'],
  ['caca', 'Çaça', 'ince', 190, 'titrek'],
  ['gumus', 'Gümüş', 'ince', 180, 'duzenli'],
  ['istavrit', 'İstavrit', 'klasik', 200, 'titrek'],
  ['sardalya', 'Sardalya', 'ince', 215, 'duzenli'],
  ['izmarit', 'İzmarit', 'klasik', 30, 'agir'],
  ['mezgit', 'Mezgit', 'klasik', 60, 'direncli'],
  ['barbun', 'Barbun', 'klasik', 5, 'hamle'],
  ['kefal', 'Kefal', 'klasik', 220, 'direncli'],
  ['zargana', 'Koca Zargana', 'uzun', 170, 'hamle'],
  // 2. Göl
  ['incikefali', 'İnci Kefali', 'ince', 195, 'titrek'],
  ['kizilkanat', 'Kızılkanat', 'yuvarlak', 20, 'duzenli'],
  ['tatlisulevregi', 'Tatlısu Levreği', 'klasik', 90, 'hamle'],
  ['kadife', 'Kadife', 'yuvarlak', 110, 'agir'],
  ['sazan', 'Sazan', 'iri', 45, 'direncli'],
  ['alabalik', 'Alabalık', 'klasik', 330, 'titrek'],
  ['sudak', 'Sudak', 'klasik', 150, 'hamle'],
  ['turna', 'Turna', 'uzun', 100, 'direncli'],
  ['yilanbaligi', 'Yılan Balığı', 'yilan', 70, 'duzenli'],
  ['yayin', 'Ulu Yayın', 'iri', 260, 'agir'],
  // 3. Kayalık Koy
  ['kupes', 'Kupes', 'yuvarlak', 50, 'titrek'],
  ['sarpa', 'Sarpa', 'yuvarlak', 55, 'direncli'],
  ['karagoz', 'Karagöz', 'yuvarlak', 240, 'titrek'],
  ['cipura', 'Çipura', 'yuvarlak', 48, 'duzenli'],
  ['levrek', 'Levrek', 'klasik', 210, 'hamle'],
  ['iskorpit', 'İskorpit', 'yuvarlak', 8, 'agir'],
  ['mercan', 'Mercan', 'yuvarlak', 345, 'duzenli'],
  ['sinarit', 'Sinarit', 'yuvarlak', 320, 'direncli'],
  ['muren', 'Müren', 'yilan', 40, 'hamle'],
  ['ahtapot', 'Koy Ahtapotu', 'ahtapot', 350, 'agir'],
  // 4. Açık Deniz
  ['uskumru', 'Uskumru', 'klasik', 150, 'titrek'],
  ['palamut', 'Palamut', 'klasik', 225, 'titrek'],
  ['lufer', 'Lüfer', 'klasik', 195, 'hamle'],
  ['torik', 'Torik', 'klasik', 230, 'agir'],
  ['akya', 'Akya', 'klasik', 185, 'direncli'],
  ['lambuka', 'Lambuka', 'uzun', 75, 'duzenli'],
  ['yelken', 'Yelken Balığı', 'uzun', 200, 'hamle'],
  ['kilic', 'Kılıç Balığı', 'uzun', 235, 'hamle'],
  ['marlin', 'Mavi Marlin', 'uzun', 212, 'agir'],
  ['orkinos', 'Dev Orkinos', 'iri', 222, 'direncli'],
  // 5. Derin Çukur
  ['kalkan', 'Kalkan', 'yassi', 95, 'agir'],
  ['vatoz', 'Vatoz', 'yassi', 270, 'duzenli'],
  ['mersin', 'Mersin Balığı', 'uzun', 285, 'direncli'],
  ['fener', 'Fener Balığı', 'iri', 20, 'duzenli'],
  ['kilkuyruk', 'Kılkuyruk', 'yilan', 190, 'titrek'],
  ['camgoz', 'Camgöz', 'iri', 300, 'direncli'],
  ['aybaligi', 'Ay Balığı', 'iri', 310, 'agir'],
  ['engerek', 'Engerek Balığı', 'yilan', 280, 'hamle'],
  ['kurek', 'Kürek Balığı', 'yilan', 0, 'duzenli'],
  ['devkalamar', 'Dev Kalamar', 'kalamar', 355, 'agir'],
];

export const FISH: FishDef[] = RAW.map(([id, name, shape, hue, behavior], i) => ({ level: i + 1, id, name, shape, hue, behavior, boss: (i + 1) % 10 === 0 }));
export const fishByLevel = (level: number): FishDef => FISH[Math.max(1, Math.min(FISH.length, level)) - 1];
export const regionOfLevel = (level: number) => Math.min(4, Math.floor((level - 1) / 10));
