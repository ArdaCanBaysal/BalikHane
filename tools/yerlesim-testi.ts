// Yerleşim doğrulaması: ray/yol ayrımı, kıyı payı, bina payı, yol grafı bağlantısı.
// Çalıştır: npm run -s yerlesim   (başka bir layout dosyası için: LAYOUT=/yol/layout.ts npm run -s yerlesim)
// KESİN KURAL: hiçbir ray hiçbir yola değmez; yol merkez çizgisine uzaklık >= yol yarı genişliği + RAIL_GAP.
const RAIL_GAP = 1.2; // ray yarı ölçüsü + pay
const COAST_ROAD = 1.5; // yol/ray merkezinin kıyıya en az payı
const COAST_SLOT = 6; // bina/tezgâh/makine kıyı payı (bina yarıçapı ayrıca düşülür)

type Seg = { id: string; a: [number, number]; b: [number, number]; w: number };
type Zone = { id: string; kind: 'rect' | 'circle'; x: number; z: number; hx: number; hz: number };
type P2 = [number, number];

async function main() {
  const L: any = await import(process.env.LAYOUT ?? '../src/three/layout');
  const roads: Seg[] = L.ROADS.map((r: any) => ({ id: r[0], a: [r[1], r[2]], b: [r[3], r[4]], w: r[5] }));
  const sb = L.SPOT.balikhane, SH = L.SHED ?? { hx: 10.4, hz: 5.6 };
  const zones: Zone[] = L.PLAZAS ?? [
    { id: 'balikhane-zemin', kind: 'rect', x: sb.x, z: sb.z, hx: 9.5, hz: 4.6 },
    { id: 'pazar-zemin', kind: 'circle', x: 14, z: 30, hx: 3.8, hz: 3.8 },
  ];
  const crateOf = (p: any): P2 => L.pierCrate ? ((c: any) => [c.x, c.z] as P2)(L.pierCrate(p)) : [p.x - p.dz * 2.6 - p.dx * 2.2, p.z + p.dx * 2.6 - p.dz * 2.2];

  const segD = (x: number, z: number, a: P2, b: P2) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
  };
  const rectD = (x: number, z: number, x0: number, x1: number, z0: number, z1: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
  const zoneD = (x: number, z: number, q: Zone) => q.kind === 'rect' ? rectD(x, z, q.x - q.hx, q.x + q.hx, q.z - q.hz, q.z + q.hz) : Math.hypot(x - q.x, z - q.z) - q.hx;
  const samples = (pts: P2[], step = 0.2): { x: number; z: number; end: boolean; tx: number; tz: number }[] => {
    const out: { x: number; z: number; end: boolean; tx: number; tz: number }[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), n = Math.max(1, Math.ceil(l / step));
      for (let j = 0; j < n; j++) out.push({ x: pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * j) / n, z: pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * j) / n, end: i === 0 && j === 0, tx: (pts[i + 1][0] - pts[i][0]) / (l || 1), tz: (pts[i + 1][1] - pts[i][1]) / (l || 1) });
    }
    const q = pts[pts.length - 1], lt = out[out.length - 1]; out.push({ x: q[0], z: q[1], end: true, tx: lt.tx, tz: lt.tz });
    return out;
  };
  const coast = (x: number, z: number) => Math.min(L.islandR(Math.atan2(z, x)) - Math.hypot(x, z), Math.hypot(x - L.LAKE.x, z - L.LAKE.z) - L.LAKE.r, L.coveD ? L.coveD(x, z) : Math.hypot(x - L.COVE.x, z - L.COVE.z) - L.COVE.r);

  const rails: [string, P2[]][] = [...L.RAIL_PATHS.map((r: P2[], i: number) => ['R' + i, r] as [string, P2[]]), ['MARKET', L.MARKET_PATH]];
  const railS = rails.map(([, r]) => samples(r));
  let fails = 0;
  const bad = (what: string, msg: string) => { fails++; console.log(`  FAIL ${what}: ${msg}`); };
  const head = (s: string) => console.log(`\n== ${s}`);

  // 1. Ray / yol: değme ve yakınlık
  head('1. ray-yol ayrımı (merkez çizgisi uzaklığı >= yol yarı genişliği + ' + RAIL_GAP + ')');
  let touch = 0, tooClose = 0, minGap = 99;
  rails.forEach(([rn], i) => {
    for (const road of roads) {
      let g = 99, hit = false;
      for (const p of railS[i]) { const d = segD(p.x, p.z, road.a, road.b) - road.w / 2; if (d < g) g = d; if (d <= 0) hit = true; }
      minGap = Math.min(minGap, g);
      if (hit) { touch++; bad('kesişim', `${rn} x ${road.id} (boşluk ${g.toFixed(2)})`); } else if (g < RAIL_GAP) { tooClose++; bad('çok yakın', `${rn} - ${road.id} boşluk ${g.toFixed(2)} < ${RAIL_GAP}`); }
    }
    for (const z of zones) {
      let g = 99; for (const p of railS[i]) g = Math.min(g, zoneD(p.x, p.z, z));
      minGap = Math.min(minGap, g);
      if (g < RAIL_GAP) bad('zemin', `${rn} - ${z.id} boşluk ${g.toFixed(2)}`);
    }
  });
  console.log(`  ray-yol kesişimi: ${touch}, çok yakın çift: ${tooClose}, en küçük boşluk: ${minGap.toFixed(2)}`);

  // 2. Bina payı
  head('2. bina/kulübe payı');
  const circ: { n: string; x: number; z: number; r: number; rd: number }[] = Object.entries<any>(L.SLOTS).filter(([, s]) => s.r > 0).map(([k, s]) => ({ n: k, x: s.x, z: s.z, r: s.r, rd: L.DOOR_R?.[k] ?? s.r }));
  const HUT = L.HUT ?? { hx: 2.3, hz: 1.5 }; // en büyük seviye taban alanı yarı ölçüleri
  const hutD = (x: number, z: number, s: any) => rectD(x, z, s.x - HUT.hx, s.x + HUT.hx, s.z - HUT.hz, s.z + HUT.hz);
  const shedD = (x: number, z: number) => rectD(x, z, sb.x - SH.hx, sb.x + SH.hx, sb.z - SH.hz, sb.z + SH.hz);
  rails.forEach(([rn], i) => {
    let g = 99, gn = '';
    for (const p of railS[i]) for (const c of circ) { const d = Math.hypot(p.x - c.x, p.z - c.z) - c.rd; if (d < g) { g = d; gn = c.n; } }
    if (g < 1) bad('bina', `${rn} - ${gn} boşluk ${g.toFixed(2)} < 1`);
    g = 99; gn = '';
    for (const p of railS[i]) L.KULUBE_SLOTS.forEach((s: any, k: number) => { const d = hutD(p.x, p.z, s); if (d < g) { g = d; gn = 'kulube' + k; } });
    if (g < 1) bad('kulübe', `${rn} - ${gn} boşluk ${g.toFixed(2)} < 1`);
    g = 99; for (const p of railS[i]) g = Math.min(g, shedD(p.x, p.z));
    if (g < 0.2) bad('balıkhane', `${rn} balıkhane gövdesine ${g.toFixed(2)}`);
    g = 99; for (const p of railS[i]) for (const b of L.BENCHES) g = Math.min(g, rectD(p.x, p.z, b.x - 1.2, b.x + 1.2, b.z - 0.5, b.z + 0.5));
    if (g < 1) bad('tezgâh', `${rn} tezgâha ${g.toFixed(2)}`);
  });
  for (const road of roads) for (const p of samples([road.a, road.b])) {
    // binanın kendi yolu (bu dairede biten) ön cepheye kadar girer: gövde yarı derinliği 2 m, oduncu kampı açık sundurma
    for (const c of circ) { const own = Math.hypot(road.b[0] - c.x, road.b[1] - c.z) < c.rd + 0.5, d = Math.hypot(p.x - c.x, p.z - c.z) - (own ? Math.min(c.rd - 0.6, c.n === 'oduncuKampi' ? 1.5 : 2.2) : c.rd); if (d < (own ? 0 : -0.6)) { bad('yol-bina', `${road.id} ${c.n} içinden geçiyor (${d.toFixed(2)})`); break; } }
    L.KULUBE_SLOTS.forEach((s: any, k: number) => { if (hutD(p.x, p.z, s) < -0.1) { bad('yol-kulübe', `${road.id} kulube${k} içinden geçiyor`); } });
    if (rectD(p.x, p.z, sb.x - SH.hx + 0.5, sb.x + SH.hx - 0.5, sb.z - SH.hz + 0.5, sb.z + SH.hz - 0.5) === 0) { bad('yol-balıkhane', `${road.id} balıkhane gövdesinden geçiyor`); break; }
  }
  // yollar binanın kapısına kadar gelir
  const roadGap = (x: number, z: number) => Math.min(...roads.map((r) => segD(x, z, r.a, r.b) - r.w / 2), ...zones.map((q) => zoneD(x, z, q)));
  for (const c of circ) { const g = roadGap(c.x, c.z) - c.rd; if (g > 0.9) bad('kapı', `${c.n} kapısına yol ulaşmıyor (boşluk ${g.toFixed(2)})`); }
  L.KULUBE_SLOTS.forEach((s: any, k: number) => { const g = roadGap(s.x, s.z + HUT.hz); if (g > 0.9) bad('kapı', `kulube${k} kapısına yol ulaşmıyor (${g.toFixed(2)})`); });
  for (let i = 0; i < circ.length; i++) for (let j = i + 1; j < circ.length; j++) { const d = Math.hypot(circ[i].x - circ[j].x, circ[i].z - circ[j].z) - circ[i].r - circ[j].r; if (d < 1.5) bad('bina-bina', `${circ[i].n} - ${circ[j].n} boşluk ${d.toFixed(2)}`); }
  for (const c of circ) L.KULUBE_SLOTS.forEach((s: any, k: number) => { const d = hutD(c.x, c.z, s) - c.r; if (d < 1.5) bad('bina-kulübe', `${c.n} - kulube${k} ${d.toFixed(2)}`); });
  for (let i = 0; i < L.KULUBE_SLOTS.length; i++) for (let j = i + 1; j < L.KULUBE_SLOTS.length; j++) {
    const a = L.KULUBE_SLOTS[i], b = L.KULUBE_SLOTS[j], gx = Math.abs(a.x - b.x) - 2 * HUT.hx, gz = Math.abs(a.z - b.z) - 2 * HUT.hz;
    if (Math.max(gx, gz) < 1.5) bad('kulübe-kulübe', `kulube${i} - kulube${j} boşluk ${Math.max(gx, gz).toFixed(2)} < 1.5`);
  }
  { // pazar rayı sonu satıcı yerine yakın
    const mp = L.MARKET_PATH, e = mp[mp.length - 1], sp = L.SELLER_SPOT ?? { x: L.SLOTS.pazar.x + 1.2, z: L.SLOTS.pazar.z };
    const d = Math.hypot(e[0] - sp.x, e[1] - sp.z);
    if (d > 2.5) bad('pazar-ray', `pazar rayının sonu satıcı yerine ${d.toFixed(2)} > 2.5`); else console.log(`  pazar rayı sonu satıcıya ${d.toFixed(2)}`);
    if (L.MARKET_CRATE && railS[rails.length - 1].some((q) => Math.hypot(q.x - L.MARKET_CRATE.x, q.z - L.MARKET_CRATE.z) < 0.9)) bad('kasa', 'teslim kasası rayın üstünde');
  }
  console.log('  bitti');

  // 3. Karada mı, kıyı payı
  head('3. kara ve kıyı payı');
  const land = (n: string, x: number, z: number, margin: number, r = 0) => {
    if (!L.isLand(x, z)) return bad('kara', `${n} (${x.toFixed(1)},${z.toFixed(1)}) suda`);
    const c = coast(x, z) - r;
    if (c < margin) bad('kıyı', `${n} (${x.toFixed(1)},${z.toFixed(1)}) kıyı payı ${c.toFixed(1)} < ${margin}`);
  };
  for (const c of circ) { const sea = c.n === 'tersane' || c.n === 'denizFeneri'; land(c.n, c.x, c.z, sea ? -1.4 : COAST_SLOT, sea ? 0 : c.r); } // tersane/fener kıyıda (denize bakar)
  L.KULUBE_SLOTS.forEach((s: any, k: number) => land('kulube' + k, s.x, s.z, COAST_SLOT, 2.5));
  L.BENCHES.forEach((s: any, k: number) => land('tezgah' + k, s.x, s.z, COAST_SLOT));
  L.MACHINE_SLOTS.forEach((s: any, k: number) => land('makine' + k, s.x, s.z, COAST_SLOT));
  land('sıralayıcı', L.SORTER_SLOT.x, L.SORTER_SLOT.z, COAST_SLOT);
  land('balıkhane', sb.x, sb.z, COAST_SLOT, Math.max(SH.hx, SH.hz) * 0.6);
  for (const k of ['pano', 'dolap', 'spawn']) land(k, L.SPOT[k].x, L.SPOT[k].z, COAST_SLOT);
  for (const k of ['koru', 'taslik']) land(k, L.SPOT[k].x, L.SPOT[k].z, 3, L.SPOT[k].r);
  rails.forEach(([rn], i) => { for (const p of railS[i]) { if (L.ravineD(p.x, p.z) < 2.5 || L.railY(p.x, p.z) - L.groundH(p.x, p.z) > 0.4) continue; /* köprü/estakat */ if (!L.isLand(p.x, p.z) || coast(p.x, p.z) < COAST_ROAD) { bad('ray-kıyı', `${rn} (${p.x.toFixed(1)},${p.z.toFixed(1)}) kıyı payı ${coast(p.x, p.z).toFixed(1)}`); break; } } });
  for (const road of roads) for (const p of samples([road.a, road.b], 0.5)) { if (!L.isLand(p.x, p.z) || coast(p.x, p.z) < COAST_ROAD) { bad('yol-kıyı', `${road.id} (${p.x.toFixed(1)},${p.z.toFixed(1)}) kıyı payı ${coast(p.x, p.z).toFixed(1)}`); break; } }
  for (const p of L.PIERS) {
    const ex = p.x + p.dx * p.len, ez = p.z + p.dz * p.len;
    if (!L.isLand(p.x, p.z)) bad('iskele', `${p.name} başı suda`);
    if (L.isLand(ex, ez)) bad('iskele', `${p.name} ucu karada`);
    const c = crateOf(p); land('kasa ' + p.name, c[0], c[1], 2);
  }
  { const b = L.SPOT.boat; if (L.isLand(b.x, b.z)) bad('tekne', 'tekne yeri karada'); }

  // 4. Raylar arası paralel yakınlık
  head('4. ray-ray paralel aralık (>= 2)');
  rails.forEach(([rn], i) => {
    for (let j = 0; j < rails.length; j++) {
      if (j === i) continue;
      let par = 99;
      for (const p of railS[i]) {
        let md = 99, bk = 0;
        for (let k = 0; k < rails[j][1].length - 1; k++) { const d = segD(p.x, p.z, rails[j][1][k], rails[j][1][k + 1]); if (d < md) { md = d; bk = k; } }
        const q = rails[j][1], ql = Math.hypot(q[bk + 1][0] - q[bk][0], q[bk + 1][1] - q[bk][1]) || 1;
        const par2 = Math.abs(p.tx * (q[bk + 1][1] - q[bk][1]) / ql - p.tz * (q[bk + 1][0] - q[bk][0]) / ql) < 0.34;
        if (md > 0.5 && md < 2 && par2) par = Math.min(par, md);
      }
      if (par < 2) bad('paralel', `${rn} - ${rails[j][0]} ${par.toFixed(2)}`);
    }
  });
  // iskele güvertesi: ray yalnız başlangıç noktasında (kasa yanında) yaklaşabilir
  rails.forEach(([rn], i) => {
    for (const p of L.PIERS) {
      const hw = p.halfW + 0.4, tl = -1.5;
      const inDeck = (x: number, z: number) => { const rx = x - p.x, rz = z - p.z, t = rx * p.dx + rz * p.dz, s = Math.abs(rx * -p.dz + rz * p.dx); return t > tl && t < p.len && s < hw; };
      for (const q of railS[i]) if (inDeck(q.x, q.z)) { bad('iskele-ray', `${rn} ${p.name} güvertesinde`); break; }
    }
  });
  console.log('  bitti');

  // 5. Yol grafı bağlantısı
  head('5. yol grafı bağlantısı');
  const nodes = [...roads.map((r) => ({ id: r.id, d: (x: number, z: number) => segD(x, z, r.a, r.b) - r.w / 2, pts: samples([r.a, r.b], 0.4) })), ...zones.map((q) => ({ id: q.id, d: (x: number, z: number) => zoneD(x, z, q), pts: [] as { x: number; z: number }[] }))];
  const adj = nodes.map(() => new Set<number>());
  nodes.forEach((a, i) => nodes.forEach((b, j) => {
    if (i >= j) return;
    const touch = a.pts.some((p) => b.d(p.x, p.z) <= 0.3) || b.pts.some((p) => a.d(p.x, p.z) <= 0.3) || (a.pts.length === 0 && b.pts.length === 0);
    if (touch) { adj[i].add(j); adj[j].add(i); }
  }));
  // bölge-bölge dokunuş (rect/circle ile yol): yol örnek noktaları zaten kontrol edildi; iki zemin ayrıysa bağlı sayılmaz
  const seen = new Set<number>(), st = [0];
  while (st.length) { const i = st.pop()!; if (seen.has(i)) continue; seen.add(i); adj[i].forEach((j) => st.push(j)); }
  nodes.forEach((n, i) => { if (!seen.has(i)) bad('graf', `${n.id} ana yol ağına bağlı değil`); });
  const comp = (x: number, z: number, tol: number) => { let best = -1, bd = 99; nodes.forEach((n, i) => { const d = n.d(x, z); if (d < bd) { bd = d; best = i; } }); return bd <= tol ? best : -1; };
  const reach = (n: string, x: number, z: number, tol: number) => { const c = comp(x, z, tol); if (c < 0) bad('erişim', `${n} yola ulaşmıyor`); else if (!seen.has(c)) bad('erişim', `${n} ayrı bileşende (${nodes[c].id})`); };
  reach('spawn', L.SPOT.spawn.x, L.SPOT.spawn.z, 0.5);
  for (const c of circ) reach(c.n, c.x, c.z, c.rd + 1.2);
  L.KULUBE_SLOTS.forEach((s: any, k: number) => reach('kulube' + k, s.x, s.z + HUT.hz, 1.2));
  for (const p of L.PIERS) reach('iskele-başı ' + p.name, p.x, p.z, p.halfW + 1.6);
  for (const k of ['pano', 'dolap']) reach(k, L.SPOT[k].x, L.SPOT[k].z, 3.5);
  for (const k of ['koru', 'taslik']) reach(k, L.SPOT[k].x, L.SPOT[k].z, L.SPOT[k].r + 3);
  L.BENCHES.forEach((b: any, k: number) => { if (shedD(b.x, b.z) > 0.01) bad('tezgâh', `tezgâh${k} balıkhane gövdesi dışında`); });
  reach('balıkhane', sb.x, sb.z, SH.hz + 2.5);
  console.log('  bitti');

  if (L.PLATEAUS) {
    head('6. platolar');
    for (const q of L.PLATEAUS) { if (q.shape === 'circle' ? !L.isLand(q.x, q.z) : !L.isLand(q.x, q.z)) bad('plato', `${q.id} merkezi suda`); }
    for (const k of Object.keys(L.RAMPS ?? {})) if (!roads.some((r) => r.id === k)) bad('rampa', `${k} yolu yok`);
    console.log(`  ${L.PLATEAUS.length} plato, ${Object.keys(L.RAMPS ?? {}).length} rampa yolu`);
  }
  head('7. hazine kazı noktaları (data/crates.ts)');
  const { DIG_SPOTS } = await import('../src/data/crates');
  (DIG_SPOTS as unknown as number[][]).forEach(([x, z], i) => {
    const n = 'kazi' + i;
    land(n, x, z, COAST_SLOT);
    if (roadGap(x, z) < 2) bad(n, `yola/zemine ${roadGap(x, z).toFixed(1)} < 2`);
    if (circ.some((c) => Math.hypot(x - c.x, z - c.z) - c.r < 1.5) || L.KULUBE_SLOTS.some((s: any) => hutD(x, z, s) < 1.5) || shedD(x, z) < 1.5) bad(n, 'binaya yakın');
    if (railS.some((r) => r.some((p) => Math.hypot(p.x - x, p.z - z) < 3))) bad(n, 'raya yakın');
    if (L.pierAt(x, z, 3)) bad(n, 'iskele üstünde');
  });
  console.log(`  ${DIG_SPOTS.length} nokta`);
  if (L.groundH) {
    head('8. arazi: ray eğimi <= %40 (merdiven kadar), bina taban düzlüğü <= 0.15');
    const flat = (n: string, pts: P2[]) => { const hs = pts.filter(([x, z]) => L.islandR(Math.atan2(z, x)) - Math.hypot(x, z) > 0.5).map(([x, z]) => L.groundH(x, z)); const d = Math.max(...hs) - Math.min(...hs); if (d > 0.15) bad(n, `taban eğimsiz değil: ${d.toFixed(2)} > 0.15`); };
    const ring = (cx: number, cz: number, r: number): P2[] => { const o: P2[] = [[cx, cz]]; for (let a = 0; a < 16; a++) o.push([cx + Math.cos(a * 0.3927) * r, cz + Math.sin(a * 0.3927) * r], [cx + Math.cos(a * 0.3927) * r * 0.5, cz + Math.sin(a * 0.3927) * r * 0.5]); return o; };
    const box = (cx: number, cz: number, hx: number, hz: number): P2[] => { const o: P2[] = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) o.push([cx + (hx * i) / 2, cz + (hz * j) / 2]); return o; };
    for (const [k, sl] of Object.entries<any>(L.SLOTS)) flat('bina ' + k, ring(sl.x, sl.z, (L.DOOR_R?.[k] ?? sl.r) * 0.6));
    L.KULUBE_SLOTS.forEach((sl: any, i: number) => flat('kulube' + i, box(sl.x, sl.z, L.HUT.hx, L.HUT.hz)));
    flat('balikhane/tezgah', box(sb.x, sb.z, SH.hx - 0.5, SH.hz - 0.5));
    for (const m of L.MACHINE_SLOTS) flat('makine', ring(m.x, m.z, 1));
    flat('sirala', ring(L.SORTER_SLOT.x, L.SORTER_SLOT.z, 1.5));
    for (const k of ['pano', 'dolap']) flat(k, ring(L.SPOT[k].x, L.SPOT[k].z, 1));
    let maxG = 0;
    rails.forEach(([rn], i) => {
      const r = railS[i];
      for (let k = 1; k < r.length; k++) {
        const ds = Math.hypot(r[k].x - r[k - 1].x, r[k].z - r[k - 1].z); if (ds < 1e-6) continue;
        const g = Math.abs(L.railY(r[k].x, r[k].z) - L.railY(r[k - 1].x, r[k - 1].z)) / ds;
        maxG = Math.max(maxG, g);
        if (g > 0.4) { bad('ray eğimi', `${rn} @(${r[k].x.toFixed(1)},${r[k].z.toFixed(1)}) %${(g * 100).toFixed(1)} > %40`); break; }
      }
    });
    console.log(`  en dik ray eğimi %${(maxG * 100).toFixed(2)}`);
  }
  if (L.EVENT_SPOTS) {
    head('lambalar: yolun dışında ama kenarında, bina ve raydan uzak');
for (const l of L.LAMPS) {
  const n = `lamba ${l.road} (${l.x.toFixed(1)}, ${l.z.toFixed(1)})`, g = roadGap(l.x, l.z);
  if (g < 0.4 || g > 1) bad(n, 'yola uzaklık ' + g.toFixed(2) + ' (0,4-1 olmalı)');
  if (L.railDist(l.x, l.z) < 1.2) bad(n, 'raya ' + L.railDist(l.x, l.z).toFixed(1));
}
head('9. olay yerleri (tüccar/festival/şişe/misafir): kara, yol/ray/bina/iskele dışı, düz');
    const spots: [string, number, number, number][] = [ // ad, x, z, yarıçap (ayak izi)
      ['tuccar', L.EVENT_SPOTS.tuccar[0], L.EVENT_SPOTS.tuccar[1], 1.3], ['tuccar-arka', L.EVENT_SPOTS.tuccar[0] + 1.3, L.EVENT_SPOTS.tuccar[1], 1.3],
      ...[[-0.4, 1.3], [-0.4, -1.3], [1.8, 1.2], [1.8, -1.2]].map(([a, b], i) => ['tuccar-kose' + i, L.EVENT_SPOTS.tuccar[0] + a, L.EVENT_SPOTS.tuccar[1] + b, 0.5] as [string, number, number, number]),
      ['sise', L.EVENT_SPOTS.sise[0], L.EVENT_SPOTS.sise[1], 0.5], ['misafir', L.EVENT_SPOTS.misafir[0], L.EVENT_SPOTS.misafir[1], 0.6], ['hediye', L.EVENT_SPOTS.misafir[0] + 1.6, L.EVENT_SPOTS.misafir[1] + 0.3, 0.4],
      ...L.FESTIVAL.poles.map((q: P2, i: number) => ['direk' + i, q[0], q[1], 0.2] as [string, number, number, number]),
      ...L.FESTIVAL.balloons.map((q: P2, i: number) => ['balon' + i, q[0], q[1], 0.3] as [string, number, number, number]),
    ];
    const mey = L.PLATEAUS.find((q: any) => q.id === 'meydan');
    for (const [n, x, z, r] of spots) {
      land(n, x, z, 2);
      if (roadGap(x, z) < r) bad(n, `yola/zemine ${roadGap(x, z).toFixed(1)} < ${r}`);
      if (railS.some((q) => q.some((p) => Math.hypot(p.x - x, p.z - z) < r + 1.5))) bad(n, 'raya yakın');
      if (circ.some((c) => Math.hypot(x - c.x, z - c.z) - c.rd < r) || L.KULUBE_SLOTS.some((s: any) => hutD(x, z, s) < r) || shedD(x, z) < r) bad(n, 'binaya yakın');
      if (L.BENCHES.some((b: any) => rectD(x, z, b.x - 1.2, b.x + 1.2, b.z - 0.5, b.z + 0.5) < r)) bad(n, 'tezgâha yakın');
      if (L.pierAt(x, z, r + 0.5)) bad(n, 'iskele güvertesinde');
      for (const k of ['pano', 'dolap']) if (Math.hypot(x - L.SPOT[k].x, z - L.SPOT[k].z) < r + 1.5) bad(n, k + ' yakın');
      const c = crateOf(L.PIERS[0]); if (Math.hypot(x - c[0], z - c[1]) < r + 1.5) bad(n, 'kıyı kasasına yakın');
      if (L.groundH) { const hs = [[x, z], [x + r, z], [x - r, z], [x, z + r], [x, z - r]].map(([a, b]) => L.groundH(a, b)); if (Math.max(...hs) - Math.min(...hs) > 0.15) bad(n, 'zemin eğimli'); }
    }
    const f = L.EVENT_SPOTS.festival;
    if (mey && (Math.abs(f[0] - mey.x) > 0.01 || Math.abs(f[1] - mey.z) > 0.01)) bad('festival', 'meydan ortasında değil');
    console.log(`  ${spots.length} nokta`);
  }
  console.log(`\n${roads.length} yol, ${rails.length} ray hattı, ${circ.length} bina, ${L.KULUBE_SLOTS.length} kulübe, ${L.PIERS.length} iskele`);
  console.log(fails ? `YERLEŞİM TESTİ BAŞARISIZ: ${fails} hata (ray-yol kesişimi ${touch})` : 'YERLEŞİM TESTİ GEÇTİ: ray-yol kesişimi 0, tüm kurallar sağlandı');
  process.exit(fails ? 1 : 0);
}
main();
