import {createControls} from './controls.js?v=543';
import {createMultiplayer} from './multiplayer.js';
import {createAAA,radianceSky,normalFromHeight} from './aaa-render.js';
import {createCinematic} from "./cinematic.js?v=545";
import * as THREE from './vendor/three.module.js';
import {createPoolWater,poolStone,poolLightGLSL} from './pool-water.js?v=41';
import {loadStaticGLB} from './vendor/static-glb.js';
import {createBirdFlocks,skyState} from './world-life.js';
import {loadDaniel} from './daniel.js?v=43';
import {loadNoblewoman} from './noblewoman.js';
import {noblemanProfile} from './npc-dialogue.js';
import {createSocialDirector,dialogueFor,purchaseOffer} from './npc-dialogue.js';
import {POOL,poolState,jumpHeight,diveStep} from './pool-motion.js';
import {createGardens} from './gardens.js?v=41';
import {createMarket} from './market.js?v=41';
import {loadCitizens} from './citizens.js';
import {createOriginalMarket} from './original-market.js';
import {createRoyalHall,palaceGround,HALL_FLOOR} from './royal-hall.js?v=50';
import {hallShaftGLSL} from './royal-lighting.js';
import {createCity} from './city.js';
import {createCityLife,loadCityVariants} from './city-life.js';
import {createTorch,prepareForgeFire,setForgeQuality} from './torch-fire.js?v=41';
import {createArcaneEncounter} from './arcane-vfx.js?v=42';
import {createGuardianSplatPilot} from './guardian-splats.js';
import {configureMenu,setMenuError,markSave,setLocation,showMenu,hideMenu,applySettings,getSettings} from './menu-ui.js';
import {writeSave,validateSave} from './game-save.js';
import * as missions from './missions.js?v=550';
const $=id=>document.getElementById(id);
const view=$('view'), panel=$('panel'), start=$('start'), err=$('error');
// ... existing code continues ...

// Mission system integration - after existing variable declarations
let currentMission = missions.loadMissionState(saved);

// Update mission objective display
function updateMissionObjective() {
  const objectiveText = missions.getObjectiveText();
  $('objective').textContent = objectiveText;
  $('objective').hidden = !objectiveText;
}

// Modify saveProgress to include mission state
function saveProgress() {
  if (!sessionStarted) return;
  const data = {
    zone, position: player.toArray(), yaw, pitch, phase, phaseTarget, silver,
    inventory: [...inventory], purchases: [...npcPurchases],
    visited: Object.fromEntries(Object.entries(visited).map(([k, v]) => [k, [...v]])), invitation,
    objective: $('objective').hidden ? '' : $('objective').textContent,
    missionId: currentMission?.id,
    missionProgress: missions.getMissionProgress()
  };
  const ok = writeSave(data);
  markSave(validateSave({...data, version: 1, updated: Date.now()}), ok);
}

// Modify restoreGame to load mission state
function restoreGame(s) {
  resetPositions();
  const p = new THREE.Vector3(...s.position);
  switchZone(s.zone, p, s.yaw);
  if (!free(player.x, player.z)) switchZone(s.zone, initialPositions[s.zone], s.yaw);
  pitch = s.pitch;
  phase = s.phase;
  phaseTarget = s.phaseTarget;
  lastPhase = -1;
  holdTime = 0;
  $('time').textContent = phaseTarget === 1 ? 'Amanhecer' : 'Anoitecer';
  silver = s.silver;
  inventory.clear();
  npcPurchases.clear();
  for (const x of s.inventory) inventory.set(...x);
  for (const x of s.purchases) npcPurchases.set(...x);
  for (const [k, v] of Object.entries(visited)) {
    v.clear();
    for (const x of s.visited[k]) v.add(x);
  }
  invitation = s.invitation;
  // Restore mission state
  currentMission = missions.loadMissionState(s);
  // Update HUD objective
  updateMissionObjective();
  // Restore objective text from save if no active mission
  if (!currentMission || !currentMission.objectives.length) {
    $('objective').textContent = s.objective || '';
    $('objective').hidden = !s.objective;
  }
  wallet();
  enterGame();
}

// Modify newGame to reset mission state
function newGame() {
  arcaneEnabled = false;
  for (const a of Object.values(arcane)) a.setActive(false);
  updateArcaneButton();
  silver = 20;
  inventory.clear();
  npcPurchases.clear();
  for (const v of Object.values(visited)) v.clear();
  invitation = false;
  missions.resetMissionProgress();
  currentMission = missions.FIRST_MISSION;
  $('objective').textContent = '';
  $('objective').hidden = true;
  phase = 0;
  phaseTarget = 0;
  lastPhase = -1;
  holdTime = 0;
  $('time').textContent = 'Anoitecer';
  switchZone('city', initialPositions.city, 0);
  resetPositions();
  wallet();
  enterGame();
  cinematic.start();
}

// Modify interact to advance mission objectives
function interact() {
  if (!active || cinematic.active || !$('journal').hidden || !$('city-map-dialog').hidden) return;
  const npc = socialNearest();
  if (npc) {
    openNpc(npc);
    return;
  }
  const l = near();
  if (!l) return;
  hideCall();
  $('journal-role').hidden = true;
  $('npc-replay').hidden = true;
  $('dialogue-choices').replaceChildren();
  $('close-journal').textContent = 'Continuar';
  visited[zone].add(l.title);
  if (usePortal(l)) return;
  $('journal-title').textContent = l.title;
  $('journal-text').textContent = l.text;
  offer = l.item ? l : null;
  $('buy').hidden = !offer;
  $('buy').disabled = !!offer && silver < offer.price;
  $('purchase-status').textContent = '';
  if (offer) $('buy').textContent = 'Comprar ' + offer.item + ' · ' + offer.price + ' siclos';
  $('journal').hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();

  // Advance mission objectives based on interaction
  if (currentMission) {
    // Collect artifacts
    if (l.title.includes('artefato') || l.title.includes('Artefato')) {
      missions.advanceObjective('artifacts');
      updateMissionObjective();
    }
    // Report to archaeologist NPC
    if (l.title.includes('Arqueólogo') || l.title.includes('arqueólogo')) {
      missions.advanceObjective('report_archaeologist');
      updateMissionObjective();
    }
    // Check if mission complete
    if (missions.isMissionComplete()) {
      const rewards = missions.completeMission();
      // Show rewards
      alert(`Missão completa! Recompensa: ${rewards.experience} XP + ${rewards.items.join(', ')}`);
      missions.resetMissionProgress();
      currentMission = missions.FIRST_MISSION;
      updateMissionObjective();
    }
  }
}

// ... rest of existing code, with modifications ...

// Initialize mission system after engine loads
updateMissionObjective();

// ... rest of the animate function and other code ...

// Export mission functions for use in other modules
window.missions = missions;
