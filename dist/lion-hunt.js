import * as T from './vendor/three.module.js';

export function createLionEncounter(parent, guardian, {x = 72, z = 62, y = 0} = {}) {
  const root = new T.Group();
  root.name = 'Fera de Babilônia';
  root.position.set(x, y, z);
  root.visible = false;
  parent.add(root);

  const lionGroup = new T.Group();
  root.add(lionGroup);

  let lionMat = null;
  if (guardian) {
    const geometry = guardian.geometry;
    const bounds = geometry.boundingBox;
    lionMat = guardian.material.clone();
    lionMat.color.set(0xc88b4b);
    lionMat.emissive.set(0x5c1808);
    lionMat.emissiveIntensity = 0.45;
    lionMat.roughness = 0.68;
    const mesh = new T.Mesh(geometry, lionMat);
    const sc = 2.15 / (bounds.max.y - bounds.min.y);
    mesh.scale.setScalar(sc);
    mesh.position.y = -bounds.min.y * sc;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    lionGroup.add(mesh);
  } else {
    lionMat = new T.MeshStandardMaterial({
      color: 0xb87638,
      roughness: 0.72,
      emissive: 0x5c1808,
      emissiveIntensity: 0.45
    });
    const sphere = new T.SphereGeometry(1, 14, 10);
    const part = (px, py, pz, sx, sy, sz) => {
      const m = new T.Mesh(sphere, lionMat);
      m.position.set(px, py, pz);
      m.scale.set(sx, sy, sz);
      lionGroup.add(m);
    };
    part(0, 0.9, 0, 0.45, 0.48, 1.05);
    part(-0.75, 1.25, 0, 0.36, 0.42, 0.38);
    part(-1.05, 1.38, 0, 0.28, 0.26, 0.28);
  }

  // Danger aura ring on the ground
  const ringMat = new T.MeshBasicMaterial({
    color: 0xff4b2b,
    transparent: true,
    opacity: 0.42,
    side: T.DoubleSide,
    depthWrite: false
  });
  const dangerRing = new T.Mesh(new T.RingGeometry(2.8, 3.25, 48), ringMat);
  dangerRing.rotation.x = -Math.PI / 2;
  dangerRing.position.y = 0.04;
  root.add(dangerRing);

  const auraLight = new T.PointLight(0xff5a2a, 3.5, 12, 2);
  auraLight.position.set(0, 1.8, 0);
  root.add(auraLight);

  // Bronze capture cage (revealed when captured)
  const cage = new T.Group();
  cage.visible = false;
  root.add(cage);

  const bronzeMat = new T.MeshStandardMaterial({
    color: 0xc99642,
    metalness: 0.78,
    roughness: 0.32,
    emissive: 0x3a2406,
    emissiveIntensity: 0.35
  });
  const topRing = new T.Mesh(new T.TorusGeometry(2.45, 0.06, 10, 32), bronzeMat);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 2.6;
  cage.add(topRing);

  const baseRing = new T.Mesh(new T.TorusGeometry(2.45, 0.06, 10, 32), bronzeMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.08;
  cage.add(baseRing);

  const barGeo = new T.CylinderGeometry(0.045, 0.045, 2.55, 8);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bar = new T.Mesh(barGeo, bronzeMat);
    bar.position.set(Math.cos(a) * 2.45, 1.32, Math.sin(a) * 2.45);
    bar.castShadow = true;
    cage.add(bar);
  }

  let mode = 'hidden'; // 'hidden' | 'prowling' | 'captured'

  return {
    root,
    setMode(nextMode) {
      if (mode === nextMode) return;
      mode = nextMode;
      root.visible = mode !== 'hidden';
      cage.visible = mode === 'captured';
      if (mode === 'captured') {
        lionGroup.position.set(0, 0, 0);
        ringMat.color.setHex(0xd9b66b);
        ringMat.opacity = 0.55;
        auraLight.color.setHex(0xffd35a);
        auraLight.intensity = 2.0;
        if (lionMat) {
          lionMat.emissive.setHex(0x3d2a08);
          lionMat.emissiveIntensity = 0.25;
        }
      } else if (mode === 'prowling') {
        ringMat.color.setHex(0xff4b2b);
        ringMat.opacity = 0.45;
        auraLight.color.setHex(0xff5a2a);
        auraLight.intensity = 3.8;
        if (lionMat) {
          lionMat.emissive.setHex(0x5c1808);
          lionMat.emissiveIntensity = 0.45;
        }
      }
    },
    update(t, player) {
      if (!root.visible) return;
      if (mode === 'prowling') {
        const px = Math.cos(t * 0.75) * 2.4;
        const pz = Math.sin(t * 1.15) * 2.0;
        lionGroup.position.set(px, Math.abs(Math.sin(t * 4.2)) * 0.09, pz);
        const dx = player.x - (x + px);
        const dz = player.z - (z + pz);
        const dist = Math.hypot(dx, dz);
        if (dist < 18) {
          // Lion faces local -X; orient head toward Daniel
          lionGroup.rotation.y = Math.atan2(dz, -dx);
        } else {
          lionGroup.rotation.y = Math.atan2(-Math.cos(t * 1.15) * 2.0, Math.sin(t * 0.75) * 2.4);
        }
        const pulse = 1 + 0.05 * Math.sin(t * 5);
        dangerRing.scale.set(pulse, pulse, 1);
        auraLight.intensity = 3.2 + 1.2 * Math.sin(t * 4.5);
      } else if (mode === 'captured') {
        lionGroup.position.y = Math.sin(t * 1.8) * 0.02;
        lionGroup.rotation.y = t * 0.15;
        dangerRing.scale.set(1, 1, 1);
      }
    }
  };
}

export function createQuestBeacon(parent) {
  const root = new T.Group();
  root.name = 'Marcador de Missão';
  root.visible = false;
  parent.add(root);

  const ringMat = new T.MeshBasicMaterial({
    color: 0xffd35a,
    transparent: true,
    opacity: 0.7,
    side: T.DoubleSide,
    depthWrite: false
  });
  const ring = new T.Mesh(new T.RingGeometry(1.1, 1.45, 36), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  root.add(ring);

  const beamMat = new T.MeshBasicMaterial({
    color: 0xffdf78,
    transparent: true,
    opacity: 0.16,
    side: T.DoubleSide,
    depthWrite: false
  });
  const beam = new T.Mesh(new T.CylinderGeometry(0.45, 0.9, 12, 16, 1, true), beamMat);
  beam.position.y = 6;
  root.add(beam);

  const diamond = new T.Mesh(
    new T.OctahedronGeometry(0.42, 0),
    new T.MeshBasicMaterial({color: 0xffe074})
  );
  diamond.position.y = 2.1;
  root.add(diamond);

  return {
    update(t, target, y = 0) {
      if (!target) {
        root.visible = false;
        return;
      }
      root.visible = true;
      root.position.set(target.x, y, target.z);
      diamond.position.y = 2.1 + Math.sin(t * 2.8) * 0.25;
      diamond.rotation.y = t * 1.4;
      const pulse = 1 + 0.08 * Math.sin(t * 3.5);
      ring.scale.set(pulse, pulse, 1);
    }
  };
}

