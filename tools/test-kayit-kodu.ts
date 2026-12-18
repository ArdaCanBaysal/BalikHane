// Kayıt kodu regresyon testi: npm run test:kayit
import { readFileSync } from 'node:fs';
import { decodeSave, encodeSave } from '../src/game/code';
import { parseSave } from '../src/game/parse';
import { exportSave, importSave, enterRemote, getG } from '../src/game/store';
import { freshGame } from '../src/game/state';
import { repair } from './kayit-kurtar';

let fail = 0;
const ok = (c: boolean, n: string) => { console.log(c ? '✓' : '✗', n); if (!c) fail++; };
// anahtar sırasından bağımsız karşılaştırma
const canon = (v: unknown) => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));
const b64 = (s: string) => btoa(s); // yalnız ASCII girdilerde

// null, çok büyük sayı ve Türkçe karakterli durum: gidiş-dönüş aynı kalmalı
const g = freshGame();
g.coins = 1e300; g.earned = Number.MAX_SAFE_INTEGER * 1000; g.boat.name = 'Çığırtkan Şüğ';
g.contract = null; g.event = null; g.gull = null; g.meta.trait = null;
const once = parseSave(JSON.stringify(g))!;
const code = encodeSave(once);
const back = decodeSave(code).game!;
ok(canon(back) === canon(once), 'gidiş-dönüş: null + büyük sayı + Türkçe aynı');
ok(!!decodeSave(`  ${code.replace(/.{60}/g, '$&\r\n')}\n `).game, 'boşluk ve satır sonlu kod açılır');
ok(new TextDecoder().decode(Uint8Array.from(atob(code), (c) => c.charCodeAt(0))) === JSON.stringify(once), 'kod = localStorage JSON\'unun base64 hali');

const nulls = { ...JSON.parse(JSON.stringify(once)), npc: null, meta: null, kova: null, coins: null, bilinmeyen: 1 };
ok(!!decodeSave(encodeSave(nulls)).game, 'null ve bilinmeyen alanlar kabul edilir');
ok(decodeSave(encodeSave({ ...once, v: 3 } as never)).game?.coins === 1e300, 'yeni sürüm (v:3) açılır');

const err = (t: string) => decodeSave(t).error ?? '';
ok(err('').startsWith('Kod boş'), 'boş');
ok(err('%%%').startsWith('base64'), 'base64 değil');
ok(err(b64('merhaba')).startsWith('JSON'), 'JSON değil');
ok(err(b64('{"a":1}')).startsWith('Alan eksik'), 'kayıt değil');

// gerçek örnek: 4095 karakterde kesilmiş arkadaş kaydı
const cut = readFileSync('tools/fixtures/kesik-kayit-kodu.txt', 'utf8');
ok(err(cut).startsWith('Kod eksik'), 'kesik kod sebebiyle reddedilir');
const saved = decodeSave(repair(cut) ?? '').game;
ok(saved?.coins === 1483396445.7415378 && saved.rod.lvl === 50 && saved.build.pazar === 9 && saved.meta.talents.start === 2, 'kurtarılan kod doğru durumu yükler');

// aynı kaydın tamamı (5296 karakter)
const full = decodeSave(readFileSync('tools/fixtures/tam-kayit-kodu.txt', 'utf8')).game;
ok(full?.coins === 1483396445.7415378 && full.rod.lvl === 50 && full.meta.hat === 'bere' && Object.keys(full.meta.log).length === 33, 'tam kod doğru durumu yükler');

// store üzerinden
ok(importSave(exportSave()) === null, 'oyunun kendi kodu yüklenir');
enterRemote({ run: () => null, persist: () => {} }, getG());
ok(!!importSave(exportSave())?.startsWith('Çevrimiçi'), 'çevrimiçi modda yerel yükleme yapılmaz');
process.exit(fail ? 1 : 0);
