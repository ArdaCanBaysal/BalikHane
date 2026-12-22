// Çevrimiçi istemci mantığı: komutlar yerelde tahmin olarak uygulanır ve sunucuya gönderilir,
// gelen anlık görüntüler ortak/kişisel durumun üzerine yazar. DOM'a bağımlı değildir.
import { composeGame, toParts, type Personal, type Shared } from '../../server/split';
import { activeBait } from '../game/logic';
import type { Game } from '../game/state';

/** store.ts'in çevrimiçi modda devrettiği arayüz. */
export interface Remote {
  /** Komutu çalıştırır; apply yerel tahmindir. */
  run(g: Game, name: string, args: unknown[], apply: () => unknown): unknown;
  /** Yerel kayıt yerine çağrılır (yalnızca cihaza ait alanlar saklanabilir). */
  persist(g: Game): void;
}

/** onClick={A.komut} yazılırsa tıklama olayı argüman olarak gelir; sunucu fazla argümanlı komutu geri çevirir. */
const tikOlayi = (a: unknown) => typeof a === 'object' && a !== null && 'preventDefault' in a;
/** JSON ile gidemeyen argümanları sunucunun beklediği biçime çevirir. */
export function wireArgs(name: string, args: unknown[]): unknown[] {
  if (args.some(tikOlayi)) args = args.filter((a) => !tikOlayi(a));
  if (name === 'build') return [args[0]];
  if (name === 'transfer') return [args[0], args[1], args[2] ?? null, typeof args[3] === 'function' ? 'raw' : null];
  return args;
}

export function makeRemote(
  send: (name: string, args: unknown[]) => boolean,
  persist: (g: Game) => void = () => {},
): Remote {
  return {
    persist,
    run(g, name, args, apply) {
      // Göç bütün durumu değiştirir ve yalnızca sahibindir: tahmin edilmez, sonucu sunucudan gelir.
      if (name === 'migrate') { send(name, []); return null; }
      if (!send(name, wireArgs(name, args))) return name === 'consumeBait' ? activeBait(g) : false;
      return apply();
    },
  };
}

/**
 * Anlık görüntüyü g'ye uygular. Aynı tur içinde g yerinde güncellenir (World nesne kimliğini izler);
 * göç ya da kayıt yükleme olduysa yeni nesne döner, böylece World kendini sıfırlar. Ayarlar ve öğretici durumu cihazda kalır.
 */
export function applySnap(g: Game, shared: Shared, personal: Personal | undefined, reset = false): Game {
  const next = composeGame(shared, personal ?? toParts(g).personal);
  next.settings = g.settings;
  next.tutorialSeen = g.tutorialSeen;
  next.guideStep = g.guideStep;
  next.guideSeen = g.guideSeen;
  next.guideBase = g.guideBase;
  return reset || next.meta.migrations !== g.meta.migrations ? next : Object.assign(g, next);
}
