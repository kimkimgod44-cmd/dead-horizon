// Dead Horizon - Economía: 💵 Dinero, 🪙 Moneda (tope semanal) y 💰 Bolsa de Oro (servidor)
const K = 'cloneXit.eco.v1';
const WEEK_CAP = 2500;
const read = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
const weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };

export function initEconomy(game) {
  if (window.__eco) return window.__eco;
  const st = Object.assign({ money: 0, weekStart: 0, weekCoins: 0, gold: 0 }, read());
  const save = () => { try { localStorage.setItem(K, JSON.stringify(st)); } catch (e) { /* sin almacenamiento */ } };
  const lobby = () => game.lobby;
  const toast = (t, ms = 3200) => { try { game.depth3?.showToast(t, ms); } catch (e) { /* sin toast */ } };
  const token = () => { try { const t = localStorage.getItem('deadHorizon.authToken'); return t === 'test-local' ? null : t; } catch (e) { return null; } };
  const api = () => (lobby() && lobby().apiBase) || 'https://zombi-servidor.onrender.com';
  const roll = () => { if (weekStart() !== st.weekStart) { st.weekStart = weekStart(); st.weekCoins = 0; save(); } };
  const eco = {
    get money() { return st.money; },
    get gold() { return st.gold; },
    get weekCoins() { roll(); return st.weekCoins; },
    rollMoney() { return Math.max(5, Math.min(1500, Math.round(5 + Math.pow(Math.random(), 3) * 1495))); },
    addMoney(n) { st.money += Math.max(0, Math.floor(n)); save(); paint(); },
    capCoins(delta) { roll(); const ok = Math.max(0, Math.min(delta, WEEK_CAP - st.weekCoins)); st.weekCoins += ok; save(); if (ok < delta) toast(`🪙 Límite semanal alcanzado (${WEEK_CAP}).`); paint(); return ok; },
    matchReward(kills, victory, days) {
      const r = Math.max(10, Math.min(2500, 10 + kills * 12 + (victory ? 400 : 0) + (days || 0) * 20));
      const l = lobby(); if (!l) return;
      const before = l.coins; l.setCoins(before + r);
      const got = l.coins - before;
      if (got > 0) toast(`🪙 +${got} por la partida`);
    },
    // Devuelve los datos del correo, o { error: 'nologin' | 'expired' | 'server' | 'network' } para distinguir la causa
    async refreshGold() {
      const t = token(); if (!t) return { error: 'nologin' };
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const r = await fetch(`${api()}/api/mail`, { headers: { Authorization: `Bearer ${t}` } });
          if ([502, 503, 504].includes(r.status) && attempt < 3) { await new Promise((res) => setTimeout(res, 4000)); continue; }
          if (r.status === 401) return { error: 'expired' };
          if (!r.ok) return { error: 'server', status: r.status };
          const d = await r.json(); st.gold = d.gold | 0; save(); paint(); return d;
        } catch (e) {
          if (attempt < 3) { await new Promise((res) => setTimeout(res, 4000)); continue; }
          return { error: 'network', detail: `${e && e.name ? e.name + ': ' : ''}${e && e.message ? e.message : e}`, url: `${api()}/api/mail` };
        }
      }
      return { error: 'network', url: `${api()}/api/mail` };
    },
    spendGold(n) {
      st.gold = Math.max(0, st.gold - n); save(); paint();
      const t = token(); if (!t) return;
      fetch(`${api()}/api/gold/spend`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ amount: n }) })
        .then((r) => { if (!r.ok) this.refreshGold(); }).catch(() => {});
    },
    pay(price, l) {
      if (l.coins >= price) { l.setCoins(l.coins - price); return true; }
      const money = Math.ceil(price * 1.5), gold = Math.max(1, Math.ceil(price * 15 / 200));
      if (st.money >= money && window.confirm(`No te alcanzan las 🪙. ¿Pagar 💵 ${money} $?`)) { st.money -= money; save(); paint(); return true; }
      if (st.gold >= gold && window.confirm(`¿Pagar con 💰 ${gold} Bolsa de Oro?`)) { this.spendGold(gold); return true; }
      toast(`Te faltan monedas: 🪙 ${price} · 💵 ${money} $ · 💰 ${gold}`);
      return false;
    }
  };
  window.__eco = eco;

  const bar = document.createElement('div');
  bar.id = 'eco-bar';
  bar.innerHTML = '<span id="eco-money"></span><span id="eco-coins"></span><span id="eco-gold"></span><button id="eco-mail" type="button">✉️ CORREO</button>';
  document.body.appendChild(bar);
  function paint() {
    roll();
    const l = lobby();
    bar.querySelector('#eco-money').textContent = `💵 ${st.money} $`;
    bar.querySelector('#eco-coins').textContent = `🪙 ${l ? l.coins : 0} (${st.weekCoins}/${WEEK_CAP} sem.)`;
    bar.querySelector('#eco-gold').textContent = `💰 ${st.gold}`;
    const menu = !!document.querySelector('#screen-menu.active, #screen-shop.active, #screen-profile.active, #screen-friends.active');
    bar.classList.toggle('show', menu);
  }
  setInterval(paint, 1200); paint();

  const modal = document.createElement('div');
  modal.id = 'eco-mail-modal';
  modal.innerHTML = '<div class="eco-card"><div class="eco-head"><b>✉️ CORREO</b><button type="button" id="eco-mail-x">✖️</button></div><div id="eco-mail-body"></div></div>';
  document.body.appendChild(modal);
  const body = modal.querySelector('#eco-mail-body');
  const open = async () => {
    modal.classList.add('show');
    if (!token()) { body.innerHTML = '<p>Inicia sesión para usar el correo.</p>'; return; }
    body.innerHTML = '<p>Cargando...</p>';
    const d = await eco.refreshGold();
    if (!d || d.error) {
      const msg = d && d.error === 'expired' ? 'Tu sesión caducó. Cierra sesión y vuelve a entrar.'
        : d && d.error === 'server' ? `El servidor respondió con error (${d.status}). Intenta en un minuto.`
        : `No se pudo conectar con el servidor.${d && d.detail ? ` (${String(d.detail).replace(/</g, '&lt;')} — ${d.url})` : ''}`;
      body.innerHTML = `<p>${msg}</p>`; return;
    }
    const rows = (d.mails || []).map((m) => `<div class="eco-mail-row"><div><b>${String(m.subject).replace(/</g, '&lt;')}</b><small>💰 ${m.gold} Bolsa de Oro</small></div>${m.claimed ? '<span>Reclamado ✔️</span>' : `<button type="button" data-claim="${m.id}">RECLAMAR</button>`}</div>`).join('');
    body.innerHTML = `<p>Tu saldo: 💰 ${d.gold}</p>` + (d.verified ? '' : '<p>Solo las cuentas verificadas reciben 💰 Bolsa de Oro.</p>') + (rows || '<p>No tienes correos.</p>');
    body.querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        const r = await fetch(`${api()}/api/mail/claim`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }, body: JSON.stringify({ id: Number(b.dataset.claim) }) });
        const j = await r.json().catch(() => ({}));
        toast(r.ok ? `💰 +${j.added} Bolsa de Oro` : (j.error || 'No se pudo reclamar.'));
      } catch (e) { toast('Sin conexión.'); }
      open();
    }));
  };
  bar.querySelector('#eco-mail').addEventListener('click', open);
  modal.querySelector('#eco-mail-x').addEventListener('click', () => modal.classList.remove('show'));
  eco.refreshGold();

  const l0 = lobby();
  if (l0 && l0.recordMatchResult && !l0._ecoWrapped) {
    const orig = l0.recordMatchResult.bind(l0);
    l0.recordMatchResult = (kills, days, secs, extra) => { const out = orig(kills, days, secs, extra); try { eco.matchReward(kills || 0, !!(extra && extra.victory), days || 0); } catch (e) { /* sin premio */ } return out; };
    l0._ecoWrapped = true;
  }
  return eco;
}
