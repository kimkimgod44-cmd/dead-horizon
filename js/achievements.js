// CLONE XIT - Logros con recompensa en monedas
const K = 'cloneXit.achv95.v1';
const $ = (id) => document.getElementById(id);

const fmt = (n) => Math.floor(n).toLocaleString('es');
export const TIERS = { common: { name: 'COMÚN', color: '#cd8b4a' }, medium: { name: 'MEDIO', color: '#cfd8dc' }, hard: { name: 'DIFÍCIL', color: '#ffd453' } };
export const ACHIEVEMENTS = [
  { id: 'a01', img: 'assets/ach/a01.png', tier: 'common', name: "Primera sangre", desc: "Elimina 10 infectados", target: 10, reward: 10, get: (c) => c.s.kills },
  { id: 'a02', img: 'assets/ach/a02.png', tier: 'common', name: "Bautismo de fuego", desc: "Dispara 50 veces", target: 50, reward: 15, get: (c) => c.t.shots },
  { id: 'a03', img: 'assets/ach/a03.png', tier: 'common', name: "Cargador nuevo", desc: "Recarga tu arma 10 veces", target: 10, reward: 20, get: (c) => c.t.reloads },
  { id: 'a04', img: 'assets/ach/a04.png', tier: 'common', name: "Saqueador", desc: "Abre 3 cajas del mundo", target: 3, reward: 25, get: (c) => c.t.crates },
  { id: 'a05', img: 'assets/ach/a05.png', tier: 'common', name: "Cuerpo a cuerpo", desc: "Da 15 golpes con un arma blanca", target: 15, reward: 30, get: (c) => c.t.meleeSwings },
  { id: 'a06', img: 'assets/ach/a06.png', tier: 'common', name: "Billetera", desc: "Junta 💵 300 $ en total", target: 300, reward: 35, fmt: (v) => '💵 ' + v + ' $', get: (c) => c.t.moneyEarned },
  { id: 'a07', img: 'assets/ach/a07.png', tier: 'common', name: "Remiendo", desc: "Cúrate 2 veces con vendas, hierbas o agua", target: 2, reward: 40, get: (c) => c.t.heals },
  { id: 'a08', img: 'assets/ach/a08.png', tier: 'common', name: "Al volante", desc: "Sube a un vehículo 2 veces", target: 2, reward: 45, get: (c) => c.t.vehicleEnters },
  { id: 'a09', img: 'assets/ach/a09.png', tier: 'common', name: "Chapuzón", desc: "Métete al agua 2 veces", target: 2, reward: 50, get: (c) => c.t.swims },
  { id: 'a10', img: 'assets/ach/a10.png', tier: 'common', name: "Artesano", desc: "Fabrica 2 objetos", target: 2, reward: 60, get: (c) => c.t.crafts },
  { id: 'a11', img: 'assets/ach/a11.png', tier: 'common', name: "Casa por casa", desc: "Registra 2 cajas dentro de casas", target: 2, reward: 70, get: (c) => c.t.houseLoot },
  { id: 'a12', img: 'assets/ach/a12.png', tier: 'common', name: "Compañía", desc: "Ten 1 amigo aceptado", target: 1, reward: 80, get: (c) => c.friends },
  { id: 'a13', img: 'assets/ach/a13.png', tier: 'common', name: "Caminante", desc: "Recorre 1 km", target: 1000, reward: 90, fmt: (v) => (v / 1000).toFixed(1) + ' km', get: (c) => c.s.distance },
  { id: 'a14', img: 'assets/ach/a14.png', tier: 'common', name: "Amanecer", desc: "Sobrevive 2 días seguidos", target: 2, reward: 100, get: (c) => c.s.maxDays },
  { id: 'a15', img: 'assets/ach/a15.png', tier: 'common', name: "Presentación", desc: "Escribe una descripción en tu perfil", target: 1, reward: 100, get: (c) => c.bio },
  { id: 'a16', img: 'assets/ach/a16.png', tier: 'medium', name: "Cabeza fría", desc: "Consigue 25 disparos a la cabeza que eliminen", target: 25, reward: 150, get: (c) => c.t.headshots },
  { id: 'a17', img: 'assets/ach/a17.png', tier: 'medium', name: "Noctámbulo", desc: "Elimina 20 infectados de noche", target: 20, reward: 165, get: (c) => c.t.killsNight },
  { id: 'a18', img: 'assets/ach/a18.png', tier: 'medium', name: "Bajo la lluvia", desc: "Elimina 15 infectados con lluvia o tormenta", target: 15, reward: 180, get: (c) => c.t.killsRain },
  { id: 'a19', img: 'assets/ach/a19.png', tier: 'medium', name: "Atropello", desc: "Elimina 8 infectados desde un vehículo", target: 8, reward: 200, get: (c) => c.t.killsDriving },
  { id: 'a20', img: 'assets/ach/a20.png', tier: 'medium', name: "Resistencia", desc: "Sobrevive 20 minutos en una sola partida", target: 1200, reward: 280, fmt: (v) => Math.floor(v / 60) + ' min', get: (c) => c.s.maxTime },
  { id: 'a21', img: 'assets/ach/a21.png', tier: 'medium', name: "Tumbabrutos", desc: "Elimina 4 brutos", target: 4, reward: 240, get: (c) => c.t.killsBrute },
  { id: 'a22', img: 'assets/ach/a22.png', tier: 'medium', name: "Arsenal en uso", desc: "Elimina infectados con 4 armas distintas", target: 4, reward: 260, get: (c) => c.t.weaponsN },
  { id: 'a23', img: 'assets/ach/a23.png', tier: 'medium', name: "Extracción", desc: "Gana una partida", target: 1, reward: 280, get: (c) => c.s.victories },
  { id: 'a24', img: 'assets/ach/a24.png', tier: 'medium', name: "Cartógrafo", desc: "Visita 6 zonas distintas", target: 6, reward: 300, get: (c) => c.t.zonesN },
  { id: 'a25', img: 'assets/ach/a25.png', tier: 'medium', name: "Meteorólogo", desc: "Vive 4 tipos de clima distintos", target: 4, reward: 320, get: (c) => c.t.weatherN },
  { id: 'a26', img: 'assets/ach/a26.png', tier: 'medium', name: "Filo y sangre", desc: "Elimina 20 infectados con arma blanca", target: 20, reward: 350, get: (c) => c.t.meleeKills },
  { id: 'a27', img: 'assets/ach/a27.png', tier: 'medium', name: "Matajefes", desc: "Derrota a un jefe zombi", target: 1, reward: 380, get: (c) => c.bosses },
  { id: 'a28', img: 'assets/ach/a28.png', tier: 'medium', name: "Una hora viva", desc: "Acumula 1 hora de juego", target: 3600, reward: 410, fmt: (v) => Math.floor(v / 60) + ' min', get: (c) => c.s.timeTotal },
  { id: 'a29', img: 'assets/ach/a29.png', tier: 'medium', name: "Coleccionista", desc: "Consigue 8 armas distintas", target: 8, reward: 440, get: (c) => c.guns },
  { id: 'a30', img: 'assets/ach/a30.png', tier: 'medium', name: "Racha de fuego", desc: "30 bajas en una sola partida", target: 30, reward: 470, get: (c) => c.s.bestKills },
  { id: 'a31', img: 'assets/ach/a31.png', tier: 'hard', name: "Niebla roja", desc: "Elimina 80 infectados con niebla densa", target: 80, reward: 500, get: (c) => c.t.killsFog },
  { id: 'a32', img: 'assets/ach/a32.png', tier: 'hard', name: "Carnicero", desc: "Desmiembra a 150 infectados", target: 150, reward: 560, get: (c) => c.t.dismember },
  { id: 'a33', img: 'assets/ach/a33.png', tier: 'hard', name: "Francotirador", desc: "Elimina 60 infectados a más de 40 m", target: 60, reward: 620, get: (c) => c.t.longKills },
  { id: 'a34', img: 'assets/ach/a34.png', tier: 'hard', name: "Triple golpe", desc: "Consigue 20 tripletes (3 bajas en 3 segundos)", target: 20, reward: 680, get: (c) => c.t.multikills },
  { id: 'a35', img: 'assets/ach/a35.png', tier: 'hard', name: "Ojo de la tormenta", desc: "Elimina 100 infectados en tormenta", target: 100, reward: 750, get: (c) => c.t.killsStorm },
  { id: 'a36', img: 'assets/ach/a36.png', tier: 'hard', name: "Trotamundos", desc: "Juega en los 3 mapas", target: 3, reward: 820, get: (c) => c.t.mapsN },
  { id: 'a37', img: 'assets/ach/a37.png', tier: 'hard', name: "Veterano", desc: "Juega 60 partidas", target: 60, reward: 900, get: (c) => c.s.matches },
  { id: 'a38', img: 'assets/ach/a38.png', tier: 'hard', name: "Combo mortal", desc: "Elimina 12 infectados en 10 segundos", target: 12, reward: 980, get: (c) => c.t.bestCombo },
  { id: 'a39', img: 'assets/ach/a39.png', tier: 'hard', name: "Dúo dinámico", desc: "Forma un dúo con otro jugador", target: 1, reward: 1050, get: (c) => c.duo },
  { id: 'a40', img: 'assets/ach/a40.png', tier: 'hard', name: "Hermandad", desc: "Únete a un clan", target: 1, reward: 1130, get: (c) => c.clan },
  { id: 'a41', img: 'assets/ach/a41.png', tier: 'hard', name: "Estilista", desc: "Desbloquea 5 banners", target: 5, reward: 1220, get: (c) => c.banners },
  { id: 'a42', img: 'assets/ach/a42.png', tier: 'hard', name: "Mente brillante", desc: "Suma 60 niveles entre tus habilidades", target: 60, reward: 1320, get: (c) => c.totalSkill },
  { id: 'a43', img: 'assets/ach/a43.png', tier: 'hard', name: "Ahorrador", desc: "Ten 🪙 5.000 monedas guardadas", target: 5000, reward: 1430, get: (c) => c.coins },
  { id: 'a44', img: 'assets/ach/a44.png', tier: 'hard', name: "Bolsa de oro", desc: "Ten 💰 15 Bolsas de Oro guardadas", target: 15, reward: 1550, get: (c) => c.gold },
  { id: 'a45', img: 'assets/ach/a45.png', tier: 'hard', name: "Mecánico", desc: "Reposta vehículos 10 veces", target: 10, reward: 1670, get: (c) => c.t.refuels },
  { id: 'a46', img: 'assets/ach/a46.png', tier: 'hard', name: "Maestría", desc: "Lleva una habilidad al nivel 20", target: 20, reward: 1800, get: (c) => c.maxSkill },
  { id: 'a47', img: 'assets/ach/a47.png', tier: 'hard', name: "Equipo élite", desc: "Desbloquea la mira nocturna y el silenciador", target: 2, reward: 1950, get: (c) => c.gear },
  { id: 'a48', img: 'assets/ach/a48.png', tier: 'hard', name: "Medio año", desc: "Suma 200 días sobrevividos en todas tus partidas", target: 200, reward: 2100, get: (c) => c.s.days },
  { id: 'a49', img: 'assets/ach/a49.png', tier: 'hard', name: "Caer y levantarse", desc: "Muere 25 veces", target: 25, reward: 2300, get: (c) => c.s.deaths },
  { id: 'a50', img: 'assets/ach/a50.png', tier: 'hard', name: "Cénit", desc: "Completa 45 logros", target: 45, reward: 2500, get: (c) => c.doneCount },
  { id: 'a51', img: 'assets/ach/a51.png', tier: 'common', name: "Albañil", desc: "Construye 10 estructuras en tu base", target: 10, reward: 320, get: (c) => c.t.structures },
  { id: 'a52', img: 'assets/ach/a52.png', tier: 'common', name: "Campo minado", desc: "Coloca 8 trampas (pinchos o minas)", target: 8, reward: 420, get: (c) => c.t.traps },
  { id: 'a53', img: 'assets/ach/a53.png', tier: 'medium', name: "Bum", desc: "Detona 5 minas explosivas", target: 5, reward: 560, get: (c) => c.t.mines },
  { id: 'a54', img: 'assets/ach/a54.png', tier: 'medium', name: "Oleada tras oleada", desc: "Llega a la oleada 10 de una horda", target: 10, reward: 700, get: (c) => c.t.maxWave },
  { id: 'a55', img: 'assets/ach/a55.png', tier: 'medium', name: "Reloj de arena", desc: "Elimina 50 infectados en Contrarreloj", target: 50, reward: 780, get: (c) => c.t.killsTimeattack },
  { id: 'a56', img: 'assets/ach/a56.png', tier: 'hard', name: "Muro humano", desc: "Elimina 100 infectados en Asedio", target: 100, reward: 1100, get: (c) => c.t.killsSiege },
  { id: 'a57', img: 'assets/ach/a57.png', tier: 'hard', name: "Sin fondo", desc: "Elimina 200 infectados en modo Infinito", target: 200, reward: 1300, get: (c) => c.t.killsEndless },
  { id: 'a58', img: 'assets/ach/a58.png', tier: 'hard', name: "Cazajefes", desc: "Derrota a 5 jefes zombi", target: 5, reward: 1500, get: (c) => c.bosses },
  { id: 'a59', img: 'assets/ach/a59.png', tier: 'hard', name: "Piel dura", desc: "Elimina 30 infectados con el modificador Realista", target: 30, reward: 1600, get: (c) => c.t.killsRealistic },
  { id: 'a60', img: 'assets/ach/a60.png', tier: 'hard', name: "Leyenda", desc: "Completa 55 logros", target: 55, reward: 3000, get: (c) => c.doneCount }
];

export class Achievements {
  constructor(game) {
    this.game = game;
    this.done = {};
    try { this.done = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { /* sin datos */ }
    this.t = 4;
    const btn = $('btn-achievements');
    if (btn) btn.addEventListener('click', () => { this.check(false); this.render(); game.showScreen('achievements'); });
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-screen-open="achievements"]')) this.render();
    });
  }

  ctx() {
    const g = this.game, lobby = g.lobby || {};
    const s = Object.assign({ kills: 0, victories: 0, bestKills: 0, maxDays: 0, matches: 0, distance: 0, timeTotal: 0, bestStreak: 0, deaths: 0, days: 0, maxTime: 0 }, lobby.stats || {});
    const sk = g.skills ? Object.values(g.skills.data) : [];
    let t = g.achTrack ? g.achTrack.data : null;
    if (!t) { try { t = JSON.parse(localStorage.getItem('cloneXit.achTrack.v1') || '{}') || {}; } catch (e) { t = {}; } }
    const n = (k) => (Array.isArray(t[k]) ? t[k].length : (t[k] && t[k].size) || 0);
    const tt = new Proxy(t, { get: (o, k) => (k === 'weaponsN' ? n('weapons') : k === 'zonesN' ? n('zones') : k === 'weatherN' ? n('weather') : k === 'mapsN' ? n('maps') : (o[k] || 0)) });
    const eco = window.__eco;
    let banners = 0, clan = 0;
    try { banners = (JSON.parse(localStorage.getItem('cloneXit.unlockedBanners.v1') || '[]') || []).length; } catch (e) { /* sin datos */ }
    try { clan = localStorage.getItem('cloneXit.myClan.v1') ? 1 : 0; } catch (e) { /* sin datos */ }
    const done = this.done || {};
    return {
      s, t: tt, banners, clan,
      guns: lobby.ownedCount ? lobby.ownedCount() : 0,
      maxSkill: sk.reduce((a, d) => Math.max(a, d.lvl), 0),
      totalSkill: sk.reduce((a, d) => a + d.lvl, 0),
      bosses: g.bosses ? g.bosses.killed : 0,
      friends: (lobby.friends || []).filter((f) => f.status === 'aceptada').length,
      bio: lobby.profileExtra && lobby.profileExtra.bio && lobby.profileExtra.bio.trim().length >= 3 ? 1 : 0,
      duo: lobby.profileExtra && lobby.profileExtra.duo ? 1 : 0,
      coins: lobby.coins || 0,
      gold: eco ? eco.gold : 0,
      gear: (g.sights && g.sights.nvUnlocked ? 1 : 0) + (g.fireModes && g.fireModes.unlocked ? 1 : 0),
      doneCount: Object.keys(done).filter((k) => /^a\d\d$/.test(k)).length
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
        if (announce && g.depth3 && g.depth3.showToast) g.depth3.showToast(`🏆 Logro ${TIERS[a.tier].name}: ${a.name} · +${a.reward} 🪙`, 5000);
      }
    }
    if (gained > 0 && g.lobby && g.lobby.setCoins) {
      g.lobby.setCoins(g.lobby.coins + gained);
      try { localStorage.setItem(K, JSON.stringify(this.done)); } catch (e) { /* sin almacenamiento */ }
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
    const order = ['common', 'medium', 'hard'];
    box.innerHTML = order.map((tier) => {
      const list = ACHIEVEMENTS.filter((a) => a.tier === tier);
      const got = list.filter((a) => this.done[a.id]).length;
      const T = TIERS[tier];
      return `<h3 class="ach-tier" style="color:${T.color}">${T.name} · ${got}/${list.length}</h3>` + list.map((a) => {
        const v = Math.min(a.target, a.get(c));
        const ok = !!this.done[a.id];
        const pct = Math.round((v / a.target) * 100);
        const f = a.fmt || ((x) => fmt(x));
        return `<div class="ach-card ${ok ? 'done' : 'locked'} tier-${tier}">
        <span class="ach-glyph" style="-webkit-mask-image:url(${a.img});mask-image:url(${a.img});background:${ok ? T.color : '#59635c'}"></span>
        <div class="ach-body">
          <div class="ach-top"><b>${a.name}</b><em>🪙 ${a.reward}</em></div>
          <small>${a.desc}</small>
          <div class="ach-bar"><i style="width:${pct}%;background:${T.color}"></i></div>
          <small class="ach-meta">${ok ? '✔️ Completado' : f(v) + ' / ' + f(a.target)}</small>
        </div></div>`;
      }).join('');
    }).join('');
  }
}
