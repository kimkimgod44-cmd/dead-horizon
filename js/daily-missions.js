// CLONE XIT - Misiones diarias: 3 retos que cambian cada día, con XP de recompensa y racha diaria
const K = 'cloneXit.daily.v1';
const $ = (id) => document.getElementById(id);

const POOL = [
  { id: 'kills', text: (n) => `Elimina ${n} infectados`, unit: 'infectados', needs: [15, 30, 60], xp: [60, 120, 220] },
  { id: 'distance', text: (n) => `Recorre ${n} metros`, unit: 'm', needs: [600, 1500, 3000], xp: [50, 110, 200] },
  { id: 'time', text: (n) => `Sobrevive ${n} minutos en partida`, unit: 'min', needs: [5, 10, 20], xp: [60, 120, 220] },
  { id: 'day', text: (n) => `Llega al día ${n}`, unit: 'día', needs: [2, 3, 5], xp: [70, 140, 260] }
];
const STREAK_BONUS = 150;
import { markMissionClaimed } from './mission-claim-guard.mjs';
import { getRewardWallet, addXp as addWalletXp, addCoinsOnce } from './reward-wallet.mjs';

const weekKey = (d = new Date()) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${String(Math.ceil(((t - yearStart) / 86400000 + 1) / 7)).padStart(2, '0')}`;
};
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const seedOf = (key) => { let h = 2166136261; for (const c of key) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

function makeDay(key) {
  const r = rng(seedOf(key));
  const pool = POOL.slice();
  const picks = [];
  while (picks.length < 3) picks.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  // una fácil, una media y una difícil, en orden aleatorio
  const tiers = [0, 1, 2].sort(() => r() - 0.5);
  return picks.map((p, i) => ({ id: p.id, tier: tiers[i], need: p.needs[tiers[i]], xp: p.xp[tiers[i]], prog: 0, done: false }));
}

function makeWeek(key) {
  // misiones semanales: las difíciles del día, con metas ×4 y el triple de XP
  return makeDay('S' + key).map((m) => {
    const def = POOL.find((p) => p.id === m.id);
    const need = m.id === 'day' ? def.needs[2] + 5 : def.needs[2] * 4;
    return { ...m, tier: 2, need, xp: def.xp[2] * 3, prog: 0, done: false };
  });
}

export class DailyMissions {
  constructor(game) {
    this.game = game;
    this.acc = 0;
    this.last = { kills: null, distance: null, time: null };
    this.data = this.load();
    this.ensureToday();
    this.deliverPendingRewards();
    this.ui();
  }

  load() {
    try { const d = JSON.parse(localStorage.getItem(K)); if (d && Array.isArray(d.missions)) return d; } catch (e) { /* sin datos */ }
    return { date: '', missions: [], streak: 0, lastFull: '', pendingDeliveries: [] };
  }

  save() {
    try {
      localStorage.setItem(K, JSON.stringify(this.data));
      return true;
    } catch (e) {
      return false;
    }
  }

  ensureWeek() {
    const key = weekKey();
    if (!this.data.weekly || this.data.weekly.week !== key) {
      this.data.weekly = { week: key, missions: makeWeek(key) };
      this.save();
    }
  }

  ensureToday() {
    this.ensureWeek();
    const key = dayKey();
    if (this.data.date !== key) {
      this.data.date = key;
      this.data.missions = makeDay(key);
      this.save();
    }
  }

  getWeeklyXpEarned() {
    const K_WEEK_CAP = 'cloneXit.weekXpCap.v1';
    const curW = weekKey();
    let data = { week: curW, earned: 0 };
    try {
      const raw = localStorage.getItem(K_WEEK_CAP);
      if (raw) { const p = JSON.parse(raw); if (p.week === curW) data = p; }
    } catch (_) {}
    return getRewardWallet().weekly;
  }

  addXp(n, rewardId = null) {
    const result = addWalletXp(Math.max(0, Math.floor(Number(n) || 0)), rewardId, 5000);
    if (!result.ok) {
      this.toast('No se pudo guardar la XP. La recompensa seguirá pendiente.');
      return 0;
    }
    if (result.amount === 0 && !result.duplicate && n > 0) {
      this.toast('Has alcanzado el límite semanal de XP (5,000/5,000). Se reinicia el próximo lunes.');
    }
    return result.amount;
  }

  // Otorga XP al finalizar o salir de partida según desempeño
  rewardMatchXP(kills = 0, minutes = 0, victory = false, rewardId = null) {
    const base = Math.floor(kills * 12 + minutes * 8 + (victory ? 250 : 40));
    const result = addWalletXp(base, rewardId, 5000);
    if (!result.ok) {
      this.toast('No se pudo guardar la XP de la partida. Se podrá reintentar.');
      return false;
    }
    if (result.amount > 0) {
      const rec = this.getWeeklyXpEarned();
      this.toast(`🎮 Fin de partida: +${result.amount} XP ganada (${rec.earned}/5,000 XP esta semana).`);
    }
    return true;
  }

  toast(t) { const d3 = this.game.depth3; if (d3 && d3.showToast) d3.showToast(t, 4200); }

  def(m) { return POOL.find((p) => p.id === m.id); }

  // Se llama cada frame; solo cuenta mientras se juega
  update(dt) {
    this.acc += dt;
    if (this.acc < 1) return;
    this.acc = 0;
    const g = this.game;
    if (g.state !== 'playing') { this.last = { kills: null, distance: null, time: null }; return; }
    this.ensureToday();
    const cur = { kills: g.zombies ? g.zombies.kills || 0 : 0, distance: g.distanceTravelled || 0, time: (g.playTime || 0) / 60 };
    const day = g.environment ? g.environment.day || 1 : 1;
    let changed = false;
    for (const m of [...this.data.missions, ...(this.data.weekly ? this.data.weekly.missions : [])]) {
      if (m.done) continue;
      let before = m.prog;
      if (m.id === 'day') m.prog = Math.max(m.prog, day);
      else {
        const last = this.last[m.id === 'time' ? 'time' : m.id];
        const now = cur[m.id === 'time' ? 'time' : m.id];
        if (last !== null && now >= last) m.prog += now - last;
      }
      if (m.prog !== before) changed = true;
      if (m.prog >= m.need) this.complete(m);
    }
    this.last = cur;
    if (changed) this.save();
  }

  complete(m) {
    if (!m || m.done) return;
    const previousProgress = m.prog;
    const previousStreak = this.data.streak;
    const previousLastFull = this.data.lastFull;
    if (!markMissionClaimed(m)) return;
    const isWeekly = !!(this.data.weekly && this.data.weekly.missions.includes(m));
    const completesDailySet = !isWeekly &&
      this.data.missions.includes(m) &&
      this.data.missions.every((x) => x.done);
    if (completesDailySet && this.data.lastFull !== this.data.date) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      this.data.streak = this.data.lastFull === dayKey(y) ? this.data.streak + 1 : 1;
      this.data.lastFull = this.data.date;
    }

    const rewardId = `${isWeekly ? 'weekly' : 'daily'}:${isWeekly ? this.data.weekly.week : this.data.date}:${m.id}`;
    const items = isWeekly
      ? [{ id: 'scrap', qty: 80 }, { id: 'ammo_rifle', qty: 30 }, { id: 'medkit', qty: 1 }]
      : [{ id: 'scrap', qty: 35 }, { id: 'ammo_pistol', qty: 15 }, { id: 'bandage', qty: 1 }];
    this.data.pendingDeliveries ||= [];
    this.data.pendingDeliveries.push({ id: rewardId, xp: m.xp, coins: isWeekly ? 80 : 30, items });
    if (completesDailySet) {
      const streakId = `daily-set:${this.data.date}`;
      this.data.pendingDeliveries.push({
        id: streakId, xp: STREAK_BONUS, coins: 150,
        items: [{ id: 'scrap', qty: 180 }, { id: 'ammo_rifle', qty: 60 }, { id: 'medkit', qty: 2 }]
      });
    }

    // El estado reclamado y su bandeja de entrega se guardan juntos.
    // Si la app se cierra, la bandeja se procesa al volver a abrir.
    if (!this.save()) {
      this.data.pendingDeliveries = this.data.pendingDeliveries.filter((entry) => entry.id !== rewardId && entry.id !== `daily-set:${this.data.date}`);
      m.done = false;
      m.prog = previousProgress;
      this.data.streak = previousStreak;
      this.data.lastFull = previousLastFull;
      this.toast('No se pudo guardar la misión. Revisa el almacenamiento e inténtalo de nuevo.');
      return;
    }

    this.deliverPendingRewards();
    this.toast(`🎁 ¡Misión completada! Recompensa registrada: ${isWeekly ? '🎖️ Cofre Militar Élite' : '🧰 Caja de Suministros'}`);
    if (completesDailySet) {
      this.toast(`👑 ¡TODAS LAS MISIONES COMPLETAS! Premio Supremo (+${STREAK_BONUS} XP, +150 🪙)`);
      if (this.game.audio?.noiseBurst) this.game.audio.noiseBurst(0.4, 1300, 2.2, 0.35);
    }
    this.render();
    if (this.game.lobby && this.game.lobby.renderProfile) { try { this.game.lobby.renderProfile(); } catch (e) { /* perfil no visible */ } }
  }

  deliverPendingRewards() {
    const pending = this.data.pendingDeliveries || [];
    if (!pending.length) return;
    const inv = this.game.inventory;
    let changed = false;
    const remaining = [];
    for (const delivery of pending) {
      if (!delivery || typeof delivery.id !== 'string' || !Array.isArray(delivery.items) || !inv?.addItemOnce) {
        remaining.push(delivery);
        continue;
      }
      const xp = addWalletXp(Math.max(0, Math.floor(Number(delivery.xp) || 0)), `${delivery.id}:xp`, 5000);
      const coins = addCoinsOnce(Math.max(0, Math.floor(Number(delivery.coins) || 0)), `${delivery.id}:coins`);
      if (!xp.ok || !coins.ok) {
        remaining.push(delivery);
        continue;
      }
      let itemsOk = true;
      for (const item of delivery.items) {
        if (!item || typeof item.id !== 'string' || !Number.isSafeInteger(item.qty) || item.qty <= 0) { itemsOk = false; break; }
        // addItemOnce guarda tanto el recibo como el sobrante en el inventario.
        const itemReceipt = `${delivery.id}:${item.id}`;
        inv.addItemOnce(item.id, item.qty, itemReceipt);
        if (!inv.hasRewardReceipt?.(itemReceipt)) itemsOk = false;
      }
      if (!itemsOk) remaining.push(delivery);
      else changed = true;
    }
    if (changed || remaining.length !== pending.length) {
      this.data.pendingDeliveries = remaining;
      if (!this.save()) {
        // El outbox anterior permanece en memoria si no se pudo confirmar el guardado;
        // los recibos idempotentes evitan duplicar lo ya entregado al reintentar.
        this.data.pendingDeliveries = pending;
        return;
      }
    }
  }

  untilReset() {
    const n = new Date(); const t = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    const m = Math.max(0, Math.floor((t - n) / 60000));
    return `${Math.floor(m / 60)} h ${m % 60} min`;
  }

  ui() {
    const modal = document.createElement('div');
    modal.id = 'daily-modal';
    modal.setAttribute('hidden', '');
    modal.innerHTML = '<div class="dm-card"><div class="dm-head"><b>MISIONES DIARIAS</b><button type="button" class="dm-x" id="dm-close" aria-label="Cerrar">✕</button></div><div id="dm-body"></div></div>';
    document.body.appendChild(modal);
    $('dm-close').addEventListener('click', () => this.close());
    modal.addEventListener('click', (e) => { if (e.target === modal) this.close(); });
    $('btn-open-daily')?.addEventListener('click', () => this.open());
  }

  open() { this.ensureToday(); this.render(); $('daily-modal').removeAttribute('hidden'); }
  close() { $('daily-modal').setAttribute('hidden', ''); }

  render() {
    const body = $('dm-body'); if (!body) return;
    const row = (m) => {
      const pct = Math.min(100, Math.round((m.prog / m.need) * 100));
      const shown = Math.floor(m.prog);
      const crateBadge = m.tier === 2 ? '🎖️ Cofre Militar' : '🧰 Caja Suministros';
      return `<div class="dm-row${m.done ? ' done' : ''}">
        <div class="dm-top">
          <span>${this.def(m).text(m.need)}</span>
          <em style="display:flex;align-items:center;gap:6px;"><span style="color:#ffd453;font-size:10px;">📦 ${crateBadge}</span> +${m.xp} XP</em>
        </div>
        <div class="dm-bar"><i style="width:${pct}%"></i></div>
        <small>${m.done ? '✓ Reclamado y abierto' : `${Math.min(shown, m.need)} / ${m.need}`}</small>
      </div>`;
    };
    const daily = this.data.missions.map(row).join('');
    const weekly = (this.data.weekly ? this.data.weekly.missions : []).map(row).join('');
    const wCap = this.getWeeklyXpEarned();
    const capPct = Math.min(100, (wCap.earned / 5000) * 100);
    body.innerHTML = `<div style="background:rgba(199,255,61,0.1);border:1px solid rgba(199,255,61,0.3);border-radius:10px;padding:8px 12px;margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:#c7ff3d;">
        <span>LÍMITE SEMANAL DE XP</span>
        <span>${wCap.earned} / 5,000 XP</span>
      </div>
      <div style="height:6px;background:rgba(0,0,0,0.4);border-radius:4px;overflow:hidden;margin-top:4px;">
        <div style="height:100%;width:${capPct.toFixed(1)}%;background:#c7ff3d;"></div>
      </div>
    </div><div class="dm-sec">HOY</div>${daily}<div class="dm-sec">ESTA SEMANA</div>${weekly}<div class="dm-foot"><span>Racha diaria: <b>${this.data.streak}</b></span><span>Las de hoy cambian en ${this.untilReset()}</span></div><small class="dm-note">Completar las 3 de hoy da +${STREAK_BONUS} XP extra. Las semanales se renuevan cada lunes. El progreso solo cuenta mientras juegas.</small>`;
  }
}
