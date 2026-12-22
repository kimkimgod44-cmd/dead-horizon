// CLONE XIT - Habilidades por uso: suben haciendo la acción, con efecto real en el juego
const K = 'cloneXit.skills.v1';
export const SKILLS = {
  punteria:      { icon: '🎯', name: 'Puntería', desc: 'Menos retroceso y dispersión al disparar', per: '−2,2 % retroceso por nivel', how: 'Elimina infectados (más con disparos a la cabeza)' },
  resistencia:   { icon: '🫁', name: 'Resistencia', desc: 'Recuperas el aliento más rápido al correr', per: '+3 % recuperación por nivel', how: 'Corre' },
  supervivencia: { icon: '🛡️', name: 'Supervivencia', desc: 'Menos probabilidad de sangrar y heridas más leves', per: '−3 % sangrado por nivel', how: 'Recibe daño y sobrevive' },
  manos:         { icon: '🧤', name: 'Manos rápidas', desc: 'Recargas más rápido', per: '−2,5 % tiempo de recarga por nivel', how: 'Recarga tus armas' },
  sigilo:        { icon: '🥷', name: 'Sigilo', desc: 'Tus pasos hacen menos ruido y atraen menos infectados', per: '−2,5 % ruido de pasos por nivel', how: 'Muévete agachado' },
  fuerza:        { icon: '💪', name: 'Carga', desc: 'Puedes llevar más peso en la mochila', per: '+1 kg de capacidad por nivel', how: 'Camina cargando más de 20 kg' },
  agilidad:      { icon: '👟', name: 'Agilidad', desc: 'Te mueves más rápido', per: '+0,8 % velocidad por nivel', how: 'Corre y salta' },
  cuerpo:        { icon: '🔪', name: 'Cuerpo a cuerpo', desc: 'Más daño con armas blancas', per: '+2,5 % daño por nivel', how: 'Golpea infectados con arma blanca' },
  medicina:      { icon: '🩹', name: 'Primeros auxilios', desc: 'Vendas y botiquines curan más', per: '+3 % curación por nivel', how: 'Usa vendas y botiquines' },
  metabolismo:   { icon: '🍖', name: 'Metabolismo', desc: 'El hambre y la sed suben más despacio', per: '−2,5 % hambre y sed por nivel', how: 'Come y bebe' },
  carronero:     { icon: '📦', name: 'Carroñero', desc: 'Más probabilidad de botín extra en las cajas', per: '+4 % de botín extra por nivel', how: 'Abre cajas de botín' },
  ojo:           { icon: '🦅', name: 'Ojo de águila', desc: 'La asistencia de puntería llega más lejos de tu mira', per: '+3 % radio y fuerza de asistencia por nivel', how: 'Acierta disparos a más de 25 m' }
};
const need = (lvl) => 60 + lvl * 45;
const MAX = 20;
// Rangos: cada rango alcanzado mejora un 10 % todos los efectos de esa habilidad
export const RANKS = [
  { name: 'Novato', at: 0, color: '#9aa69b' },
  { name: 'Aprendiz', at: 5, color: '#7fe0c0' },
  { name: 'Experto', at: 10, color: '#6fa8ff' },
  { name: 'Maestro', at: 15, color: '#c58bff' },
  { name: 'Leyenda', at: 20, color: '#ffd453' }
];
export const rankIndex = (lvl) => RANKS.reduce((a, r, i) => (lvl >= r.at ? i : a), 0);

export class Skills {
  constructor(game) {
    this.game = game;
    this.data = {};
    for (const k of Object.keys(SKILLS)) this.data[k] = { xp: 0, lvl: 0 };
    try { const s = JSON.parse(localStorage.getItem(K) || 'null'); if (s) for (const k of Object.keys(this.data)) if (s[k]) this.data[k] = { xp: +s[k].xp || 0, lvl: Math.min(MAX, +s[k].lvl || 0) }; } catch (e) { /* sin datos */ }
    this._saveT = 0;
    this.apply();
    this.bindUI();
  }

  save() { try { localStorage.setItem(K, JSON.stringify(this.data)); } catch (e) { /* sin almacenamiento */ } }
  lvl(id) { return (this.data[id] || {}).lvl || 0; }
  rank(id) { return rankIndex(this.lvl(id)); }
  // Nivel efectivo: el nivel base multiplicado por la mejora del rango (+10 % por rango)
  eff(id) { return this.lvl(id) * (1 + 0.1 * this.rank(id)); }
  mult(id) { return 1 + this.eff(id) * 0.03; }

  add(id, xp) {
    const d = this.data[id]; if (!d || d.lvl >= MAX) return;
    d.xp += xp;
    let up = false;
    while (d.lvl < MAX && d.xp >= need(d.lvl)) {
      d.xp -= need(d.lvl); d.lvl++; up = true;
      const d3 = this.game.depth3;
      const newRank = RANKS.find((r) => r.at === d.lvl);
      if (d3 && d3.showToast) {
        if (newRank && d.lvl > 0) d3.showToast(`🏅 ${SKILLS[id].icon} ${SKILLS[id].name}: ¡rango ${newRank.name.toUpperCase()}! Sus efectos mejoran un 10 % más`, 5500);
        else d3.showToast(`${SKILLS[id].icon} ${SKILLS[id].name} nivel ${d.lvl}: ${SKILLS[id].per}`, 3500);
      }
    }
    if (up) { this.apply(); this.save(); this.render(); }
    else this._dirty = true;
  }

  // Aplica los efectos donde el juego los lee
  apply() {
    const g = this.game, p = g.player; if (!p) return;
    const e = (id) => this.eff(id);
    p.recoilMult = Math.max(0.45, 1 - e('punteria') * 0.022);
    p.staminaRegenMult = this.mult('resistencia');
    p.bleedResist = Math.min(0.7, e('supervivencia') * 0.03);
    p.reloadMult = Math.max(0.35, 1 - e('manos') * 0.025);
    p.stealthMult = Math.max(0.3, 1 - e('sigilo') * 0.025);
    p.skillSpeed = 1 + e('agilidad') * 0.008;
    p.meleeMult = 1 + e('cuerpo') * 0.025;
    p.healMult = 1 + e('medicina') * 0.03;
    p.metabolismMult = Math.max(0.35, 1 - e('metabolismo') * 0.025);
    p.lootBonus = Math.min(0.9, e('carronero') * 0.04);
    const eq = g.equipment;
    if (eq && typeof eq.baseWeight === 'number') {
      if (eq._skillBase === undefined) eq._skillBase = eq.baseWeight;
      eq.baseWeight = eq._skillBase + Math.round(e('fuerza'));
      if (eq.apply) eq.apply();
    }
  }

  // XP por tiempo (se llama cada fotograma)
  update(dt) {
    const g = this.game, p = g.player;
    if (!p || !p.alive || g.state !== 'playing') return;
    const v = p.velocity ? Math.hypot(p.velocity.x, p.velocity.z) : 0;
    if (v > 0.5) {
      if (p.crouching) this.add('sigilo', dt * 2.2);
      if (g.inventory && g.inventory.weight > 20) this.add('fuerza', dt * 1.6);
      if (g.input && g.input.sprinting) { this.add('resistencia', dt * 3.5); this.add('agilidad', dt * 2.2); }
    }
    this._saveT += dt;
    if (this._saveT > 20) { this._saveT = 0; if (this._dirty) { this._dirty = false; this.save(); } }
  }

  onKill(headshot) { this.add('punteria', headshot ? 9 : 4); }
  onSprint(dt) { this.add('resistencia', dt * 3.5); }
  onHurt() { this.add('supervivencia', 3); }
  onReload() { this.add('manos', 6); }
  onMelee(hits) { if (hits > 0) this.add('cuerpo', 5 * hits); }
  onHeal() { this.add('medicina', 14); }
  onEat() { this.add('metabolismo', 10); }
  onLoot() { this.add('carronero', 12); }
  onFarHit() { this.add('ojo', 5); }
  onJump() { this.add('agilidad', 1.5); }

  // ----------------------------------------------------------------- pantalla
  bindUI() {
    const btn = document.getElementById('btn-skills');
    if (btn) btn.addEventListener('click', () => { this.render(); const g = this.game; if (g.showScreen) g.showScreen('skills'); });
  }

  render() {
    const box = document.getElementById('skills-list');
    if (!box) return;
    const total = Object.keys(SKILLS).reduce((a, k) => a + this.lvl(k), 0);
    const sum = document.getElementById('skills-total');
    if (sum) sum.textContent = `Nivel total ${total} / ${Object.keys(SKILLS).length * MAX}`;
    box.innerHTML = Object.entries(SKILLS).map(([id, s]) => {
      const d = this.data[id];
      const maxed = d.lvl >= MAX;
      const pct = maxed ? 100 : Math.round((d.xp / need(d.lvl)) * 100);
      const ri = rankIndex(d.lvl);
      const rk = RANKS[ri];
      const nx = RANKS[ri + 1];
      const mult = (1 + 0.1 * ri).toFixed(1).replace('.', ',');
      const pips = RANKS.slice(1).map((r, i) => `<u class="${ri > i ? 'on' : ''}" style="${ri > i ? 'background:' + r.color : ''}"></u>`).join('');
      return `<div class="sk-card ${maxed ? 'maxed' : ''}" style="--rk:${rk.color}">
        <span class="sk-icon">${s.icon}</span>
        <div class="sk-body">
          <div class="sk-top"><b>${s.name}</b><em>${maxed ? 'MÁX' : 'Nv ' + d.lvl + ' / ' + MAX}</em></div>
          <div class="sk-rank"><span class="sk-badge">${rk.name}</span><span class="sk-pips">${pips}</span><small>Efectos ×${mult}</small></div>
          <small>${s.desc}</small>
          <div class="sk-bar"><i style="width:${pct}%"></i></div>
          <small class="sk-meta">Por nivel: ${s.per} · Sube: ${s.how}${nx ? ' · Próximo rango (' + nx.name + '): nivel ' + nx.at : ''}</small>
        </div></div>`;
    }).join('');
  }
}
