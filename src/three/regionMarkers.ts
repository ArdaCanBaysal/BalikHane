import * as THREE from 'three';
import { REGIONS } from '../data/fish';
import { regionReqs, regionUnlocked, regionVisited } from '../game/logic';
import type { Game } from '../game/state';
import { PIERS, PIER_Y, groundY } from './layout';

/** Kilitli iskele girişine ip bariyeri + tabela; açılınca yeni bölgeye ışık sütunu. Yalnızca görsel, yürümeyi engellemez. */
interface Marker {
  region: number; key: string;
  lock: THREE.Group; sign: THREE.Mesh; canvas: HTMLCanvasElement; tex: THREE.CanvasTexture;
  beacon: THREE.Group; gem: THREE.Mesh;
}

export class RegionMarkers {
  private root = new THREE.Group();
  private items: Marker[] = [];
  private mats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];

  constructor(scene: THREE.Scene) {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.9 });
    const rope = new THREE.MeshStandardMaterial({ color: 0xc9b27c, roughness: 1 });
    const glow = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const gemM = new THREE.MeshBasicMaterial({ color: 0xffd34d, fog: false });
    this.mats.push(wood, rope, glow, gemM);
    const post = new THREE.CylinderGeometry(0.07, 0.08, 1.1, 8);
    const col = new THREE.CylinderGeometry(0.5, 0.9, 9, 16, 1, true);
    const gemG = new THREE.OctahedronGeometry(0.28);
    this.geos.push(post, col, gemG);
    for (const p of PIERS) {
      if (p.region === 0) continue;
      const root = new THREE.Group();
      root.position.set(p.x, groundY(p.x, p.z), p.z);
      root.rotation.y = Math.atan2(p.dx, p.dz);
      const T = 2.2; // girişten uzaklık (yerel z)
      const lock = new THREE.Group();
      for (const s of [-1, 1]) { const m = new THREE.Mesh(post, wood); m.position.set(s * (p.halfW - 0.1), PIER_Y + 0.55, T); lock.add(m); }
      const pts = [0, 1, 2, 3, 4, 5].map((i) => { const u = i / 5; return new THREE.Vector3((u * 2 - 1) * (p.halfW - 0.1), PIER_Y + 0.95 - Math.sin(u * Math.PI) * 0.22, T); });
      const rg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.03, 5);
      this.geos.push(rg);
      lock.add(new THREE.Mesh(rg, rope));
      const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 192;
      const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
      const sm = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      this.mats.push(sm, tex as unknown as THREE.Material);
      const sg = new THREE.PlaneGeometry(1.4, 1.05); this.geos.push(sg);
      const sign = new THREE.Mesh(sg, sm);
      // karşıdan gelene bakar; yürüyüş yolunun yanında, kamerayı kapatmayacak yükseklikte
      sign.position.set(p.halfW + 0.9, PIER_Y + 1.35, T - 0.3); sign.rotation.y = Math.PI;
      const stick = new THREE.Mesh(post, wood); stick.position.set(p.halfW + 0.9, PIER_Y + 0.55, T - 0.25);
      lock.add(sign, stick);
      const beacon = new THREE.Group();
      beacon.position.set(0, PIER_Y, T);
      const c = new THREE.Mesh(col, glow); c.position.y = 4.5;
      const gem = new THREE.Mesh(gemG, gemM); gem.position.y = 2.2;
      beacon.add(c, gem);
      root.add(lock, beacon);
      this.root.add(root);
      this.items.push({ region: p.region, key: '', lock, sign, canvas, tex, beacon, gem });
    }
    scene.add(this.root);
  }

  private draw(m: Marker, g: Game) {
    const c = m.canvas.getContext('2d')!;
    c.fillStyle = '#5a3d22'; c.fillRect(0, 0, 256, 192);
    c.strokeStyle = '#2b1c0e'; c.lineWidth = 8; c.strokeRect(4, 4, 248, 184);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffe9a8'; c.font = '800 34px system-ui, sans-serif';
    c.fillText(`🔒 ${REGIONS[m.region].name.toUpperCase()}`, 128, 34);
    c.font = '700 24px system-ui, sans-serif';
    regionReqs(g, m.region).forEach((q, i) => {
      c.fillStyle = q.ok ? '#8be28b' : '#fff';
      const label = q.label.replace(/ \(.*\)/, '').replace('İskele patronu', 'Patron');
      c.fillText(q.need > 1 ? `${label} ${q.cur}/${q.need}` : `${label} ${q.ok ? '✓' : '✗'}`, 128, 84 + i * 40);
    });
    m.tex.needsUpdate = true;
  }

  update(g: Game, t: number) {
    for (const m of this.items) {
      const open = regionUnlocked(g, m.region);
      m.lock.visible = !open;
      m.beacon.visible = open && !regionVisited(g, m.region);
      if (!open) {
        const key = regionReqs(g, m.region).map((q) => q.cur).join(',');
        if (key !== m.key) { m.key = key; this.draw(m, g); }
      } else if (m.beacon.visible) {
        m.gem.position.y = 2.2 + Math.sin(t * 2) * 0.25; m.gem.rotation.y = t;
      }
    }
  }

  dispose(scene: THREE.Scene) {
    scene.remove(this.root);
    this.geos.forEach((x) => x.dispose());
    this.mats.forEach((x) => x.dispose());
    this.items.forEach((m) => m.tex.dispose());
  }
}
