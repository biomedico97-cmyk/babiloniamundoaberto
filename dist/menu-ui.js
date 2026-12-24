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
import {writeSave,validateSave} from './game-save.js';
import * as missions from './missions.js?v=550';
const $=id=>document.getElementById(id);
const view=$('view'), panel=$('panel'), start=$('start'), err=$('error');
// ... existing code continues ...

// Add mission support after existing code - HUD objective update
function updateMissionObjective() {
  const objectiveText = missions.getObjectiveText();
  const $objective = $('#objective');
  if (objectiveText) {
    $objective.textContent = objectiveText;
    $objective.hidden = false;
  } else {
    $objective.hidden = true;
  }
}

// Call updateMissionObjective when save changes or mission starts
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

// In the game initialization, start first mission after loading save
function restoreGame(s) {
  // ... existing code ...
  // Load mission state from save
  currentMission = missions.loadMissionState(s);
  // Update HUD objective
  updateMissionObjective();
}

// In setActive, after game starts
function enterGame() {
  sessionStarted = true;
  setActive(true);
  // ... existing code ...
  // Start mission if not already started
  if (!missions.getMissionProgress()['first_mission']) {
    startMission('first_mission');
  }
  updateMissionObjective();
}

// Add mission start button to menu or auto-start
function startMission(missionId) {
  const mission = missions.startMission(missionId);
  updateMissionObjective();
  // Could show a mission intro here
}

// Expose mission functions for use in interact and other systems
window.missions = missions;

// Call updateMissionObjective when interacting with NPCs or locations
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

  // Check if this interaction advances a mission objective
  if (currentMission) {
    // Example: if near an artifact, collect it
    if (l.title.includes('artefato') || l.title.includes('Artefato')) {
      missions.advanceObjective('artifacts');
      updateMissionObjective();
    }
    // Example: if near the archaeologist NPC
    if (l.title.includes('Arqueólogo') || l.title.includes('arqueólogo')) {
      missions.advanceObjective('report_archaeologist');
      updateMissionObjective();
    }
    // Check if mission complete
    if (missions.isMissionComplete()) {
      const rewards = missions.completeMission();
      // Show rewards to player
      alert(`Missão completa! Recompensa: ${rewards.experience} XP + ${rewards.items.join(', ')}`);
      resetMissionProgress();
    }
  }
}

// ... rest of existing code ...
updateMissionObjective();