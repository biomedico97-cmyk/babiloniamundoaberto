import * as T from './vendor/three.module.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {createBronzeSword} from './daniel.js';

export function createSoldierBattle(city, daniel, {x = 4, z = 132, onReward = () => {}} = {}) {
  const root = new T.Group();
  root.name = 'Soldado da Guarda Real';
  root.position.set(x, city.height(x, z), z);
  city.group.add(root);

  const actor = new T.Group();
  root.add(actor);

  const sword = createBronzeSword();
  const shield = new T.Mesh(
    new T.CylinderGeometry(0.34, 0.34, 0.05, 16),
    new T.MeshStandardMaterial({color: 0xb88635, metalness: 0.78, roughness: 0.32})
  );
  shield.rotation.z = Math.PI / 2;

  const hitMats = [];
  let loadedModel = null;

  // Fallback procedural soldier until watchman.glb loads
  const fallback = new T.Group();
  const armorMat = new T.MeshStandardMaterial({color: 0x8a5e2b, metalness: 0.65, roughness: 0.42});
  const tunicMat = new T.MeshStandardMaterial({color: 0x7c1d18, roughness: 0.8});
  const skinMat = new T.MeshStandardMaterial({color: 0xc28e64, roughness: 0.75});
  hitMats.push(armorMat, tunicMat);

  const torso = new T.Mesh(new T.CylinderGeometry(0.24, 0.21, 0.72, 10), tunicMat);
  torso.position.y = 1.05;
  torso.castShadow = true;
  fallback.add(torso);
  const chest = new T.Mesh(new T.CylinderGeometry(0.26, 0.23, 0.38, 10), armorMat);
  chest.position.y = 1.2;
  chest.castShadow = true;
  fallback.add(chest);
  const head = new T.Mesh(new T.SphereGeometry(0.15, 12, 10), skinMat);
  head.position.y = 1.58;
  fallback.add(head);
  const helm = new T.Mesh(new T.ConeGeometry(0.17, 0.26, 10), armorMat);
  helm.position.y = 1.72;
  fallback.add(helm);
  for (const s of [-1, 1]) {
    const leg = new T.Mesh(new T.CylinderGeometry(0.08, 0.07, 0.68, 8), skinMat);
    leg.position.set(s * 0.11, 0.35, 0);
    fallback.add(leg);
  }
  const fallbackSwordPivot = new T.Group();
  fallbackSwordPivot.position.set(0.32, 1.18, 0.1);
  sword.rotation.set(Math.PI * 0.42, 0, -0.15);
  fallbackSwordPivot.add(sword);
  fallback.add(fallbackSwordPivot);
  shield.position.set(-0.32, 1.12, 0.16);
  fallback.add(shield);
  actor.add(fallback);

  let rightArmBone = null;
  new GLTFLoader().loadAsync('./assets/citizens/watchman.glb').then(gltf => {
    const model = gltf.scene;
    model.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (o.material) {
          o.material = o.material.clone();
          hitMats.push(o.material);
        }
      }
    });
    model.updateMatrixWorld(true);
    const b = new T.Box3().setFromObject(model, true);
    const h = b.max.y - b.min.y;
    if (Number.isFinite(h) && h > 0.2) {
      model.position.y -= b.min.y;
      const sc = 1.84 / h;
      model.scale.setScalar(sc);
    }
    const rHand = model.getObjectByName('mixamorigRightHand') || model.getObjectByName('RightHand');
    rightArmBone = model.getObjectByName('mixamorigRightArm') || model.getObjectByName('RightArm');
    const lHand = model.getObjectByName('mixamorigLeftHand') || model.getObjectByName('LeftHand');
    if (rHand) {
      sword.position.set(0, 0.06, 0.03);
      sword.rotation.set(Math.PI * 0.48, 0, -0.12);
      rHand.add(sword);
    } else {
      model.add(fallbackSwordPivot);
    }
    if (lHand) {
      shield.position.set(0, 0.04, 0.06);
      shield.rotation.set(0, Math.PI * 0.5, 0);
      lHand.add(shield);
    } else {
      model.add(shield);
    }
    actor.remove(fallback);
    actor.add(model);
    loadedModel = model;
  }).catch(() => {});

  // Ground duel ring
  const ringMat = new T.MeshBasicMaterial({
    color: 0xd93829,
    transparent: true,
    opacity: 0.48,
    side: T.DoubleSide,
    depthWrite: false
  });
  const duelRing = new T.Mesh(new T.RingGeometry(1.0, 1.25, 32), ringMat);
  duelRing.rotation.x = -Math.PI / 2;
  duelRing.position.y = 0.05;
  root.add(duelRing);

  // Build compact battle HUD
  const hud = document.createElement('div');
  hud.id = 'duel-hud';
  hud.hidden = true;
  hud.style.cssText = [
    'position:fixed', 'top:14px', 'left:50%', 'transform:translateX(-50%)',
    'z-index:8', 'background:rgba(19,29,24,0.88)', 'border:1px solid #d9b66b',
    'border-radius:10px', 'padding:10px 14px', 'color:#fff3d1',
    'font:600 13px/1.35 system-ui,sans-serif', 'min-width:260px', 'max-width:90vw',
    'box-shadow:0 8px 24px rgba(0,0,0,0.45)', 'pointer-events:auto'
  ].join(';');
  hud.innerHTML = `
    <div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:6px">
      <span>Daniel: <strong id="duel-player-hp">100</strong>/100</span>
      <span>Soldado Real: <strong id="duel-enemy-hp">100</strong>/100</span>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:6px">
      <div style="flex:1;height:7px;background:#2e3d34;border-radius:4px;overflow:hidden"><div id="duel-player-bar" style="width:100%;height:100%;background:#47c978;transition:width .18s"></div></div>
      <div style="flex:1;height:7px;background:#3d2424;border-radius:4px;overflow:hidden"><div id="duel-enemy-bar" style="width:100%;height:100%;background:#e04838;transition:width .18s"></div></div>
    </div>
    <div id="duel-msg" style="font-weight:500;font-size:12px;color:#ffd98e;text-align:center">Pressione F ou Clique para atacar · Espaço pula/esquiva</div>
    <div style="display:flex;justify-content:center;gap:8px;margin-top:6px">
      <button id="duel-attack-btn" type="button" style="padding:4px 10px;border-radius:6px;border:1px solid #d9b66b;background:#5b231b;color:#fff3d1;cursor:pointer;font-size:12px">Atacar (F)</button>
      <button id="duel-rematch-btn" type="button" hidden style="padding:4px 10px;border-radius:6px;border:1px solid #d9b66b;background:#344e39;color:#fff3d1;cursor:pointer;font-size:12px">Revanche</button>
    </div>
  `;
  document.body.appendChild(hud);

  const pHpEl = hud.querySelector('#duel-player-hp');
  const eHpEl = hud.querySelector('#duel-enemy-hp');
  const pBar = hud.querySelector('#duel-player-bar');
  const eBar = hud.querySelector('#duel-enemy-bar');
  const msgEl = hud.querySelector('#duel-msg');
  const atkBtn = hud.querySelector('#duel-attack-btn');
  const rematchBtn = hud.querySelector('#duel-rematch-btn');

  let playerHp = 100;
  let enemyHp = 100;
  let state = 'ready'; // 'ready' | 'fighting' | 'victory' | 'defeat'
  let enemyCooldown = 0.8;
  let enemyWindup = 0;
  let flashTimer = 0;
  let resetTimer = 0;
  let statusMsg = 'Aproxime-se do Soldado Real! Pressione F ou Clique para lutar.';

  function syncHud(dist) {
    const show = dist < 20 || state === 'fighting' || state === 'victory' && dist < 24;
    hud.hidden = !show;
    if (!show) return;
    pHpEl.textContent = String(Math.max(0, Math.round(playerHp)));
    eHpEl.textContent = String(Math.max(0, Math.round(enemyHp)));
    pBar.style.width = `${Math.max(0, playerHp)}%`;
    eBar.style.width = `${Math.max(0, enemyHp)}%`;
    msgEl.textContent = statusMsg;
    atkBtn.hidden = state === 'victory' || state === 'defeat';
    rematchBtn.hidden = state !== 'victory';
  }

  function resetDuel() {
    playerHp = 100;
    enemyHp = 100;
    state = 'ready';
    enemyCooldown = 0.9;
    enemyWindup = 0;
    flashTimer = 0;
    resetTimer = 0;
    root.position.set(x, city.height(x, z), z);
    actor.rotation.set(0, 0, 0);
    actor.position.y = 0;
    ringMat.color.setHex(0xd93829);
    statusMsg = 'Novo duelo! Pressione F ou Clique para atacar.';
  }

  function playerAttack(playerPos) {
    if (!daniel?.swing) return false;
    if (!daniel.swing()) return false;
    if (state === 'victory' || state === 'defeat') return true;
    const dist = Math.hypot(playerPos.x - root.position.x, playerPos.z - root.position.z);
    if (dist <= 3.3) {
      state = 'fighting';
      enemyHp = Math.max(0, enemyHp - 25);
      flashTimer = 0.18;
      // Knockback away from Daniel
      const dx = root.position.x - playerPos.x;
      const dz = root.position.z - playerPos.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = root.position.x + (dx / len) * 0.75;
      const nz = root.position.z + (dz / len) * 0.75;
      if (city.free(nx, nz)) {
        root.position.x = nx;
        root.position.z = nz;
        root.position.y = city.height(nx, nz);
      }
      if (enemyHp <= 0) {
        state = 'victory';
        ringMat.color.setHex(0xffd35a);
        statusMsg = 'Vitória! Você derrotou o Soldado Real (+150 siclos)!';
        onReward(150);
      } else {
        statusMsg = `Golpe de espada! -25 HP no soldado (${enemyHp} restante)`;
      }
    } else {
      statusMsg = 'Muito longe! Aproxime-se do soldado para acertar.';
    }
    return true;
  }

  atkBtn.onclick = () => {
    window.dispatchEvent(new CustomEvent('daniel-attack'));
  };
  rematchBtn.onclick = () => {
    resetDuel();
  };

  return {
    root,
    playerAttack,
    resetDuel,
    hideHud() { hud.hidden = true; },
    update(dt, t, playerPos, playerJumpY = 0) {
      const dx = playerPos.x - root.position.x;
      const dz = playerPos.z - root.position.z;
      const dist = Math.hypot(dx, dz);

      // Hit flash feedback
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - dt);
        for (const m of hitMats) {
          if (m.emissive) {
            m.emissive.setHex(flashTimer > 0 ? 0xaa2211 : 0x000000);
            m.emissiveIntensity = flashTimer > 0 ? 0.85 : 0;
          }
        }
      }

      if (state === 'victory') {
        actor.rotation.x = T.MathUtils.lerp(actor.rotation.x, -0.55, Math.min(1, dt * 6));
        actor.position.y = T.MathUtils.lerp(actor.position.y, -0.35, Math.min(1, dt * 6));
        syncHud(dist);
        return;
      }

      if (state === 'defeat') {
        resetTimer -= dt;
        if (resetTimer <= 0) resetDuel();
        syncHud(dist);
        return;
      }

      // Face Daniel when within 16m
      if (dist < 16) {
        const targetYaw = loadedModel ? Math.atan2(dx, dz) : Math.atan2(dx, dz);
        actor.rotation.y = targetYaw;
      }

      // Engage when Daniel gets close
      if (dist < 11 && state === 'ready') {
        state = 'fighting';
        statusMsg = 'O Soldado Real entrou em combate! Ataque com F ou Clique.';
      }

      if (state === 'fighting') {
        // Move toward Daniel if beyond melee range
        if (dist > 2.15 && dist < 16) {
          const speed = 2.6;
          const step = Math.min(dist - 2.0, speed * dt);
          const nx = root.position.x + (dx / dist) * step;
          const nz = root.position.z + (dz / dist) * step;
          if (city.free(nx, nz)) {
            root.position.x = nx;
            root.position.z = nz;
            root.position.y = city.height(nx, nz);
          }
        }

        // Soldier attack cycle
        if (enemyWindup > 0) {
          enemyWindup -= dt;
          const swing = Math.sin((1 - enemyWindup / 0.45) * Math.PI);
          fallbackSwordPivot.rotation.x = -1.2 * swing;
          if (rightArmBone) rightArmBone.rotation.x = -1.2 * swing;
          if (enemyWindup <= 0) {
            fallbackSwordPivot.rotation.x = 0;
            if (rightArmBone) rightArmBone.rotation.x = 0;
            if (dist <= 2.75) {
              if (playerJumpY > 0.25) {
                statusMsg = 'Esquiva no salto! O golpe do soldado errou!';
              } else {
                playerHp = Math.max(0, playerHp - 15);
                if (playerHp <= 0) {
                  state = 'defeat';
                  resetTimer = 2.4;
                  statusMsg = 'Daniel recuou ferido! Recuperando fôlego...';
                } else {
                  statusMsg = `O soldado acertou! -15 HP (Daniel: ${playerHp} HP)`;
                }
              }
            }
          }
        } else {
          enemyCooldown -= dt;
          if (enemyCooldown <= 0 && dist <= 2.75) {
            enemyWindup = 0.45;
            enemyCooldown = 1.65;
            statusMsg = 'Cuidado! O soldado vai atacar — pule (Espaço) ou contra-ataque!';
          }
        }
      } else {
        // Subtle guard breathing
        actor.position.y = Math.sin(t * 2.2) * 0.02;
      }

      syncHud(dist);
    }
  };
}
