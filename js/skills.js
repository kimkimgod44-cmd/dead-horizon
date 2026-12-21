// CLONE XIT - Habilidades por uso: suben haciendo la accion, con efecto real en el juego
const K = 'cloneXit.skills.v1';
export const SKILLS = {
  punteria: { name: 'Puntería', desc: 'Menos retroceso y dispersión al disparar' },
  resistencia: { name: 'Resistencia', desc: 'Recuperas el aliento más rápido al correr' },
  supervivencia: { name: 'Supervivencia', desc: 'Menos probabilidad de sangrar y heridas más leves' }
};
const need = (lvl) => 60 + lvl * 45;
const MAX = 20;

export class Skills {
  constructor(game) {
    this.game = game;
    this.data = { punteria: { xp: 0, lvl: 0 }, resistencia: { xp: 0, lvl: 0 }, supervivencia: { xp: 0, lvl: 0 } };
    try { const s = JSON.parse(localStorage.getItem(K) || 'null'); if (s) for (const k of Object.keys(this.data)) if (s[k]) this.data[k] = { xp: +s[k].xp || 0, lvl: +s[k].lvl || 0 }; } catch (e) { /* sin datos */ }
    this.apply();
  }

  save() { try { localStorage.setItem(K, JSON.stringify(this.data)); } catch (e) { /* sin almacenamiento */ } }
  lvl(id) { return (this.data[id] || {}).lvl || 0; }
  mult(id) { return 1 + this.lvl(id) * 0.03; }

  add(id, xp) {
    const d = this.data[id]; if (!d || d.lvl >= MAX) return;
    d.xp += xp;
    while (d.lvl < MAX && d.xp >= need(d.lvl)) {
      d.xp -= need(d.lvl); d.lvl++;
      const d3 = this.game.depth3;
      if (d3 && d3.showToast) d3.showToast(`${SKILLS[id].name} nivel ${d.lvl}: ${SKILLS[id].desc}`, 4000);
    }
    this.apply(); this.save();
  }

  // Aplica los efectos donde el jugador los lee
  apply() {
    const p = this.game.player; if (!p) return;
    p.recoilMult = Math.max(0.55, 1 - this.lvl('punteria') * 0.022);      // disparo más estable
    p.staminaRegenMult = this.mult('resistencia');                        // aliento
    p.bleedResist = Math.min(0.6, this.lvl('supervivencia') * 0.03);      // menos sangrado
  }

  onKill(headshot) { this.add('punteria', headshot ? 9 : 4); }
  onSprint(dt) { this.add('resistencia', dt * 3.5); }
  onHurt() { this.add('supervivencia', 3); }
}
