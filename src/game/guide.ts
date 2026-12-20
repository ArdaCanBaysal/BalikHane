import { foremanWorkerCount } from './foreman';
import type { Game } from './state';

export interface GuideStep {
  title: string;
  text: string;
  done: (g: Game, mode: string, prompt: string, base: Game['guideBase']) => boolean;
}

export function currentGuideBase(g: Game): Game['guideBase'] {
  return {
    caught: g.stats.caught,
    cleaned: g.stats.cleaned,
    sold: g.stats.sold,
    rod: g.rod.lvl,
    wood: g.mats.wood,
    buildings: Object.values(g.build).reduce((sum, level) => sum + level, 0),
    villagers: g.npc.fisher.n + g.npc.cleaner.n + g.npc.porter.n + g.npc.seller.n + g.npc.worker.n,
  };
}

export const GUIDE_STEPS: GuideStep[] = [
  { title: '1 · Yürü', text: 'Güney iskelesine doğru yürü; oltanı atacağın yeri bul.', done: (_g, _mode, prompt) => prompt.includes('[E] Olta at') },
  { title: '2 · Olta at', text: 'İskele ucunda E ile oltanı at.', done: (_g, mode) => mode === 'fishing' },
  { title: '3 · Balığı çek', text: 'Şamandıra batınca tıkla ve mini oyunu tamamlayarak balığı çek.', done: (g, _mode, _prompt, base) => g.stats.caught > base.caught },
  { title: '4 · Soy', text: 'Balıkhanedeki tezgahta bir balık soy.', done: (g, _mode, _prompt, base) => g.stats.cleaned > base.cleaned },
  { title: '5 · Sat', text: 'Pazarda kovandaki balığı sat.', done: (g, _mode, _prompt, base) => g.stats.sold > base.sold },
  { title: '6 · Oltanı yükselt', text: 'Yönetim panelinde Olta sekmesinden oltanı geliştir.', done: (g, _mode, _prompt, base) => g.rod.lvl > base.rod },
  { title: '7 · Odun topla', text: 'Bir ağaca yaklaş ve E ile toplama kipine gir; dört noktaya tıkla.', done: (g, _mode, _prompt, base) => g.mats.wood > base.wood },
  { title: '8 · İlk binanı kur', text: 'Yönetim panelindeki Köy sekmesinden ilk binanı kur.', done: (g, _mode, _prompt, base) => Object.values(g.build).reduce((sum, level) => sum + level, 0) > base.buildings },
  { title: '9 · İlk köylünü işe al', text: 'Köylüler sekmesinden ilk köylünü işe al.', done: (g, _mode, _prompt, base) => currentGuideBase(g).villagers > base.villagers },
];

export interface GuideIntro { id: string; title: string; text: string; unlocked: boolean }

export function guideIntros(g: Game, storm: boolean, prompt: string): GuideIntro[] {
  const intros: GuideIntro[] = [
    { id: 'tezgah', title: 'Balık tezgâhı', text: 'Tezgahta çiğ balığı soyup satış değerini artırabilirsin.', unlocked: g.benches > 0 },
    ...([
      ['kulube', 'Kulübe', 'Köyündeki köylü kapasitesini artırır.'],
      ['balikhane', 'Balıkhane', 'Balık tezgâhlarını ve köyün balık işleme alanını açar.'],
      ['oltaAtolyesi', 'Olta Atölyesi', 'Oltanı daha yüksek seviyelere yükseltmeni sağlar.'],
      ['bicakci', 'Bıçakçı', 'Balık soyma bıçağını geliştirmeni sağlar.'],
      ['oduncuKampi', 'Oduncu Kampı', 'Odun işçilerini görevlendirip odun üretmeni sağlar.'],
      ['tasOcagi', 'Taş Ocağı', 'Taşçıları ve tuğla fırınını çalıştırır.'],
      ['pazar', 'Pazar', 'Balık satıp inşaat malzemesi alabileceğin yerdir.'],
      ['lonca', 'Lonca', 'Siparişleri ve kontratları açar.'],
      ['rayAtolyesi', 'Ray Atölyesi', 'Ray hatlarını kurup istasyonlar arasında balık taşımanı sağlar.'],
      ['tersane', 'Tersane', 'Tekne alıp açık deniz bölgelerine gitmeni sağlar.'],
      ['denizFeneri', 'Deniz Feneri', 'Deniz fenerini ve onun balıkçılık geliştirmelerini açar.'],
    ] as const).map(([id, title, text]) => ({
      id: `bina-${id}`, title, text,
      unlocked: g.build[id] > 0,
    })),
    ...([
      ['fisher', 'Balıkçı', 'Köylü balıkçılar oltayla balık tutup kasalara taşır.'],
      ['cleaner', 'Soyucu', 'Soyucular balıkları tezgahta otomatik olarak temizler.'],
      ['porter', 'Hamal', 'Hamal balıkları istasyonlar ve kasalar arasında taşır.'],
      ['seller', 'Satıcı', 'Satıcılar pazardaki balıkları otomatik olarak satar.'],
      ['worker', 'İşçi', 'İşçiler odun, taş, demir veya tuğla üretir.'],
    ] as const).map(([id, title, text]) => ({
      id: `koylu-${id}`, title: `${title} köylüsü`, text,
      unlocked: g.npc[id].n > 0,
    })),
    { id: 'ustabasi', title: 'Ustabaşı', text: 'Aktif çalışırken ilgili köylüler %40 hızlanır; iş bitince etki 10 saniye sürer.', unlocked: g.workerAssist.left > 0 && g.workerAssist.kind !== null && foremanWorkerCount(g, g.workerAssist.kind) > 0 },
    { id: 'yem', title: 'Yem', text: 'Yem seçerek balıkçılıkta farklı ek gelir ve etkiler kazanabilirsin.', unlocked: g.bait.selected !== 'yemsiz' },
    { id: 'tekne', title: 'Tekne', text: 'Tekneyle uzak balıkçılık bölgelerine ulaşabilirsin.', unlocked: g.boat.hull > 0 },
    { id: 'ray', title: 'Ray', text: 'Ray hattı, balıkları köyün istasyonları arasında taşır.', unlocked: g.rail.lines.some(Boolean) },
    { id: 'makine', title: 'Makine', text: 'Makineler balıkları otomatik olarak soyabilir.', unlocked: g.rail.machines > 0 },
    { id: 'siparis', title: 'Sipariş', text: 'Sipariş panosunda istenen balıkları teslim ederek ödül kazan.', unlocked: g.orders.length > 0 },
    { id: 'kontrat', title: 'Kontrat', text: 'Kontrat hedeflerini tamamlayıp ek ödüller kazan.', unlocked: g.contract !== null },
    { id: 'muze', title: 'Müze', text: 'Balık bağışlayarak koleksiyonunu tamamla.', unlocked: g.build.muze > 0 || g.meta.museum.length > 0 },
    { id: 'goc', title: 'Göç', text: 'Göçle yeni bir tura başla ve kalıcı inci yeteneklerini koru.', unlocked: g.meta.migrations > 0 },
    { id: 'firtina', title: 'Fırtına', text: 'Fırtınada iskeleye dönerek tekneni ve avını güvene al.', unlocked: storm },
    { id: 'altin-agac', title: 'Altın ağaç', text: 'Altın ağaç ve kayalardan normalden daha fazla odun veya taş toplayabilirsin.', unlocked: prompt.startsWith('✨ Altın ') },
  ];
  return intros;
}
