// Martı olayı ayarları. Etki yok: en düşük seviyeli 1 balık 45 sn ödünç alınır, süre dolarsa sessizce geri döner.
export const GULL = {
  every: [720, 1200] as const, // sn (12–20 dk), yalnız oyuncu aktif ve kasaya yakınken
  near: 20,                    // kasaya bu kadar yakınken tetiklenir
  recover: 45,                 // sn: balığı geri alma süresi
  scareR: 3.4,                 // E ile ürkütme mesafesi
  retry: 40,                   // koşullar uygun değilse yeniden deneme (sn)
};
