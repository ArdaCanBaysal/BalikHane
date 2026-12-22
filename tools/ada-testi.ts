// Her adada: tekne iskelesinden tezgâha ve iç av iskelesine yürünüyor mu; yanaşma noktası suda ve açık denize bağlı mı.
import { ADALAR, ADA_PIERS, ADA_DOCKS, adaIzgara } from '../src/three/adalar';
import { groundH, isLand, pierAt, slopeAt } from '../src/three/layout';
const flood = (sx:number,sz:number,ok:(x:number,z:number)=>boolean,R:number,cx:number,cz:number)=>{const S=new Set<string>(),q=[[Math.round(sx),Math.round(sz)]];S.add(q[0].join());while(q.length){const [x,z]=q.pop()!;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=[x+a,z+b];if(S.has(n.join())||Math.hypot(n[0]-cx,n[1]-cz)>R||!ok(n[0],n[1]))continue;S.add(n.join());q.push(n);}}return S;};
const near=(S:Set<string>,x:number,z:number,r:number)=>{for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(S.has([Math.round(x)+i,Math.round(z)+j].join()))return true;return false;};
let bad=0; const c=(ok:boolean,m:string)=>{console.log((ok?'OK   ':'HATA ')+m);if(!ok)bad++;};
ADALAR.forEach((a,i)=>{const g=adaIzgara(a);console.log(a.name,'en yüksek',Math.max(...g).toFixed(1));
 const L=ADA_DOCKS[i].land,B=ADA_DOCKS[i].boat,w=flood(L.x,L.z,(x,z)=>!!pierAt(x,z)||(isLand(x,z)&&slopeAt(x,z)<0.85),130,a.x,a.z);
 c(!!pierAt(L.x,L.z),'iniş noktası iskelede'); c(near(w,a.x+a.tezgah[0],a.z+a.tezgah[1],1),'tezgâha yürünür'); console.log('   yürünen alan',w.size,'m²');
 { const p=ADA_PIERS[i];let ok=true;for(let t=0;t<6;t+=0.5){const x=p.x-p.dx*t,z=p.z-p.dz*t;if(!pierAt(x,z)&&!isLand(x,z))ok=false;}c(ok,'iskele karaya bağlı'); }
 ADA_PIERS.forEach((p)=>{if(Math.hypot(p.x-a.x,p.z-a.z)<120){c(near(w,p.x+p.dx*(p.len-1),p.z+p.dz*(p.len-1),1),p.name+' ucuna yürünür');c(groundH(p.x+p.dx*(p.len+3),p.z+p.dz*(p.len+3))<-1.2,p.name+' ucu suda');}});
 const s=flood(B.x,B.z,(x,z)=>[0,2,-2].every((o)=>groundH(x+o,z)<-1.5&&groundH(x,z+o)<-1.5)&&!pierAt(x,z,1.6),150,a.x,a.z);
 let out=false;for(const k of s){const [x,z]=k.split(',').map(Number);if(Math.hypot(x-a.x,z-a.z)>145){out=true;break;}} c(out,'tekne açık denizden yanaşır');});
console.log(bad ? `ADA TESTİ BAŞARISIZ: ${bad}` : 'ADA TESTİ GEÇTİ');
if (bad) process.exit(1);
