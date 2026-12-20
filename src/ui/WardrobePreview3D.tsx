// Gardırop 3B dönen önizleme: kategoriye göre karakter, olta, alet, yoldaş veya gemi burun süsünü çizer.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { WardrobeCategory, WardrobeItem } from '../data/cosmetics';
import type { Game } from '../game/state';
import { hatDef } from '../game/logic';
import { applyLook, makeCharacter } from '../three/humans';
import { makeRod } from '../three/models';
import { isSharedMaterial, std } from '../three/palette';
import { box, isSharedGeometry, mesh, sharedGeometry } from '../three/primitives';
import { skinPlayer, type PlayerSkin } from '../three/playerSkin';
import { makeCompanion, type Companion3D } from '../three/wardrobeCompanions';
import { applyRodWardrobe, applySilhouette, applyWardrobe, makeBoatFigurehead, makeWardrobeTool } from '../three/wardrobeModels';

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh | THREE.Line;
    if (!('isMesh' in m && m.isMesh) && !('isLine' in m && m.isLine)) return;
    if (!isSharedGeometry(m.geometry)) m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (!isSharedMaterial(mat)) mat.dispose();
  });
}

interface Props {
  g: Game;
  category: WardrobeCategory | 'colors';
  previewItem: WardrobeItem | null;
  locked: boolean;
}

export function WardrobePreview3D({ g, category, previewItem, locked }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const yawRef = useRef(0.4);
  const dragRef = useRef<{ active: boolean; x: number }>({ active: false, x: 0 });

  const outfitKey = `${g.meta.outfit.shirt}|${g.meta.outfit.pants}|${g.meta.outfit.skin}|${g.meta.outfit.hair}|${g.meta.outfit.hairStyle}`;
  const eqKey = JSON.stringify(g.meta.wardrobeEquipped);
  const previewId = previewItem?.id ?? '';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(210, 250, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    } catch {
      setWebglFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 210 / 250, 0.1, 40);
    scene.add(new THREE.HemisphereLight(0xeef6ff, 0x264459, 1.05));
    const dir = new THREE.DirectionalLight(0xfff4dd, 1.7);
    dir.position.set(2.5, 4, 3.2);
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0x88ccff, 0.6);
    rim.position.set(-2.5, 2, -2.5);
    scene.add(rim);

    const stage = new THREE.Group();
    scene.add(stage);
    let companion: Companion3D | null = null, skin: PlayerSkin | null = null;

    if (category === 'rod' && previewId) {
      const r = makeRod();
      const def = applyRodWardrobe(r.rod, r.stick, previewId);
      r.rod.position.set(0, -1.05, 0);
      r.rod.rotation.z = -0.25;
      const bobber = mesh(sharedGeometry('wardrobe:preview-bobber', () => new THREE.SphereGeometry(0.08, 12, 8)), std(def.floatColor), 0.35, 0.85, 0);
      const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0.42, 1.25, 0), new THREE.Vector3(0.35, 0.85, 0)]);
      const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: def.lineColor }));
      stage.add(r.rod, bobber, line);
      if (locked) applySilhouette(stage);
      camera.position.set(0, 0.15, 3.3);
      camera.lookAt(0, 0.1, 0);
    } else if (category === 'tool' && previewId) {
      const axe = makeWardrobeTool('axe', previewId);
      axe.position.set(-0.26, -0.38, 0);
      axe.rotation.z = 0.18;
      const pick = makeWardrobeTool('pick', previewId);
      pick.position.set(0.26, -0.38, 0);
      pick.rotation.z = -0.18;
      stage.add(axe, pick);
      if (locked) applySilhouette(stage);
      camera.position.set(0, 0.15, 1.85);
      camera.lookAt(0, 0.05, 0);
    } else if (category === 'companion' && previewId) {
      companion = makeCompanion(previewId);
      companion.group.scale.setScalar(1.35);
      stage.add(companion.group);
      if (locked) applySilhouette(stage);
      camera.position.set(0, 0.35, 1.5);
      camera.lookAt(0, 0.18, 0);
    } else if (category === 'boatFigure' && previewId) {
      const prow = new THREE.Group();
      prow.add(
        box(0.44, 0.28, 0.55, 0x8b5a2b, 0, -0.15, -0.15),
        box(0.10, 0.42, 0.14, 0x5c3a21, 0, -0.05, 0.15).rotateX(0.45),
      );
      const fig = makeBoatFigurehead(previewId);
      fig.position.set(0, 0.12, 0.26);
      prow.add(fig);
      stage.add(prow);
      if (locked) applySilhouette(stage);
      camera.position.set(0, 0.22, 1.55);
      camera.lookAt(0, 0.08, 0.08);
    } else {
      const h = hatDef(g.meta.hat);
      const ch = makeCharacter({ ...g.meta.outfit, hat: h.color, band: h.band, hatStyle: h.style });
      applyLook(ch, g.meta.outfit);
      skin = skinPlayer(ch);
      const eq = { ...g.meta.wardrobeEquipped };
      if (category !== 'colors' && previewId) eq[category] = previewId;
      applyWardrobe(ch, eq);
      ch.group.position.y = -0.92;
      stage.add(ch.group);
      if (locked) applySilhouette(stage);
      camera.position.set(0, 0.15, 2.85);
      camera.lookAt(0, 0.05, 0);
    }

    let raf = 0;
    const t0 = performance.now();
    let last = t0;
    const render = (now: number) => {
      const t = (now - t0) / 1000;
      if (!dragRef.current.active) yawRef.current += 0.012;
      stage.rotation.y = yawRef.current;
      companion?.animatePreview(t);
      skin?.update(Math.min(0.1, Math.max(0, now - last) / 1000), { speed: 0 }); last = now;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      companion?.dispose();
      disposeTree(stage);
      stage.clear();
      scene.clear();
      renderer.dispose();
    };
  }, [category, previewId, locked, outfitKey, eqKey, g.meta.hat]);

  return (
    <div className="ward3d-box">
      {webglFailed ? (
        <div className="ward3d-fallback">
          <span className={locked ? 'ward-sil' : ''}>{locked ? '👤' : '✨'}</span>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          className={'wardprev ward3d-canvas' + (locked ? ' locked' : '')}
          width={210}
          height={250}
          aria-label="3B gardırop önizleme"
          onPointerDown={(e) => { dragRef.current = { active: true, x: e.clientX }; }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            yawRef.current += (e.clientX - dragRef.current.x) * 0.015;
            dragRef.current.x = e.clientX;
          }}
          onPointerUp={() => { dragRef.current.active = false; }}
          onPointerLeave={() => { dragRef.current.active = false; }}
        />
      )}
      {previewItem && (
        <div className="ward3d-caption">
          <b>{locked ? '🔒 ' : ''}{previewItem.name}</b>
          {locked ? (
            <small className="block ward-unlock">Nasıl açılır: {previewItem.unlock}</small>
          ) : (
            <small className="block muted">✓ Açık · sürükleyerek çevir</small>
          )}
        </div>
      )}
    </div>
  );
}
