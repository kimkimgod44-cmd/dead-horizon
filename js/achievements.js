// CLONE XIT - Logros con recompensa en monedas
const K = 'cloneXit.achv95.v1';
const $ = (id) => document.getElementById(id);

const fmt = (n) => Math.floor(n).toLocaleString('es');
export const ACHIEVEMENTS = [
  { id: 'k10', icon: '💀', name: 'Primera sangre', desc: 'Elimina 10 infectados', target: 10, reward: 30, get: (c) => c.s.kills },
  { id: 'k100', icon: '☠️', name: 'Cazador', desc: 'Elimina 100 infectados', target: 100, reward: 80, get: (c) => c.s.kills },
  { id: 'k500', icon: '⚔️', name: 'Exterminador', desc: 'Elimina 500 infectados', target: 500, reward: 200, get: (c) => c.s.kills },
  { id: 'k2000', icon: '👑', name: 'Plaga viviente', desc: 'Elimina 2.000 infectados', target: 2000, reward: 600, get: (c) => c.s.kills },
  { id: 'bk25', icon: '🔥', name: 'Racha', desc: '25 bajas en una sola partida', target: 25, reward: 120, get: (c) => c.s.bestKills },
  { id: 'v1', icon: '🚁', name: 'Extracción', desc: 'Gana una partida', target: 1, reward: 100, get: (c) => c.s.victories },
  { id: 'v10', icon: '🏆', name: 'Superviviente nato', desc: 'Gana 10 partidas', target: 10, reward: 400, get: (c) => c.s.victories },
  { id: 'd3', icon: '🌅', name: 'Tres amaneceres', desc: 'Sobrevive 3 días seguidos', target: 3, reward: 50, get: (c) => c.s.maxDays },
  { id: 'd7', icon: '📅', name: 'Una semana', desc: 'Sobrevive 7 días seguidos', target: 7, reward: 150, get: (c) => c.s.maxDays },
  { id: 'd15', icon: '🗓️', name: 'Medio mes', desc: 'Sobrevive 15 días seguidos', target: 15, reward: 450, get: (c) => c.s.maxDays },
  { id: 'm5', icon: '🎮', name: 'Constante', desc: 'Juega 5 partidas', target: 5, reward: 40, get: (c) => c.s.matches },
  { id: 'm25', icon: '🕹️', name: 'Veterano', desc: 'Juega 25 partidas', target: 25, reward: 160, get: (c) => c.s.matches },
  { id: 'dist5', icon: '🧭', name: 'Explorador', desc: 'Recorre 5 km', target: 5000, reward: 60, fmt: (v) => (v / 1000).toFixed(1) + ' km', get: (c) => c.s.distance },
  { id: 'dist25', icon: '🗺️', name: 'Nómada', desc: 'Recorre 25 km', target: 25000, reward: 220, fmt: (v) => (v / 1000).toFixed(1) + ' km', get: (c) => c.s.distance },
  { id: 'time1', icon: '⏱️', name: 'Una hora viva', desc: 'Acumula 1 hora de juego', target: 3600, reward: 90, fmt: (v) => Math.floor(v / 60) + ' min', get: (c) => c.s.timeTotal },
  { id: 'time10', icon: '⌛', name: 'Diez horas', desc: 'Acumula 10 horas de juego', target: 36000, reward: 500, fmt: (v) => (v / 3600).toFixed(1) + ' h', get: (c) => c.s.timeTotal },
  { id: 'gun5', icon: '🔫', name: 'Coleccionista', desc: 'Consigue 5 armas distintas', target: 5, reward: 70, get: (c) => c.guns },
  { id: 'gun25', icon: '🧰', name: 'Arsenal', desc: 'Consigue 25 armas distintas', target: 25, reward: 300, get: (c) => c.guns },
  { id: 'sk10', icon: '🧠', name: 'Rango Experto', desc: 'Lleva una habilidad al nivel 10', target: 10, reward: 100, get: (c) => c.maxSkill },
  { id: 'sk20', icon: '🏅', name: 'Leyenda', desc: 'Lleva una habilidad al nivel 20', target: 20, reward: 350, get: (c) => c.maxSkill },
  { id: 'sk60', icon: '📈', name: 'Todoterreno', desc: 'Suma 60 niveles entre todas tus habilidades', target: 60, reward: 250, get: (c) => c.totalSkill },
  { id: 'boss1', icon: '☠️', name: 'Matajefes', desc: 'Derrota a un jefe zombi', target: 1, reward: 250, get: (c) => c.bosses },
  { id: 'boss5', icon: '👹', name: 'Pesadilla', desc: 'Derrota a 5 jefes zombi', target: 5, reward: 900, get: (c) => c.bosses },
  { id: 'nv', icon: '🌙', name: 'Ojos en la noche', desc: 'Desbloquea la mira nocturna', target: 1, reward: 80, get: (c) => c.nv },
  { id: 'sup', icon: '🔇', name: 'Cazador silencioso', desc: 'Instala el silenciador universal', target: 1, reward: 80, get: (c) => c.sup }
];

export class Achievements {

  // ---- logros en la nube (cuenta con sesión) ----
  _apiBase() { return localStorage.getItem('deadHorizon.apiUrl') || 'https://zombi-servidor.onrender.com'; }
  _token() { try { return localStorage.getItem('deadHorizon.authToken'); } catch (e) { return null; } }
  async loadCloud() {
    const t = this._token();
    if (!t) return;
    try {
      const r = await fetch(`${this._apiBase()}/api/data/${encodeURIComponent(K)}`, { headers: { Authorization: `Bearer ${t}` } });
      const j = await r.json();
      if (j && j.value && typeof j.value === 'object') {
        for (const k of Object.keys(j.value)) if (!this.done[k]) this.done[k] = j.value[k];
        try { localStorage.setItem(K, JSON.stringify(this.done)); } catch (e) { /* sin almacenamiento */ }
        this.render();
      }
    } catch (e) { /* sin conexión */ }
  }
  saveCloud() {
    const t = this._token();
    if (!t) return;
    fetch(`${this._apiBase()}/api/data/${encodeURIComponent(K)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
      body: JSON.stringify({ value: this.done })
    }).catch(() => { /* sin conexión */ });
  }

  constructor(game) {
    this.game = game;
    this.done = {};
    try { this.done = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { /* sin datos */ }
    this.loadCloud();
    this.t = 4;
    const btn = $('btn-achievements');
    if (btn) btn.addEventListener('click', () => { this.check(false); this.render(); game.showScreen('achievements'); });
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-screen-open="achievements"]')) this.render();
    });
  }

  ctx() {
    const g = this.game, lobby = g.lobby || {};
    const s = Object.assign({ kills: 0, victories: 0, bestKills: 0, maxDays: 0, matches: 0, distance: 0, timeTotal: 0 }, lobby.stats || {});
    const sk = g.skills ? Object.values(g.skills.data) : [];
    return {
      s,
      guns: lobby.ownedCount ? lobby.ownedCount() : 0,
      maxSkill: sk.reduce((a, d) => Math.max(a, d.lvl), 0),
      totalSkill: sk.reduce((a, d) => a + d.lvl, 0),
      bosses: g.bosses ? g.bosses.killed : 0,
      nv: g.sights && g.sights.nvUnlocked ? 1 : 0,
      sup: g.fireModes && g.fireModes.unlocked ? 1 : 0
    };
  }

  // Concede las recompensas de los logros completados
  check(announce = true) {
    const g = this.game, c = this.ctx();
    let gained = 0;
    for (const a of ACHIEVEMENTS) {
      if (this.done[a.id]) continue;
      if (a.get(c) >= a.target) {
        this.done[a.id] = Date.now();
        gained += a.reward;
        if (announce && g.depth3 && g.depth3.showToast) g.depth3.showToast(`🏆 Logro: ${a.name} · +${a.reward} monedas`, 5000);
      }
    }
    if (gained > 0 && g.lobby && g.lobby.setCoins) {
      g.lobby.setCoins(g.lobby.coins + gained);
      try { localStorage.setItem(K, JSON.stringify(this.done)); } catch (e) { /* sin almacenamiento */ }
      this.saveCloud();
      this.render();
    }
  }

  update(dt) {
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 6;
    this.check(true);
  }

  render() {
    const box = $('ach-list');
    if (!box) return;
    const c = this.ctx();
    const total = ACHIEVEMENTS.length;
    const n = ACHIEVEMENTS.filter((a) => this.done[a.id]).length;
    const sum = $('ach-total'); if (sum) sum.textContent = `${n} / ${total} logros`;
    const coins = ACHIEVEMENTS.filter((a) => this.done[a.id]).reduce((x, a) => x + a.reward, 0);
    const cs = $('ach-coins'); if (cs) cs.textContent = `🪙 ${fmt(coins)} ganadas con logros`;
    box.innerHTML = ACHIEVEMENTS.map((a) => {
      const v = Math.min(a.target, a.get(c));
      const ok = !!this.done[a.id];
      const pct = Math.round((v / a.target) * 100);
      const f = a.fmt || ((x) => fmt(x));
      return `<div class="ach-card ${ok ? 'done' : ''}">
        <span class="ach-icon">${ok ? '✅' : a.icon}</span>
        <div class="ach-body">
          <div class="ach-top"><b>${a.name}</b><em>🪙 ${a.reward}</em></div>
          <small>${a.desc}</small>
          <div class="ach-bar"><i style="width:${pct}%"></i></div>
          <small class="ach-meta">${ok ? 'Completado' : f(v) + ' / ' + f(a.target)}</small>
        </div></div>`;
    }).join('');
  }
}
