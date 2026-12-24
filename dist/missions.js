// Missions system for Babilônia — A História de Daniel
// Version: 5.5 · MISSÕES

export const MISSIONS = [
  {
    id: 'mission_1',
    title: 'Explorar Babilônia',
    description: 'Explore a cidade antiga de Babilônia, colete artefatos e resolva puzzles para desbloquear a próxima área.',
    objectives: [
      { id: 'artifacts', text: 'Encontrar 3 artefatos dispersos', target: 3, current: 0 },
      { id: 'ishtar_puzzle', text: 'Resolver o puzzle da porta de Ishtar', target: 1, current: 0 },
      { id: 'report_archaeologist', text: 'Reportar ao NPC Arqueólogo', target: 1, current: 0 }
    ],
    rewards: { experience: 500, items: ['item_raro'] },
    difficulty: 'fácil'
  },
  {
    id: 'mission_2',
    title: 'Desafio do Templo',
    description: 'Infiltrar-se no templo antigo, evitar armadilhas e recuperar o artefato sagrado.',
    objectives: [
      { id: 'navigate_corridors', text: 'Navegar pelos corredores secretos', target: 1, current: 0 },
      { id: 'disarm_traps', text: 'Desativar três armadilhas de pressão', target: 3, current: 0 },
      { id: 'defeat_guardian', text: 'Derrotar o guardião do templo', target: 1, current: 0 },
      { id: 'return_artifact', text: 'Retornar o artefato ao NPC Sacerdote', target: 1, current: 0 }
    ],
    rewards: { experience: 750, items: ['chave_mestra'] },
    difficulty: 'médio'
  }
];

export const FIRST_MISSION = {
  id: 'first_mission',
  title: 'Primeira Missão',
  description: 'Introduza o jogador ao mundo do jogo.',
  objectives: [
    { id: 'collect_coins', text: 'Coletar 5 moedas', target: 5, current: 0 },
    { id: 'move_to_city', text: 'Ir para a cidade', target: 1, current: 0 }
  ],
  rewards: { experience: 100, items: ['capa_básica'] },
  difficulty: 'fácil'
};

// Mission state
let currentMission = null;
let missionProgress = {};

export function loadMissionState(save) {
  if (save && save.missionProgress) {
    missionProgress = save.missionProgress;
  }
  if (save && save.currentMissionId) {
    currentMission = MISSIONS.find(m => m.id === save.currentMissionId) || FIRST_MISSION;
  } else {
    currentMission = FIRST_MISSION;
  }
  return currentMission;
}

export function startMission(missionId) {
  const mission = MISSIONS.find(m => m.id === missionId) || FIRST_MISSION;
  currentMission = { ...mission, objectives: mission.objectives.map(o => ({ ...o, current: 0 })) };
  missionProgress[missionId] = currentMission;
  return currentMission;
}

export function getCurrentMission() {
  return currentMission;
}

export function getObjectiveText() {
  if (!currentMission) return '';
  const incomplete = currentMission.objectives.find(o => o.current < o.target);
  if (incomplete) {
    return `${currentMission.title}: ${incomplete.text} (${incomplete.current}/${incomplete.target})`;
  }
  return `${currentMission.title}: Completa!`;
}

export function advanceObjective(objectiveId, amount = 1) {
  if (!currentMission) return false;
  const obj = currentMission.objectives.find(o => o.id === objectiveId);
  if (!obj) return false;
  obj.current = Math.min(obj.target, obj.current + amount);
  missionProgress[currentMission.id] = currentMission;
  return true;
}

export function isObjectiveComplete(objectiveId) {
  if (!currentMission) return false;
  const obj = currentMission.objectives.find(o => o.id === objectiveId);
  return obj && obj.current >= obj.target;
}

export function isMissionComplete() {
  if (!currentMission) return false;
  return currentMission.objectives.every(o => o.current >= o.target);
}

export function getMissionProgress() {
  return missionProgress;
}

export function completeMission() {
  if (!currentMission) return null;
  const rewards = currentMission.rewards;
  // Return rewards for the game to apply
  return rewards;
}

export function resetMissionProgress() {
  currentMission = FIRST_MISSION;
  missionProgress = {};
  return currentMission;
}
