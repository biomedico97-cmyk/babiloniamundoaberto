// Mission system for Babilônia — A História de Daniel
// Defines missions, objective tracking, save/load, and HUD updates.

export const missions = {
  // Mission definitions
  definitions: {
    mission_1: {
      id: 'mission_1',
      title: 'Explorar Babilônia',
      description: 'Colete 3 artefatos, resolva o puzzle da porta de Ishtar e entregue ao NPC Arqueólogo.',
      objectives: [
        { type: 'collect', item: 'artefato', amount: 3, current: 0 },
        { type: 'puzzle', target: 'porta_ishtar', completed: false },
        { type: 'report', npc: 'arqueologo', completed: false }
      ],
      reward: { experience: 500, items: ['item_raro'] }
    },
    mission_2: {
      id: 'mission_2',
      title: 'Desafio do Templo',
      description: 'Navegue pelos corredores secretos, desative 3 armadilhas de pressão, defenda o guardião do templo e retorne o artefato ao NPC Sacerdote.',
      objectives: [
        { type: 'navigate', target: 'corredores_secretos', completed: false },
        { type: 'disarm', amount: 3, current: 0 },
        { type: 'defeat', target: 'guardiao_templo', completed: false },
        { type: 'return', npc: 'sacerdote', completed: false }
      ],
      reward: { experience: 750, items: ['chave_mestra'] }
    },
    mission_3: {
      id: 'mission_3',
      title: 'A Fera de Babilônia',
      description: 'Um leão alado selvagem está atacando cidadãos. Investigue a Praça do Povo, invente a Rede de Bronze no Mercado, rastreie a fera na Ponte Real, capture-a viva nos Armazéns do Porto e entregue-a ao Palácio Real.',
      objectives: [
        { type: 'navigate', target: 'praca_do_povo', completed: false },
        { type: 'puzzle', target: 'rede_de_bronze', completed: false },
        { type: 'navigate', target: 'ponte_real', completed: false },
        { type: 'capture', target: 'leao_selvagem', completed: false },
        { type: 'report', npc: 'guarda_palacio', completed: false }
      ],
      reward: { experience: 1000, items: ['rede_de_bronze', '500_siclos'] }
    }
  },

  // Current active mission state
  current: null,

  // Start a mission by ID
  startMission(missionId) {
    const def = this.definitions[missionId];
    if (!def) { console.warn('Missão desconhecida:', missionId); return; }
    this.current = {
      id: missionId,
      title: def.title,
      description: def.description,
      objectives: def.objectives.map(o => ({ ...o, completed: false })),
      reward: def.reward
    };
    this.updateHUD();
    console.log('Missão iniciada:', this.current.title);
  },

  // Update an objective (called from game systems)
  updateObjective(objectiveType, progress = {}) {
    if (!this.current) return;
    for (const obj of this.current.objectives) {
      if (obj.type === objectiveType) {
        if ('current' in obj) {
          obj.current = (obj.current || 0) + (progress.amount || 1);
          if (obj.current >= obj.amount) obj.completed = true;
        } else if ('target' in obj) {
          // puzzle/npc objectives set to true when triggered
          obj.completed = progress.completed === true;
        } else if ('npc' in obj) {
          obj.completed = progress.npcSpoke === true;
        }
      }
    }
    this.updateHUD();
    this.checkCompletion();
  },

  // Check if all objectives complete
  checkCompletion() {
    if (!this.current) return;
    const allDone = this.current.objectives.every(o => o.completed);
    if (allDone) {
      this.completeMission();
    }
  },

  // Mark mission complete, show reward, reset
  completeMission() {
    if (!this.current) return;
    const { experience, items } = this.current.reward;
    alert(`Missão concluída: ${this.current.title}\nExperiência +${experience}\nItens: ${items.join(', ')}`);
    // Here you could add XP grant, item give, etc.
    this.current = null;
    this.updateHUD();
    console.log('Missão completada:', this.current?.title);
  },

  // Update the HUD #objective element
  updateHUD() {
    const objEl = document.getElementById('objective');
    if (!objEl) return;
    if (!this.current) {
      objEl.hidden = true;
      return;
    }
    objEl.hidden = false;
    // Show first incomplete objective or summary
    const incomplete = this.current.objectives.find(o => !o.completed);
    if (incomplete) {
      objEl.textContent = this._objectiveText(incomplete);
    } else {
      objEl.textContent = `Missão concluída: ${this.current.title}`;
    }
  },

  _objectiveText(obj) {
    if (obj.type === 'collect') {
      return `Coletar ${obj.amount - (obj.current || 0)} mais ${obj.item}`;
    }
    if (obj.type === 'disarm') {
      return `Desarmar ${obj.amount - (obj.current || 0)} armadilhas`;
    }
    if (obj.type === 'defeat') {
      return `Derrotar o ${obj.target}`;
    }
    if (obj.type === 'navigate') {
      return `Explorar os ${obj.target}`;
    }
    if (obj.type === 'puzzle') {
      return `Resolver o puzzle da ${obj.target}`;
    }
    if (obj.type === 'report') {
      return `Reportar ao NPC ${obj.npc}`;
    }
    return 'Objetivo';
  }
};

// Auto-start the first mission when the game starts (if desired)
// window.addEventListener('load', () => { window.missions.startMission('mission_1'); });

// Expose for global access
if (typeof window !== 'undefined') {
  window.missions = missions;
}
