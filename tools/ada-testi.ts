// Her adada: tekne iskelesinden tezgâha ve iç av iskelesine yürünüyor mu; yanaşma noktası suda ve açık denize bağlı mı.
import { ADALAR, ADA_PIERS, ADA_DOCKS, adaIzgara } from '../src/three/adalar';
import { groundH, isLand, pierAt, slopeAt } from '../src/three/layout';
const flood = (sx:number,sz:number,ok:(x:number,z:number)=>boolean,R:number,cx:number,cz:number)=>{const S=new Set<string>(),q=[[Math.round(sx),Math.round(sz)]];S.add(q[0].join());while(q.length){const [x,z]=q.pop()!;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=[x+a,z+b];if(S.has(n.join())||Math.hypot(n[0]-cx,n[1]-cz)>R||!ok(n[0],n[1]))continue;S.add(n.join());q.push(n);}}return S;};
const near=(S:Set<string>,x:number,z:number,r:number)=>{for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(S.has([Math.round(x)+i,Math.round(z)+j].join()))return true;return false;};
let bad=0; const c=(ok:boolean,m:string)=>{console.log((ok?'OK   ':'HATA ')+m);if(!ok)bad++;};
ADALAR.forEach((a,i)=>{const g=adaIzgara(a);console.log(a.name,'en yüksek',Math.max(...g).toFixed(1));
 const L=ADA_DOCKS[i].land,B=ADA_DOCKS[i].boat,w=flood(L.x,L.z,(x,z)=>!!pierAt(x,z)||(isLand(x,z)&&slopeAt(x,z)<0.85),130,a.x,a.z);
 c(!!pierAt(L.x,L.z),'iniş noktası iskelede'); c(near(w,a.x+a.tezgah[0],a.z+a.tezgah[1],1),'tezgâha yürünür'); { const x=a.x+a.soyma[0],z=a.z+a.soyma[1]; c(near(w,x,z+1.25,1)&&slopeAt(x,z)<0.25&&Math.hypot(a.soyma[0]-a.tezgah[0],a.soyma[1]-a.tezgah[1])>4.5,'soyma tezgâhı düz yerde ve yürünür'); }
 console.log('   yürünen alan',w.size,'m²');
 { const p=ADA_PIERS[i];let ok=true;for(let t=0;t<6;t+=0.5){const x=p.x-p.dx*t,z=p.z-p.dz*t;if(!pierAt(x,z)&&!isLand(x,z))ok=false;}c(ok,'iskele karaya bağlı'); }
 ADA_PIERS.forEach((p)=>{if(Math.hypot(p.x-a.x,p.z-a.z)<120){c(near(w,p.x+p.dx*(p.len-1),p.z+p.dz*(p.len-1),1),p.name+' ucuna yürünür');c(groundH(p.x+p.dx*(p.len+3),p.z+p.dz*(p.len+3))<-1.2,p.name+' ucu suda');}});
 const s=flood(B.x,B.z,(x,z)=>[0,2,-2].every((o)=>groundH(x+o,z)<-1.5&&groundH(x,z+o)<-1.5)&&!pierAt(x,z,1.6),150,a.x,a.z);
 let out=false;for(const k of s){const [x,z]=k.split(',').map(Number);if(Math.hypot(x-a.x,z-a.z)>145){out=true;break;}} c(out,'tekne açık denizden yanaşır');});
// göç kilidi ve türler
import { FISH, REGIONS, regionOfLevel } from '../src/data/fish';
import { freshGame, freshMeta } from '../src/game/state';
import { regionUnlocked, buildMax, rodCost } from '../src/game/logic';
c(FISH.length === REGIONS.length * 10 && new Set(FISH.map((f) => f.id)).size === FISH.length && new Set(FISH.map((f) => f.name)).size === FISH.length, `${FISH.length} tür, ad ve kimlikler tekil`);
c(REGIONS.every((r) => regionOfLevel(r.min) === r.id && regionOfLevel(r.max) === r.id && FISH[r.max - 1].boss), 'her bölgenin seviyesi ve patronu yerinde');
{ const m = freshMeta(), g = freshGame(m); g.boat.hull = 4; const ac = () => [5, 6, 7].map((r) => +regionUnlocked(g, r)).join('');
  const s = [0, 1, 2, 3].map((n) => { m.migrations = n; return ac() + buildMax(g, 'oltaAtolyesi'); }).join(' '); c(s === '0004 1005 1106 1117', 'her göç sıradaki adayı ve atölye seviyesini açar: ' + s);
  g.boat.hull = 2; c(ac() === '000', 'tekne yetersizse ada kapalı'); let p = 0, ok = true; for (let l = 1; l < 80; l++) { g.rod.lvl = l; const q = rodCost(g); if (q <= p) ok = false; p = q; } c(ok, 'olta maliyeti her seviyede artar'); }
// ağ oyunu: balıkları kovalayan oyuncu kazanır, hiç dokunmayan genelde kaybeder
import { AgGame } from '../src/three/minigames/ag';
{ const oyna = (akilli: boolean, diff: number) => { let win = 0, top = 0; for (let k = 0; k < 300; k++) { const a = new AgGame({ diff, z: 0, reel: 20, line: 20, easy: 1, storm: 0, boss: false }) as any; let t = 0;
    while (!a.done && t < 20) { const h = a.b.filter((q: any) => !q.tut).sort((p: any, q: any) => (Math.abs(p.x - a.ax - a.ag / 2) - p.m * 0.4) - (Math.abs(q.x - a.ax - a.ag / 2) - q.m * 0.4))[0]; a.update(1 / 60, { held: akilli && h ? h.x > a.ax + a.ag / 2 + a.av * 0.25 : false, tap: false, dir: 0 }, () => {}); t += 1 / 60; } if (a.done === 'win') win++; top += a.adet; } return [win / 3, top / 300]; };
  const [w0, n0] = oyna(true, 0), [w5, n5] = oyna(true, 10), [wb, nb] = oyna(false, 0); console.log(`   ağ: iyi oyuncu %${w0.toFixed(0)} (${n0.toFixed(1)} balık), olta 10 seviye geride %${w5.toFixed(0)} (${n5.toFixed(1)}), dokunmayan %${wb.toFixed(0)} (${nb.toFixed(1)})`);
  c(w0 > 85 && w5 > 55 && n0 > 3.5 && n0 < 6.8 && nb < n0 - 1.5, 'ağ oyunu oynayana kazandırıyor'); }
console.log(bad ? `ADA TESTİ BAŞARISIZ: ${bad}` : 'ADA TESTİ GEÇTİ');
if (bad) process.exit(1);
